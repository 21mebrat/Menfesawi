'use client'

import { Dialog } from '@base-ui/react/dialog'
import { useRef, useState, type ComponentType, type ReactNode } from 'react'
import { Icon } from '../admin/icons'
import {
  useSearchResults,
  type Failure,
  type SearchScope,
  type SearchItem,
} from './useSearchResults'
import './search.css'

type FailureMessage = (reason: Failure['reason'], sources: string) => string

export function SearchFailures({
  preview,
  message,
  retry,
}: {
  preview: ReturnType<typeof useSearchResults>
  message: FailureMessage
  retry: string
}) {
  if (!preview.failures.length) return null
  return (
    <div role="alert">
      {(['expired', 'denied', 'failed'] as const).map((reason) => {
        const sources = preview.failures.filter((f) => f.reason === reason).map((f) => f.source)
        return sources.length ? <p key={reason}>{message(reason, sources.join(', '))}</p> : null
      })}
      <button type="button" onClick={preview.retry}>
        {retry}
      </button>
    </div>
  )
}

export function SearchDialog({
  items,
  scope,
  api,
  locale,
  labels,
  failureMessage,
  link: Link,
  onSubmit,
}: {
  items: SearchItem[]
  scope: SearchScope
  api: string
  locale: string | undefined
  labels: Record<
    | 'title'
    | 'trigger'
    | 'close'
    | 'placeholder'
    | 'results'
    | 'more'
    | 'collections'
    | 'empty'
    | 'description'
    | 'loading'
    | 'retry',
    string
  >
  failureMessage: FailureMessage
  link: ComponentType<{
    href: string
    prefetch: false
    onClick: () => void
    className: string
    children: ReactNode
  }>
  onSubmit?: (query: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const needle = query.trim().toLocaleLowerCase()
  const matches = (value: string) => value.toLocaleLowerCase().includes(needle)
  const collections = items.filter(
    (item) => !item.searchOnly && (matches(item.label) || matches(item.slug)),
  )
  const search = useSearchResults(scope, api, locale, items, open, query)
  const title = labels.title
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) setQuery('')
      }}
    >
      <Dialog.Trigger className="mf-search-trigger" aria-label={title}>
        <Icon name="search" size={22} />
        <span>{labels.trigger}</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="mf-search-backdrop" />
        <Dialog.Popup className="mf-search-dialog" initialFocus={input}>
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="mf-search-close" aria-label={labels.close}>
              <Icon name="close" />
            </Dialog.Close>
          </header>
          <label className="mf-search-field">
            <Icon name="search" />
            <input
              ref={input}
              type="search"
              maxLength={scope === 'public' ? 100 : 120}
              value={query}
              placeholder={labels.placeholder}
              aria-label={title}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.nativeEvent.isComposing &&
                  query.trim() &&
                  onSubmit
                ) {
                  event.preventDefault()
                  onSubmit(query.trim())
                  setOpen(false)
                }
              }}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="mf-result-list">
            {search.loading && <p role="status">{labels.loading}</p>}
            <SearchFailures preview={search} message={failureMessage} retry={labels.retry} />
            {search.rows.length > 0 && (
              <>
                <h3>{labels.results}</h3>
                {search.rows.map((row) => (
                  <Link
                    href={row.href}
                    key={row.href}
                    className="mf-result"
                    prefetch={false}
                    onClick={() => setOpen(false)}
                  >
                    <Icon name={row.collection.slug} />
                    <div>
                      {row.title}
                      <small>
                        {[row.collection.label, row.detail].filter(Boolean).join(' · ')}
                      </small>
                    </div>
                  </Link>
                ))}
              </>
            )}
            {search.more.length > 0 && (
              <div>
                <p role="status">{labels.more}</p>
                {search.more.map((item) => (
                  <Link
                    key={item.slug}
                    className="mf-result"
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    href={item.href}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
            {collections.length > 0 && (
              <>
                <h3>{labels.collections}</h3>
                <div className="mf-search-collections">
                  {collections.map((item) => (
                    <Link
                      key={item.slug}
                      href={item.href}
                      prefetch={false}
                      className="mf-result"
                      onClick={() => setOpen(false)}
                    >
                      <Icon name={item.slug} />
                      {item.label}
                    </Link>
                  ))}
                </div>
              </>
            )}
            {!search.loading &&
              !search.failures.length &&
              !search.rows.length &&
              !collections.length && <p role="status">{labels.empty}</p>}
          </div>
          <Dialog.Description>{labels.description}</Dialog.Description>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
