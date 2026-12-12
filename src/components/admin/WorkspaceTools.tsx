'use client'
import { useAdminTranslation } from '@/i18n/useAdminTranslation'

import { Popover } from '@base-ui/react/popover'
import { getTranslation } from '@payloadcms/translations'
import { Link, useConfig, useLocale } from '@payloadcms/ui'
import { useState } from 'react'
import { ThemeAction } from './ThemeAction'
import { Icon } from './icons'
import type { AdminItem } from './navigation'

import { SearchDialog, SearchFailures } from '../search/SearchDialog'
import { useSearchResults, type Failure } from '../search/useSearchResults'

export function WorkspaceTools({ items }: { items: AdminItem[] }) {
  const { t, languageOptions, i18n, switchLanguage } = useAdminTranslation()
  const {
    config: { localization, routes },
  } = useConfig()
  const contentLocale = useLocale()
  const [noticesOpen, setNoticesOpen] = useState(false)
  const notices = useSearchResults('workspace', routes.api, contentLocale?.code, items, noticesOpen)
  const loading = t('general:loading')
  const failureMessage = (reason: Failure['reason'], sources: string) =>
    t(`workspaceSearch:${reason}`, { sources })
  return (
    <div className="mf-tools">
      <SearchDialog
        scope="workspace"
        items={items}
        api={routes.api}
        locale={contentLocale?.code}
        link={Link}
        failureMessage={failureMessage}
        labels={{
          title: t('workspaceSearch:title'),
          trigger: t('workspaceSearch:trigger'),
          close: t('general:close'),
          placeholder: t('workspaceSearch:placeholder'),
          results: t('workspaceSearch:results'),
          more: t('workspaceSearch:more'),
          collections: t('general:collections'),
          empty: t('workspaceSearch:empty'),
          description: t('workspaceSearch:description'),
          loading,
          retry: t('workspaceSearch:retry'),
        }}
      />
      {switchLanguage && languageOptions.length > 1 && (
        <select
          className="mf-tool mf-language"
          aria-label={t('workspaceNav:interfaceLanguage')}
          value={i18n.language}
          onChange={({ currentTarget: { value } }) => {
            const language = languageOptions.find((option) => option.value === value)
            if (language) {
              void switchLanguage(language.value)
              return
            }
            const locale =
              localization && localization.locales.find(({ code }) => value === `content-${code}`)
            if (locale) {
              // Open the same editor in the selected locale, honoring its beforeunload guard.
              const url = new URL(window.location.href)
              url.searchParams.set('locale', locale.code)
              window.location.assign(url.href)
            }
          }}
        >
          <optgroup label={t('workspaceNav:interfaceLanguage')}>
            {languageOptions.map(({ label, value }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </optgroup>
          {localization && (
            <optgroup label={t('general:locale')}>
              {localization.locales.map(({ code, label }) => (
                <option
                  key={code}
                  value={`content-${code}`}
                  disabled={code === contentLocale?.code}
                >
                  {getTranslation(label, i18n)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      )}
      <ThemeAction />
      <Popover.Root open={noticesOpen} onOpenChange={setNoticesOpen}>
        <Popover.Trigger className="mf-tool" aria-label={t('workspaceSearch:notices')}>
          <Icon name="bell" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner sideOffset={8} align="end" className="mf-popup-layer">
            <Popover.Popup className="mf-notice">
              <Popover.Title>{t('workspaceSearch:notices')}</Popover.Title>
              <Popover.Description>{t('workspaceSearch:latest')}</Popover.Description>
              {notices.loading && <p role="status">{loading}</p>}
              <SearchFailures
                preview={notices}
                message={failureMessage}
                retry={t('workspaceSearch:retry')}
              />
              {notices.rows.map((row) => (
                <Link
                  key={row.href}
                  href={row.href}
                  prefetch={false}
                  className="mf-result"
                  onClick={() => setNoticesOpen(false)}
                >
                  <Icon name={row.collection.slug} />
                  <div>
                    {row.title}
                    <small>{row.collection.label}</small>
                  </div>
                </Link>
              ))}
              {!notices.loading && !notices.failures.length && !notices.rows.length && (
                <p>{t('workspaceMetrics:empty')}</p>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
