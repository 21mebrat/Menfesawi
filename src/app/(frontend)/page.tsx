import Link from 'next/link'
import { createLocalReq, getPayload } from 'payload'
import { HugeiconsIcon } from '@hugeicons/react'
import Book from '@hugeicons/core-free-icons/BookOpen02Icon'
import Music from '@hugeicons/core-free-icons/MusicNote01Icon'
import config from '@/payload.config'
import { publicPreferences, publicViewer } from '@/i18n/public/request'
import { listMyReadingProgress } from '@/lib/server/reading-progress/service'
import './home.css'

async function featuredBooks(locale: 'en' | 'am') {
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'books',
    overrideAccess: false,
    draft: false,
    depth: 1,
    locale,
    where: { _status: { equals: 'published' } },
    sort: ['-updatedAt', 'id'],
    limit: 3,
    select: { title: true, description: true, authors: true, cover: true },
    populate: { media: { url: true, purpose: true } },
  })
  return docs
}

async function lastPosition(user: Awaited<ReturnType<typeof publicViewer>>, locale: 'en' | 'am') {
  if (!user) return null
  const payload = await getPayload({ config })
  const req = await createLocalReq({ user, locale }, payload)
  const { docs } = await listMyReadingProgress({ req, locale, limit: 1 })
  return docs[0] ?? null
}

function Arrow() {
  return <span aria-hidden="true"> →</span>
}
function Cross() {
  return (
    <i aria-hidden="true" className="home-cross">
      <i />
    </i>
  )
}
function WordmarkArt() {
  return (
    <div className="home-word-art" aria-hidden="true">
      <Cross />
      <HugeiconsIcon icon={Book} size={106} strokeWidth={1.25} />
    </div>
  )
}

export default async function HomePage() {
  const [{ locale, copy }, user] = await Promise.all([publicPreferences(), publicViewer()])
  const { home: h, nav, sources } = copy
  const [library, progress] = await Promise.allSettled([
    featuredBooks(locale),
    lastPosition(user, locale),
  ])
  if (library.status === 'rejected')
    console.error('Public homepage could not load the library selection.')
  if (progress.status === 'rejected')
    console.error('Public homepage could not load the reading position.')
  const saved = progress.status === 'fulfilled' ? progress.value : null
  const position = saved?.status === 'available' ? saved : null
  const resume = position
    ? '/read/' +
      position.section.id +
      (position.passage ? '?passage=' + position.passage.id + '#p-' + position.passage.id : '')
    : '/explore/publications'
  const tiles = [
    [h.bible, h.bibleHint, '/read/holy-bible'],
    [h.maryam, h.maryamHint, '/read/wudase-maryam'],
    [sources.synaxarium, h.saintsHint, '/explore/synaxarium'],
    [sources['daily-readings'], h.dailyHint, '/explore/daily-readings'],
  ]
  return (
    <article className="home-page">
      <header className="home-intro" id="about-menfesawi">
        <p className="home-eyebrow">{user ? h.memberIntro : h.welcome}</p>
        <h1>
          {user ? (
            <>
              <span className="home-wide">{h.memberHeadline}</span>
              <span className="home-small">{h.headline}</span>
            </>
          ) : (
            h.headline
          )}
        </h1>
        <p>{h.subtitle}</p>
      </header>
      <section className="home-word">
        <p className="home-eyebrow">{h.todaysReading}</p>
        <h2>{h.begin}</h2>
        <p>{h.quiet}</p>
        <div className="home-word-actions">
          <Link href="/today" className="home-read">
            {h.readToday}
          </Link>
          <Link href="/explore/daily-readings" className="home-wide">
            {h.exploreReadings}
            <Arrow />
          </Link>
        </div>
        <WordmarkArt />
      </section>
      <section className="home-saints">
        <h2 className="home-small">{h.commemorations}</h2>
        <div className="home-saints-card">
          <p className="home-eyebrow home-wide">{h.commemorations}</p>
          <h3>{h.lives}</h3>
          <p className="home-wide">{h.saintsIntro}</p>
          <Link href="/today#commemorations" className="home-link">
            {h.exploreSaints}
            <Arrow />
          </Link>
        </div>
      </section>
      {user ? (
        <section className="home-return">
          <h2 className="home-small">{h.resume}</h2>
          <div className="home-return-card">
            <span className="home-return-icon">
              <HugeiconsIcon icon={Book} size={26} />
            </span>
            <div>
              <p className="home-eyebrow home-wide">{h.resume}</p>
              <strong>
                {position
                  ? [position.publication.title, position.section.title].filter(Boolean).join(' · ')
                  : progress.status === 'rejected' || saved?.status === 'unavailable'
                    ? h.progressError
                    : h.start}
              </strong>
              {!saved && progress.status === 'fulfilled' && <p>{h.startHelp}</p>}
            </div>
            <Link className="home-return-link" href={resume}>
              {position ? h.resume : h.exploreReadings}
              <Arrow />
            </Link>
          </div>
        </section>
      ) : (
        <section className="home-invite">
          <div>
            <h2>
              <span className="home-wide">{h.personal}</span>
              <span className="home-small">{h.personalMobile}</span>
            </h2>
            <p>
              <span className="home-wide">{h.save}</span>
              <span className="home-small">{h.saveMobile}</span>
            </p>
          </div>
          <Link href="/login?mode=signup" className="site-cta">
            {h.create}
            <span className="home-small">
              <Arrow />
            </span>
          </Link>
        </section>
      )}
      <section className="home-pray">
        <header className="home-section-title">
          <h2>{nav.read}</h2>
          <Link className="home-link" href="/explore/publications">
            {h.viewAll}
            <Arrow />
          </Link>
        </header>
        <div className="home-tiles">
          {tiles.map(([title, hint, href], idx) => (
            <Link href={href} key={href} className="home-tile">
              {idx === 1 ? <Cross /> : <HugeiconsIcon icon={Book} size={23} aria-hidden="true" />}
              <div>
                <strong>{title}</strong>
                <small>{hint}</small>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="home-library">
        <header className="home-section-title">
          <h2>{h.library}</h2>
          <Link className="home-link" href="/explore/books">
            {h.browseLibrary}
            <Arrow />
          </Link>
        </header>
        <div className="home-books">
          {library.status === 'fulfilled' && library.value.length ? (
            library.value.map((book) => {
              const image =
                typeof book.cover === 'object' && book.cover?.purpose === 'content'
                  ? book.cover.url
                  : null
              return (
                <Link className="home-book" key={book.id} href={'/explore/books?item=' + book.id}>
                  <span className="home-cover" aria-hidden="true">
                    {image ? (
                      // Uploaded artwork already has its book title alongside it.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={image} alt="" loading="lazy" />
                    ) : (
                      <>
                        <Cross />
                        <small>{copy.site}</small>
                      </>
                    )}
                  </span>
                  <span className="home-book-copy">
                    <strong>{book.title}</strong>
                    <small>{book.authors?.map((a) => a.name).join(', ') || book.description}</small>
                    <span className="home-link">
                      {h.openBook}
                      <Arrow />
                    </span>
                  </span>
                </Link>
              )
            })
          ) : (
            <div className="home-empty">
              <HugeiconsIcon icon={Book} size={25} aria-hidden="true" />
              <p>{library.status === 'rejected' ? h.libraryError : h.libraryEmpty}</p>
            </div>
          )}
        </div>
      </section>
      <section className="home-more">
        <div className="home-small">
          <h2>{h.combined}</h2>
          <p>{h.combinedHint}</p>
        </div>
        {[
          [h.teachings, h.teachHint, h.openTeach, nav.teachings, '/explore/teachings'],
          [h.hymns, h.hymnHint, h.openHymns, sources.hymns, '/explore/hymns'],
        ].map(([title, hint, label, short, href], idx) => (
          <Link key={href} href={href}>
            <HugeiconsIcon icon={idx ? Music : Book} size={28} aria-hidden="true" />
            <div>
              <strong className="home-wide">{title}</strong>
              <p className="home-wide">{hint}</p>
              <span className="home-link">
                <span className="home-wide">{label}</span>
                <span className="home-small">{short}</span>
                <Arrow />
              </span>
            </div>
          </Link>
        ))}
      </section>
    </article>
  )
}
