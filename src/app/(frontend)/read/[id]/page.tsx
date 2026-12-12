import { SelectedPassage } from './SelectedPassage'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload, type Where } from 'payload'
import config from '@/payload.config'
import { publicPreferences } from '@/i18n/public/request'
import { getRootSections, getDirectChildren, passageSort } from '@/lib/server/reading/navigation'

export default async function Read({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{
    page?: string
    children?: string
    passage?: string
    root?: string
    lang?: string
  }>
}) {
  const [{ id }, query, { copy, locale }] = await Promise.all([
    params,
    searchParams,
    publicPreferences(),
  ])
  const canonical = id === 'holy-bible' || id === 'wudase-maryam'
  const root = canonical || query.root === '1'
  const language =
    query.lang === 'geez' || query.lang === 'amharic' || query.lang === 'english'
      ? query.lang
      : locale === 'am'
        ? 'amharic'
        : 'english'
  const validId = /^[a-f\d]{24}$/i
  if ((!canonical && !validId.test(id)) || (query.passage && !validId.test(query.passage)))
    notFound()
  const childrenPage = Number(query.children ?? 1)
  let page = Number(query.page ?? 1)
  if (![page, childrenPage].every((n) => Number.isSafeInteger(n) && n > 0)) notFound()
  const payload = await getPayload({ config })
  const read = { locale, depth: 0, overrideAccess: false, draft: false } as const
  const visible = { _status: { equals: 'published' }, isPublishedEffective: { equals: true } }
  const doc = root
    ? (
        await payload.find({
          ...read,
          collection: 'publications',
          limit: 1,
          where: { [canonical ? 'slug' : 'id']: { equals: id }, _status: { equals: 'published' } },
          select: { title: true },
        })
      ).docs[0]
    : (
        await payload.find({
          ...read,
          collection: 'publication-sections',
          limit: 1,
          where: { id: { equals: id }, ...visible },
          select: { title: true },
        })
      ).docs[0]
  if (!doc) {
    if (!canonical) notFound()
    return (
      <article className="site-index">
        <h1>{id === 'holy-bible' ? copy.home.bible : copy.home.maryam}</h1>
        <p>{copy.home.unlisted}</p>
        <Link href="/explore/publications">{copy.home.exploreReadings}</Link>
      </article>
    )
  }
  const where: Where = { ...visible, section: { equals: doc.id } }
  const limit = 40
  if (query.passage && !root) {
    const p = (
      await payload.find({
        ...read,
        collection: 'passages',
        limit: 1,
        where: { ...where, id: { equals: query.passage } },
        select: { order: true, createdAt: true },
      })
    ).docs[0]
    if (!p) notFound()
    // Locate the saved passage's page in the shared order: order, -createdAt, id.
    const { totalDocs } = await payload.count({
      ...read,
      collection: 'passages',
      where: {
        ...where,
        or: [
          { order: { less_than: p.order } },
          { order: { equals: p.order }, createdAt: { greater_than: p.createdAt } },
          {
            order: { equals: p.order },
            createdAt: { equals: p.createdAt },
            id: { less_than: p.id },
          },
        ],
      },
    })
    page = Math.floor(totalDocs / limit) + 1
  }
  const children = await (root ? getRootSections : getDirectChildren)(payload, doc.id, {
    locale,
    page: childrenPage,
    limit: 40,
  })
  const passages = root
    ? null
    : await payload.find({
        ...read,
        collection: 'passages',
        where,
        sort: passageSort,
        page,
        limit,
        select: { text: true, displayLabel: true, number: true },
      })
  const url = (p: number, c: number) =>
    '/read/' + id + '?page=' + p + '&children=' + c + (root && !canonical ? '&root=1' : '')
  return (
    <article className="site-index">
      <h1>{doc.title}</h1>
      {children.docs.length > 0 && (
        <ul>
          {children.docs.map((s) => (
            <li key={s.id}>
              <Link href={'/read/' + s.id}>{s.title}</Link>
            </li>
          ))}
        </ul>
      )}
      {(children.hasNextPage || children.hasPrevPage) && (
        <nav aria-label={copy.browse.pages}>
          {children.hasPrevPage && (
            <Link href={url(page, childrenPage - 1)}>{copy.browse.prev}</Link>
          )}
          {children.hasNextPage && (
            <Link href={url(page, childrenPage + 1)}>{copy.browse.next}</Link>
          )}
        </nav>
      )}
      {passages?.docs.map((p) => {
        const id = 'p-' + p.id
        const content = (
          <>
            <strong>{p.displayLabel || p.number} </strong>
            {p.text?.[language] || p.text?.geez || p.text?.amharic || p.text?.english}
          </>
        )
        return p.id === query.passage ? (
          <SelectedPassage key={id} id={id}>
            {content}
          </SelectedPassage>
        ) : (
          <p key={id} id={id} className="my-4 whitespace-pre-line">
            {content}
          </p>
        )
      })}
      {!children.totalDocs && !passages?.totalDocs && (
        <p>{root ? copy.home.noSections : copy.home.noPassages}</p>
      )}
      {(passages?.hasNextPage || passages?.hasPrevPage) && (
        <nav aria-label={copy.browse.pages}>
          {passages.hasPrevPage && (
            <Link href={url(page - 1, childrenPage)}>{copy.browse.prev}</Link>
          )}
          {passages.hasNextPage && (
            <Link href={url(page + 1, childrenPage)}>{copy.browse.next}</Link>
          )}
        </nav>
      )}
    </article>
  )
}
