import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import { en } from './en'
import { am } from './am'

export const publicPreferences = cache(async () => {
  const jar = await cookies()
  const locale = jar.get('menfesawi-language')?.value === 'am' ? 'am' : 'en'
  const theme = jar.get('menfesawi-theme')?.value === 'dark' ? 'dark' : 'light'
  return { locale, theme, copy: { en, am }[locale] } as const
})

export const publicViewer = cache(async () => {
  const config = await configPromise
  const requestHeaders = await headers()
  if (
    !(await cookies()).has(config.cookiePrefix + '-token') &&
    !requestHeaders.has('authorization')
  )
    return null
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: requestHeaders })
  return user?.isActive ? user : null
})
