'use client'

import { useEffect, useRef, type ReactNode } from 'react'

export function SelectedPassage({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    // Client navigation can update the URL fragment before the passage is mounted.
    const frame = requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ block: 'center' })
      ref.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [id])
  return (
    <p id={id} ref={ref} tabIndex={-1} aria-current="location" className="my-4 whitespace-pre-line">
      {children}
    </p>
  )
}
