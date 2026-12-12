import React from 'react'
import { publicPreferences } from '@/i18n/public/request'
import { headers as getHeaders } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import AccountView from './account-view'

interface AccountPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const headers = await getHeaders()
  const config = await configPromise
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers })

  if (!user) {
    redirect('/login?redirect=/account')
  }

  // Fetch full user record to inspect role, avatar, and password status
  const fullUser = await payload.findByID({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    showHiddenFields: true,
  })

  // Reject inactive users against current persisted database state
  if (!fullUser || (fullUser as any).isActive === false) {
    redirect('/login?error=account_inactive')
  }

  // Fetch linked provider accounts for this user
  const authAccountsResult = await payload.find({
    collection: 'auth-accounts',
    where: {
      // Telegram handoffs are linked identities, not website sign-in methods.
      provider: { not_equals: 'telegram' },
      user: {
        equals: user.id,
      },
    },
    overrideAccess: true,
  })

  const [{ copy }, resolvedParams] = await Promise.all([publicPreferences(), searchParams])
  let banner: { type: 'success' | 'info' | 'error'; message: string } | null = null
  for (const type of ['success', 'info', 'error'] as const) {
    const code = resolvedParams[type]
    if (typeof code === 'string') {
      const message = Object.entries(copy.notices).find(([key]) => key === code)?.[1]
      if (message || type === 'error')
        banner = { type, message: message ?? copy.notices.linking_failed }
      break
    }
  }

  const linkedAccounts = authAccountsResult.docs.map((acc) => ({
    id: String(acc.id),
    provider: acc.provider,
    providerAccountId: acc.providerAccountId,
    createdAt: acc.createdAt,
  }))

  const hasPassword = (fullUser as any).hasPassword === true && Boolean((fullUser as any).hash)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <AccountView
        text={copy.account}
        user={{
          id: String(fullUser.id),
          email: fullUser.email,
          name: (fullUser as any).name || '',
          role: (fullUser as any).role || 'member',
          avatarURL: (fullUser as any).avatarURL || '',
          isActive: (fullUser as any).isActive !== false,
          hasPassword,
        }}
        linkedAccounts={linkedAccounts}
        banner={banner}
      />
    </div>
  )
}
