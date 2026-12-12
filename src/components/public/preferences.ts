'use server'
import { cookies } from 'next/headers'

export async function setPublicPreference(value: 'en' | 'am' | 'light' | 'dark') {
  if (!['en', 'am', 'light', 'dark'].includes(value)) return
  const language = value === 'en' || value === 'am'
  const jar = await cookies()
  jar.set(language ? 'menfesawi-language' : 'menfesawi-theme', value, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })
}
