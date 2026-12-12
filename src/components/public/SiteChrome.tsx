'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useId, useMemo, useRef, useTransition } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { SearchDialog } from '@/components/search/SearchDialog'
import More from '@hugeicons/core-free-icons/MoreHorizontalIcon'
import Login from '@hugeicons/core-free-icons/Login01Icon'
import Moon from '@hugeicons/core-free-icons/Moon02Icon'
import Sun from '@hugeicons/core-free-icons/Sun03Icon'
import Close from '@hugeicons/core-free-icons/Cancel01Icon'
import Chevron from '@hugeicons/core-free-icons/ArrowDown01Icon'
import Calendar from '@hugeicons/core-free-icons/Calendar01Icon'
import Home from '@hugeicons/core-free-icons/Home01Icon'
import Book from '@hugeicons/core-free-icons/BookOpen02Icon'
import Library from '@hugeicons/core-free-icons/LibraryIcon'
import Bookmark from '@hugeicons/core-free-icons/Bookmark02Icon'
import type { PublicCopy } from '@/i18n/public/en'
import { brandLogoPath } from '@/components/BrandLogo'
import { footerURLs } from './links'
import { setPublicPreference } from './preferences'

type Props = {
  copy: PublicCopy
  locale: 'en' | 'am'
  theme: 'light' | 'dark'
  member: boolean
}
const destinations = {
  home: '/',
  today: '/today',
  read: '/explore/publications',
  library: '/explore/books',
  teachings: '/explore/teachings',
}
type Section = keyof typeof destinations
const navItems: Section[] = ['home', 'today', 'read', 'library', 'teachings']

function Mark({ name }: { name: string }) {
  return (
    <Link href="/" className="site-brand">
      <span aria-hidden="true" style={{ maskImage: 'url(' + brandLogoPath + ')' }} />
      {name}
    </Link>
  )
}

function Preferences({
  copy: { nav },
  locale,
  theme,
  expanded = false,
}: Pick<Props, 'copy' | 'locale' | 'theme'> & { expanded?: boolean }) {
  const [pending, start] = useTransition()
  const change = (value: Props['locale'] | Props['theme']) =>
    start(() => setPublicPreference(value))
  const dark = theme === 'dark'
  return (
    <>
      <label className="site-language">
        <span aria-hidden="true">
          {expanded ? nav[locale] : locale === 'am' ? nav.shortAm : nav.shortEn}
        </span>
        <HugeiconsIcon icon={Chevron} size={12} aria-hidden="true" />
        <select
          aria-label={nav.language}
          value={locale}
          disabled={pending}
          onChange={(e) => change(e.target.value === 'am' ? 'am' : 'en')}
        >
          <option value="en">{nav.en}</option>
          <option value="am">{nav.am}</option>
        </select>
      </label>
      <button
        type="button"
        className="site-icon site-theme"
        aria-label={dark ? nav.toLight : nav.toDark}
        disabled={pending}
        onClick={() => change(dark ? 'light' : 'dark')}
      >
        <HugeiconsIcon icon={dark ? Sun : Moon} size={21} aria-hidden="true" />
        {expanded && <span>{dark ? nav.dark : nav.light}</span>}
      </button>
    </>
  )
}

function MobileMore(props: Props) {
  const { nav } = props.copy
  const ref = useRef<HTMLDialogElement>(null)
  const titleID = useId()
  useEffect(() => {
    const desktop = matchMedia('(min-width: 960px)')
    const resize = () => {
      if (desktop.matches) ref.current?.close()
    }
    desktop.addEventListener('change', resize)
    return () => desktop.removeEventListener('change', resize)
  }, [])
  return (
    <>
      <button
        type="button"
        className="site-tab"
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        <HugeiconsIcon icon={More} size={21} aria-hidden="true" />
        <span>{nav.more}</span>
      </button>
      <dialog
        ref={ref}
        className="site-dialog"
        aria-labelledby={titleID}
        onClick={(e) => {
          if (e.target === ref.current || (e.target instanceof Element && e.target.closest('a')))
            ref.current?.close()
        }}
      >
        <div className="site-dialog-inner">
          <div className="site-dialog-heading">
            <h2 id={titleID}>{nav.more}</h2>
            <form method="dialog">
              <button className="site-icon" aria-label={nav.close} type="submit">
                <HugeiconsIcon icon={Close} size={18} aria-hidden="true" />
              </button>
            </form>
          </div>
          <Link className="site-more-link" href={destinations.teachings}>
            {nav.teachings}
          </Link>
          <div className="site-menu-prefs">
            <Preferences {...props} expanded />
          </div>
        </div>
      </dialog>
    </>
  )
}

function currentSection(path: string) {
  if (path.startsWith('/read/')) return 'read'
  if (['/explore/synaxarium', '/explore/daily-readings', '/explore/hymns'].includes(path))
    return 'read'
  return navItems.find((key) => path === destinations[key])
}

export function SiteHeader(props: Props) {
  const { copy, member, locale } = props
  const router = useRouter()
  const sources = useMemo(
    () => [
      ...Object.entries(copy.sources).map(([slug, label]) => ({
        slug,
        label,
        href: '/explore/' + slug,
      })),
      {
        slug: 'publication-sections',
        label: copy.search.sections,
        href: '/explore/publications',
        searchOnly: true,
      },
      {
        slug: 'passages',
        label: copy.search.passages,
        href: '/explore/publications',
        searchOnly: true,
      },
    ],
    [copy],
  )
  const { nav } = copy
  const active = currentSection(usePathname())
  const links = navItems.map((key) => (
    <Link key={key} aria-current={active === key ? 'page' : undefined} href={destinations[key]}>
      {nav[key]}
    </Link>
  ))
  const accountHref = member ? '/account' : '/login'
  return (
    <header className="site-header">
      <a className="site-skip" href="#main-content">
        {nav.skip}
      </a>
      <div className="site-bar">
        <Mark name={copy.site} />
        <nav aria-label={nav.main} className="site-nav">
          {links}
        </nav>
        <div className="site-header-actions">
          <SearchDialog
            scope="public"
            items={sources}
            api="/api"
            locale={locale}
            link={Link}
            onSubmit={(q) => router.push('/explore/search?' + new URLSearchParams({ q }))}
            failureMessage={(_reason, sources) => copy.search.failed.replace('{sources}', sources)}
            labels={{
              ...copy.search,
              title: nav.searchSite,
              trigger: nav.search,
              placeholder: copy.search.placeholder,
              close: nav.close,
              empty: copy.browse.noMatches,
              results: copy.browse.results,
            }}
          />
          <div className="site-tools">
            <Preferences {...props} />
            <Link className="site-cta" href={accountHref}>
              {member ? nav.space : nav.signIn}
            </Link>
          </div>
        </div>
      </div>
    </header>
  )
}

function FooterLink({
  href,
  label,
  unconfigured,
}: {
  href: string | null
  label: string
  unconfigured: string
}) {
  return href ? (
    <a href={href}>{label}</a>
  ) : (
    <span aria-disabled="true" title={unconfigured}>
      {label}
      <span className="sr-only"> — {unconfigured}</span>
    </span>
  )
}

export function SiteFooter(props: Pick<Props, 'copy' | 'member'> & { year: number }) {
  const {
    copy: { nav, footer: f, sources, site },
    member,
    year,
  } = props
  const socials = (
    <div className="site-socials">
      <a href="/community/telegram">{f.telegram} ↗</a>
      {(['facebook', 'instagram'] as const).map((key) => (
        <FooterLink
          key={key}
          href={footerURLs[key]}
          label={f[key] + ' ↗'}
          unconfigured={f.unconfigured}
        />
      ))}
    </div>
  )
  const groups: {
    title: string
    mobileTitle?: string
    hint: string
    links: [string, string | null][]
  }[] = [
    {
      title: nav.read,
      hint: f.readHint,
      links: [
        [sources.publications, destinations.read],
        [sources.synaxarium, '/explore/synaxarium'],
        [sources['daily-readings'], '/explore/daily-readings'],
      ],
    },
    {
      title: f.explore,
      hint: f.exploreHint,
      links: [
        [sources.books, destinations.library],
        [nav.teachings, destinations.teachings],
        [sources.hymns, '/explore/hymns'],
        [nav.space, member ? '/account' : '/login?redirect=/account'],
      ],
    },
    {
      title: site,
      mobileTitle: f.about,
      hint: f.aboutHint,
      links: [
        [f.aboutUs, '/#about-menfesawi'],
        [f.contact, footerURLs.contact],
        [f.community, '/community/telegram'],
      ],
    },
  ]
  return (
    <footer className="site-footer">
      <div className="site-foot-inner">
        <div className="site-foot-grid">
          <div className="site-identity">
            <Mark name={site} />
            <p>{f.mission}</p>
            <small>{f.tradition}</small>
            {socials}
          </div>
          {groups.map((group) => {
            const links = (
              <ul>
                {group.links.map(([label, href]) => (
                  <li key={label}>
                    <FooterLink href={href} label={label} unconfigured={f.unconfigured} />
                  </li>
                ))}
              </ul>
            )
            return (
              <div key={group.links[0][1]} className="site-foot-group">
                <div className="site-foot-desktop">
                  <h2>{group.title}</h2>
                  {links}
                </div>
                <details>
                  <summary>
                    <strong>{group.mobileTitle ?? group.title}</strong>
                    <span>{group.hint}</span>
                  </summary>
                  {links}
                </details>
              </div>
            )
          })}
        </div>
        <div className="site-socials-mobile">{socials}</div>
        <div className="site-foot-base">
          <small>
            © {year} {site}
          </small>
          <div className="site-policies">
            {(['privacy', 'terms', 'accessibility'] as const).map((key) => (
              <FooterLink
                key={key}
                href={footerURLs[key]}
                label={f[key]}
                unconfigured={f.unconfigured}
              />
            ))}
          </div>
          <small>{f.purpose}</small>
        </div>
      </div>
    </footer>
  )
}

export function MobileTabs(props: Props) {
  const {
    copy: { nav },
    member,
  } = props
  const path = usePathname()
  const current = currentSection(path)
  const tabs = [
    { key: 'home', href: destinations.home, icon: Home },
    { key: 'today', href: destinations.today, icon: Calendar },
    { key: 'read', href: destinations.read, icon: Book },
    { key: 'library', href: destinations.library, icon: Library },
    {
      key: member ? 'space' : 'login',
      href: member ? '/account' : '/login?redirect=/account',
      icon: member ? Bookmark : Login,
    },
  ] as const
  return (
    <nav className="site-tabs" aria-label={nav.mobile}>
      {tabs.map(({ key, href, icon }) => (
        <Link
          key={key}
          className="site-tab"
          href={href}
          aria-current={
            key === current ||
            (key === 'space' && path === '/account') ||
            (key === 'login' && path === '/login')
              ? 'page'
              : undefined
          }
        >
          <HugeiconsIcon icon={icon} size={21} aria-hidden="true" />
          <span>{nav[key]}</span>
        </Link>
      ))}
      <MobileMore key={path} {...props} />
    </nav>
  )
}
