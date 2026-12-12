'use client'

import type { PublicCopy } from '@/i18n/public/en'
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface LoginFormProps {
  initialMode: 'signin' | 'signup'
  text: PublicCopy['login']
  notices: PublicCopy['notices']
  redirectTarget: string
}

export default function LoginForm({ redirectTarget, text, notices, initialMode }: LoginFormProps) {
  const router = useRouter()
  const [mode, setMode] = useState(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<
    keyof typeof text | 'account_inactive' | 'account_conflict' | null
  >(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (mode === 'signup') {
      if (password.length < 8) {
        setError('shortPassword')
        return
      }
      if (password !== confirmPassword) {
        setError('mismatch')
        return
      }
    }

    setIsLoading(true)

    try {
      const endpoint = mode === 'signup' ? '/api/auth/register' : '/api/auth/login'
      const payload = mode === 'signup' ? { name, email, password } : { email, password }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        setError(
          response.status === 403
            ? 'account_inactive'
            : response.status === 409
              ? 'account_conflict'
              : mode === 'signup'
                ? 'registerFailed'
                : 'failed',
        )
        return
      }

      // Successful login or registration
      router.push(redirectTarget)
      router.refresh()
    } catch {
      setError('connection')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-2 rounded-lg bg-muted p-1 text-center text-xs font-medium">
        <button
          type="button"
          onClick={() => {
            setMode('signin')
            setError(null)
          }}
          className={`rounded-md py-1.5 transition-all ${
            mode === 'signin'
              ? 'bg-card text-foreground shadow-xs font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {text.signin}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup')
            setError(null)
          }}
          className={`rounded-md py-1.5 transition-all ${
            mode === 'signup'
              ? 'bg-card text-foreground shadow-xs font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {text.signup}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
          >
            {error === 'account_inactive' || error === 'account_conflict'
              ? notices[error]
              : text[error]}
          </div>
        )}

        {mode === 'signup' && (
          <div className="space-y-1.5">
            <Label htmlFor="name">{text.name}</Label>
            <Input
              id="name"
              type="text"
              placeholder={text.example}
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isLoading}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="email">{text.email}</Label>
          <Input
            id="email"
            type="email"
            placeholder="name@example.com"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">{text.password}</Label>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            required
            minLength={8}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
          />
        </div>

        {mode === 'signup' && (
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">{text.confirm}</Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder="••••••••"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isLoading}
            />
          </div>
        )}

        <Button
          type="submit"
          className="w-full bg-primary text-primary-foreground hover:bg-primary-hover"
          disabled={isLoading}
        >
          {isLoading
            ? mode === 'signup'
              ? text.creating
              : text.signing
            : mode === 'signup'
              ? text.signupEmail
              : text.signinEmail}
        </Button>
      </form>
    </div>
  )
}
