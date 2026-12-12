import { redirect } from 'next/navigation'
import { publicPreferences } from '@/i18n/public/request'
import { telegram, TelegramFailure } from '@/lib/server/library/telegram'
import { isJsonObject, isValidTelegramUsername } from '@/lib/server/social/telegram'

export const dynamic = 'force-dynamic'

async function publicGroupURL() {
  const id = process.env.TELEGRAM_PUBLIC_GROUP_ID?.trim()
  if (!id || id === process.env.TELEGRAM_STORAGE_CHAT_ID?.trim()) return null
  if (id.startsWith('@') && isValidTelegramUsername(id.slice(1)))
    return 'https://t.me/' + id.slice(1)
  if (!/^-\d+$/.test(id) || !process.env.TELEGRAM_BOT_TOKEN) return null
  try {
    const chat = await telegram('getChat', { chat_id: id })
    if (
      isJsonObject(chat) &&
      String(chat.id) === id &&
      chat.type === 'supergroup' &&
      isValidTelegramUsername(chat.username)
    ) {
      return 'https://t.me/' + chat.username
    }
  } catch (error) {
    if (!(error instanceof TelegramFailure)) throw error
  }
  return null
}

export default async function TelegramGroup() {
  const url = await publicGroupURL()
  if (url) redirect(url)
  const { copy } = await publicPreferences()
  return (
    <article className="site-index">
      <h1>{copy.footer.community}</h1>
      <p>{copy.footer.groupUnavailable}</p>
    </article>
  )
}
