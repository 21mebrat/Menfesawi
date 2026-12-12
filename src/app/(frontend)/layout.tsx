import type { ReactNode } from 'react'
import '../global.css'
import '@/components/public/site.css'
import { brandLogoPath } from '@/components/BrandLogo'
import { MobileTabs, SiteFooter, SiteHeader } from '@/components/public/SiteChrome'
import { publicPreferences, publicViewer } from '@/i18n/public/request'

export async function generateMetadata() {
  const { copy } = await publicPreferences()
  return { title: copy.site, description: copy.meta, icons: { icon: brandLogoPath } }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [prefs, viewer] = await Promise.all([publicPreferences(), publicViewer()])
  const props = { ...prefs, member: Boolean(viewer) }
  return (
    <html lang={prefs.locale} className={prefs.theme}>
      <body className="public-site bg-background text-foreground antialiased">
        <SiteHeader {...props} />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter copy={props.copy} member={props.member} year={new Date().getUTCFullYear()} />
        <MobileTabs {...props} />
      </body>
    </html>
  )
}
