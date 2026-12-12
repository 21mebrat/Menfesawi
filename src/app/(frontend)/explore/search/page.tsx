import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { publicPreferences } from '@/i18n/public/request'
import { isSource, normalizeTerm, resultsURL, type Source } from '@/lib/public-search/query'
import { searchPublicCatalogue } from '@/lib/server/reading/public-search'

export default async function Results({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; source?: string; page?: string }>
}) {
  const [params, { copy, locale }] = await Promise.all([searchParams, publicPreferences()])
  const term = normalizeTerm(typeof params.q === 'string' ? params.q : '')
  const page = Number(params.page ?? 1)
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    (params.source !== undefined && !isSource(params.source)) ||
    (!params.source && page !== 1)
  )
    notFound()
  const source = params.source
  const groups = term
    ? await searchPublicCatalogue(await getPayload({ config }), term, locale, source, page)
    : []
  const label = (key: Source) =>
    key === 'passages'
      ? copy.search.passages
      : key === 'publication-sections'
        ? copy.search.sections
        : copy.sources[key]
  return (
    <article className="site-index">
      <h1>{source ? label(source) : copy.browse.results}</h1>
      <form role="search" className="site-index-search" action="/explore/search">
        <input
          type="search"
          name="q"
          defaultValue={term}
          maxLength={100}
          aria-label={copy.nav.searchSite}
          placeholder={copy.search.placeholder}
        />
        {source && <input type="hidden" name="source" value={source} />}
        <button className="site-cta">{copy.nav.search}</button>
      </form>
      {!term && <p>{copy.search.description}</p>}
      {term && groups.every((g) => !g.failed && !g.rows.length) && <p>{copy.browse.noMatches}</p>}
      {groups.map((g) => (
        <section key={g.source}>
          {g.failed ? (
            <p role="alert">{copy.search.failed.replace('{sources}', label(g.source))}</p>
          ) : (
            <>
              {!!g.rows.length && (
                <>
                  {!source && (
                    <h2>
                      <Link href={resultsURL(term, g.source)}>{label(g.source)}</Link>
                    </h2>
                  )}
                  <ul>
                    {g.rows.map((row) => (
                      <li key={row.id}>
                        <Link href={row.href}>
                          <strong>{row.title}</strong>
                        </Link>
                        {row.detail && <p>{row.detail}</p>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {(g.hasNext || (source && page > 1)) && (
                <nav aria-label={copy.browse.pages}>
                  {source && page > 1 && (
                    <Link href={resultsURL(term, source, page - 1)}>{copy.browse.prev}</Link>
                  )}
                  {g.hasNext && (
                    <Link href={resultsURL(term, g.source, source ? page + 1 : 1)}>
                      {source ? copy.browse.next : copy.browse.all}
                    </Link>
                  )}
                </nav>
              )}
            </>
          )}
        </section>
      ))}
    </article>
  )
}
