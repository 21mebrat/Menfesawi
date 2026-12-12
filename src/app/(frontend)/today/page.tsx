import Link from 'next/link'
import { getPayload } from 'payload'
import config from '@/payload.config'
import { publicPreferences } from '@/i18n/public/request'
import { resolvePublicEthiopianDate } from '@/lib/server/reading/resolvePublicEthiopianDate'

export default async function Today() {
  const { copy, locale } = await publicPreferences()
  const now = new Date()
  const options = {
    calendar: 'ethiopic',
    timeZone: 'Africa/Addis_Ababa',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  } as const
  const parts = new Intl.DateTimeFormat('en', {
    ...options,
    numberingSystem: 'latn',
  }).formatToParts(now)
  const part = (type: 'year' | 'month' | 'day') => Number(parts.find((p) => p.type === type)?.value)
  const data = await resolvePublicEthiopianDate(
    await getPayload({ config }),
    { year: part('year'), month: part('month'), day: part('day') },
    { locale },
  )
  return (
    <article className="site-index">
      <h1>{copy.home.todaysReading}</h1>
      <p>{new Intl.DateTimeFormat(locale, { ...options, month: 'long' }).format(now)}</p>
      {data.readingSets.length === 0 && <p>{copy.home.noReadings}</p>}
      {data.readingSets.map((set) => (
        <section key={set.id}>
          <h2>{set.title}</h2>
          <p>{set.introduction}</p>
          {set.readings.map((row, index) => (
            <div key={index} className="my-4">
              <h3 className="font-semibold">{row.label}</h3>
              {row.status === 'unavailable' ? (
                <p>{copy.home.unavailable}</p>
              ) : (
                <>
                  <Link href={'/read/' + row.section.id}>{row.section.title}</Link>
                  {row.passages.length === 0 && <p>{copy.home.noPassages}</p>}
                  {row.passages.map((p) => (
                    <p key={p.id} className="my-2 whitespace-pre-line">
                      {p.displayLabel || p.number}{' '}
                      {p.text[locale === 'am' ? 'amharic' : 'english'] ||
                        p.text.geez ||
                        p.text.amharic ||
                        p.text.english}
                    </p>
                  ))}
                </>
              )}
            </div>
          ))}
        </section>
      ))}
      <section id="commemorations">
        <h2>{copy.home.commemorations}</h2>
        {!data.commemorations.length && <p>{copy.home.noSaints}</p>}
        {data.commemorations.map((s) => (
          <div className="my-3" key={s.id}>
            <h3 className="font-semibold">{s.title}</h3>
            <p>{s.summary}</p>
          </div>
        ))}
        <Link className="text-primary underline" href="/explore/synaxarium">
          {copy.sources.synaxarium}
        </Link>
      </section>
    </article>
  )
}
