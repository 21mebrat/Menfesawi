import { Entry } from './Entry'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload, type Where } from 'payload'
import config from '@/payload.config'
import { publicPreferences } from '@/i18n/public/request'

const sections = [
  'publications',
  'books',
  'teachings',
  'hymns',
  'synaxarium',
  'daily-readings',
] as const
type Source = (typeof sections)[number]
const isSource = (value: string): value is Source => sections.some((source) => source === value)

export default async function Browse({
  params,
  searchParams,
}: {
  params: Promise<{ area: string }>
  searchParams: Promise<{ q?: string; page?: string; item?: string }>
}) {
  const [{ area }, query, { locale, copy }] = await Promise.all([
    params,
    searchParams,
    publicPreferences(),
  ])
  if (!isSource(area)) notFound()
  const q = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : ''
  const page = Number(query.page ?? 1)
  if (!Number.isSafeInteger(page) || page < 1) notFound()
  const item = query.item
  if (item !== undefined && (typeof item !== 'string' || !/^[a-f0-9]{24}$/i.test(item))) notFound()
  const sources = [area]
  const where: Where = {
    _status: { equals: 'published' },
    ...(item && { id: { equals: item } }),
    ...(q && { title: { contains: q } }),
  }
  const payload = await getPayload({ config })
  if (item) return <Entry payload={payload} id={item} area={area} locale={locale} copy={copy} />
  const groups = await Promise.all(
    sources.map(async (source) => {
      const field =
        source === 'books' || source === 'publications'
          ? 'description'
          : source === 'daily-readings'
            ? 'introduction'
            : source === 'teachings'
              ? 'attribution'
              : 'summary'
      // Explicitly anonymous reads, even when a staff member uses the public site.
      const result = await payload.find({
        collection: source,
        where,
        locale,
        draft: false,
        overrideAccess: false,
        depth: 0,
        select: { title: true, [field]: true },
        sort: ['title', 'id'],
        page,
        limit: 20,
      })
      return {
        source,
        ...result,
        rows: result.docs.map((doc) => {
          const summary: unknown = Reflect.get(doc, field)
          return {
            id: doc.id,
            title: doc.title,
            summary: typeof summary === 'string' ? summary : '',
          }
        }),
      }
    }),
  )
  function href(source: Source, num: number) {
    const search = new URLSearchParams()
    if (q) search.set('q', q)
    if (num > 1) search.set('page', String(num))
    return '/explore/' + source + (search.size ? '?' + search : '')
  }
  return (
    <article className="site-index">
      <h1>{copy.sources[area]}</h1>
      <form role="search" className="site-index-search">
        <input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={100}
          aria-label={copy.nav.searchContent}
          placeholder={copy.nav.searchContent}
        />
        <button className="site-cta">{copy.nav.search}</button>
      </form>
      {!groups.some((g) => g.rows.length) && <p>{q ? copy.browse.noMatches : copy.browse.empty}</p>}
      {groups
        .filter((group) => group.rows.length || group.hasPrevPage)
        .map((group) => (
          <section key={group.source}>
            <ul>
              {group.rows.map((row) => (
                <li key={row.id}>
                  <Link
                    href={
                      area === 'publications'
                        ? '/read/' + row.id + '?root=1'
                        : '/explore/' + area + '?item=' + row.id
                    }
                  >
                    <strong>{row.title}</strong>
                  </Link>
                  {row.summary && <p>{row.summary}</p>}
                </li>
              ))}
            </ul>
            <nav aria-label={copy.browse.pages}>
              {group.hasPrevPage && (
                <Link href={href(group.source, page - 1)}>{copy.browse.prev}</Link>
              )}
              {group.hasNextPage && (
                <Link href={href(group.source, page + 1)}>{copy.browse.next}</Link>
              )}
            </nav>
          </section>
        ))}
    </article>
  )
}
