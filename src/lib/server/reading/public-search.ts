import type { Payload, Where } from 'payload'
import type { PublicationSection } from '@/payload-types'
import {
  catalogueFields,
  normalizeTerm,
  parseReference,
  searchSources,
  type Hit,
  type Locale,
  type SearchGroup,
  type Source,
} from '@/lib/public-search/query'

const live = { _status: { equals: 'published' } }
const visible = { ...live, isPublishedEffective: { equals: true } }
const sectionFields = { title: true, number: true, parent: true, publication: true } as const

function relationshipId(record: string | { id: string } | null | undefined) {
  return typeof record === 'string' ? record : record?.id
}
function textMatch(fields: readonly string[], term: string): Where {
  return { or: fields.map((f) => ({ [f]: { contains: term } })) }
}

export async function searchPublicCatalogue(
  payload: Payload,
  raw: string,
  locale: Locale,
  source?: Source,
  page = 1,
): Promise<SearchGroup[]> {
  const term = normalizeTerm(raw)
  if (!term) return []
  const ref = parseReference(term)
  const sources = source
    ? [source]
    : ref?.verse !== undefined
      ? (['passages'] as const)
      : searchSources
  const read = { depth: 0, overrideAccess: false, draft: false, locale } as const
  const size = source ? 20 : 12
  // A preview needs only one look-ahead row, not a count of all matching documents.
  const paging = { page, limit: source ? size : size + 1, pagination: Boolean(source), sort: 'id' }
  const hasMore = (result: { hasNextPage: boolean; docs: unknown[] }) =>
    result.hasNextPage || result.docs.length > size
  // Look up each distinct parent and publication once per batch. Public relationship
  // fields may contain IDs even when a caller requests populated documents.
  async function sectionContexts(
    sections: Pick<PublicationSection, 'id' | 'publication' | 'parent' | 'title'>[],
  ) {
    const ids = (field: 'parent' | 'publication') => [
      ...new Set(sections.flatMap((s) => relationshipId(s[field]) ?? [])),
    ]
    const parents = ids('parent'),
      publications = ids('publication')
    const [parentDocs, pubDocs] = await Promise.all([
      parents.length
        ? payload
            .find({
              ...read,
              collection: 'publication-sections',
              select: { title: true },
              pagination: false,
              limit: parents.length,
              where: { ...visible, id: { in: parents } },
            })
            .then((r) => r.docs)
        : [],
      publications.length
        ? payload
            .find({
              ...read,
              collection: 'publications',
              select: { title: true },
              pagination: false,
              limit: publications.length,
              where: { ...live, id: { in: publications } },
            })
            .then((r) => r.docs)
        : [],
    ])
    const parentTitles = new Map(parentDocs.map((d) => [d.id, d.title]))
    const pubTitles = new Map(pubDocs.map((d) => [d.id, d.title]))
    const paths = new Map<string, string>()
    for (const s of sections) {
      const pub = pubTitles.get(relationshipId(s.publication) ?? '')
      const parentID = relationshipId(s.parent)
      const parent = parentID && parentTitles.get(parentID)
      if (pub && (!parentID || parent)) paths.set(s.id, [pub, parent].filter(Boolean).join(' · '))
    }
    return paths
  }
  // Exact numeric references use equality predicates. Text uses intersection of literal
  // query terms across allowlisted fields, bounded to avoid multiplying long queries.
  const words = [...new Set(term.split(' '))]
  const tokens = words.length <= 5 ? words : [term]
  const terms = (key: Source): Where => ({
    and: tokens.map((word) => textMatch(catalogueFields[key], word)),
  })
  async function chapterFilter(): Promise<Where> {
    const chapter: Where = { typeKey: { equals: 'chapter' }, number: { equals: ref?.chapter } }
    if (!ref?.name) return chapter
    const name = ref.name.toLocaleLowerCase()
    const slug = name.replace(/\s+/gu, '-')
    const exact: string[] = []
    const partial: string[] = []
    for (let page = 1; ; page++) {
      const books = await payload.find({
        ...read,
        collection: 'publication-sections',
        page,
        limit: 100,
        sort: 'id',
        select: { title: true, slug: true },
        where: {
          ...visible,
          typeKey: { equals: 'book' },
          or: [{ title: { contains: name } }, { slug: { contains: slug } }],
        },
      })
      for (const book of books.docs) {
        partial.push(book.id)
        if (book.title.toLocaleLowerCase() === name || book.slug === slug) exact.push(book.id)
      }
      if (!books.hasNextPage) break
    }
    if (!partial.length) return { id: { exists: false } }
    // Prefer John over 1 John when both contain the requested book name.
    return { ...chapter, parent: { in: exact.length ? exact : partial } }
  }
  async function group(key: Source): Promise<SearchGroup> {
    const base = { source: key, rows: [], hasNext: false }
    if (key === 'publication-sections') {
      const predicate = !ref
        ? terms(key)
        : ref.verse !== undefined
          ? null
          : ref.bare
            ? { number: { equals: ref.chapter } }
            : { or: [await chapterFilter(), terms(key)] }
      if (!predicate) return base
      const result = await payload.find({
        ...read,
        ...paging,
        collection: key,
        select: sectionFields,
        where: { and: [visible, predicate] },
      })
      const sections = result.docs.slice(0, size)
      const paths = await sectionContexts(sections)
      return {
        source: key,
        hasNext: hasMore(result),
        rows: sections
          .filter((s) => paths.has(s.id))
          .map((s) => ({
            id: s.id,
            source: key,
            title: s.title,
            detail: paths.get(s.id) ?? '',
            href: '/read/' + s.id,
          })),
      }
    }
    if (key === 'passages') {
      if (ref && !ref.bare && ref.verse === undefined) return base
      let predicate: Where = terms(key)
      if (ref) {
        predicate = { number: { equals: ref.verse ?? ref.chapter } }
        if (ref.verse !== undefined && ref.chapter !== undefined) {
          // Resolve visible chapters first. A verse number is local to its section.
          const ids: string[] = []
          const chapter = await chapterFilter()
          let chapterPage = 1
          while (true) {
            const found = await payload.find({
              ...read,
              collection: 'publication-sections',
              select: { number: true },
              limit: 100,
              page: chapterPage,
              sort: 'id',
              where: { and: [visible, chapter] },
            })
            ids.push(...found.docs.map((d) => d.id))
            if (!found.hasNextPage) break
            chapterPage++
          }
          if (!ids.length) return base
          predicate.section = { in: ids }
        }
      }
      const result = await payload.find({
        ...read,
        ...paging,
        collection: key,
        select: { section: true, number: true, displayLabel: true, text: true },
        where: { and: [visible, predicate] },
      })
      const passages = result.docs.slice(0, size)
      const sectionIDs = [...new Set(passages.flatMap((p) => relationshipId(p.section) ?? []))]
      if (!sectionIDs.length) return base
      const { docs: sections } = await payload.find({
        ...read,
        collection: 'publication-sections',
        select: sectionFields,
        limit: sectionIDs.length,
        pagination: false,
        where: { ...visible, id: { in: sectionIDs } },
      })
      const sectionById = new Map(sections.map((s) => [s.id, s]))
      const paths = await sectionContexts(sections)
      const rows: Hit[] = []
      for (const p of passages) {
        const section = sectionById.get(relationshipId(p.section) ?? '')
        if (!section || !paths.has(section.id)) continue
        const languages =
          locale === 'am'
            ? (['amharic', 'geez', 'english'] as const)
            : (['english', 'geez', 'amharic'] as const)
        const language =
          languages.find((l) =>
            p.text?.[l]?.toLocaleLowerCase().includes(term.toLocaleLowerCase()),
          ) ?? languages.find((l) => p.text?.[l])
        const text = (language && p.text?.[language]) || ''
        const at = Math.max(0, text.toLocaleLowerCase().indexOf(term.toLocaleLowerCase()) - 24)
        const excerpt =
          (at ? '…' : '') + text.slice(at, at + 110) + (text.length > at + 110 ? '…' : '')
        const params = new URLSearchParams({ passage: p.id })
        if (language) params.set('lang', language)
        rows.push({
          id: p.id,
          source: key,
          title:
            paths.get(section.id) +
            ' · ' +
            section.title +
            (p.number != null ? ':' + p.number : p.displayLabel ? ' · ' + p.displayLabel : ''),
          detail: excerpt,
          href: '/read/' + section.id + '?' + params + '#p-' + p.id,
        })
      }
      return { source: key, rows, hasNext: hasMore(result) }
    }
    const result = await payload.find({
      ...read,
      ...paging,
      collection: key,
      where: { and: [live, terms(key)] },
      select: { title: true },
    })
    let docs = result.docs.slice(0, size)
    // Promote exact catalogue titles/slugs even when a common term fills the preview.
    if (!source && hasMore(result)) {
      const exact = await payload.find({
        ...read,
        collection: key,
        limit: size,
        pagination: false,
        sort: 'id',
        where: {
          ...live,
          or: [
            { title: { equals: term } },
            { slug: { equals: term.toLowerCase().replace(/\s+/gu, '-') } },
          ],
        },
        select: { title: true },
      })
      const ids = new Set(exact.docs.map((d) => d.id))
      docs = [...exact.docs, ...docs.filter((d) => !ids.has(d.id))].slice(0, size)
    }
    return {
      source: key,
      hasNext: hasMore(result),
      rows: docs.map((doc) => ({
        id: doc.id,
        source: key,
        title: doc.title,
        detail: '',
        href:
          key === 'publications'
            ? '/read/' + doc.id + '?root=1'
            : '/explore/' + key + '?item=' + doc.id,
      })),
    }
  }
  // One public request per debounced input. Limit simultaneous database operations.
  const output: SearchGroup[] = []
  for (let i = 0; i < sources.length; i += 3) {
    const batch = sources.slice(i, i + 3)
    const results = await Promise.allSettled(batch.map(group))
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') output.push(result.value)
      else {
        console.error('Public search source unavailable:', batch[index])
        output.push({ source: batch[index], rows: [], hasNext: false, failed: true })
      }
    })
  }
  return output
}
