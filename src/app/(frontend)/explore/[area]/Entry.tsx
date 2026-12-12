import { notFound } from 'next/navigation'
import Link from 'next/link'
import type { Payload } from 'payload'
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { JSX } from 'react'
import type { PublicCopy } from '@/i18n/public/en'
import type { Locale } from '@/lib/public-search/query'

type Area = keyof PublicCopy['sources']
export async function Entry({
  payload,
  area,
  id,
  copy,
  locale,
}: {
  payload: Payload
  area: Area
  id: string
  copy: PublicCopy
  locale: Locale
}) {
  const read = {
    locale,
    depth: 0,
    draft: false,
    overrideAccess: false,
    limit: 1,
    where: { id: { equals: id }, _status: { equals: 'published' } },
  } as const
  let content: JSX.Element
  let title: string
  switch (area) {
    case 'teachings': {
      const [doc] = (
        await payload.find({
          ...read,
          collection: area,
          select: { title: true, content: true, attribution: true, sources: true, resources: true },
        })
      ).docs
      if (!doc) notFound()
      title = doc.title
      content = (
        <>
          {doc.attribution && <p>{doc.attribution}</p>}
          <RichText data={doc.content} />
          {doc.sources?.map((s) => (
            <p key={s.id}>{s.reference}</p>
          ))}
          {doc.resources?.map((r) => (
            <p key={r.id}>{r.title}</p>
          ))}
        </>
      )
      break
    }
    case 'hymns': {
      const [doc] = (
        await payload.find({
          ...read,
          collection: area,
          select: { title: true, summary: true, lyrics: true },
        })
      ).docs
      if (!doc) notFound()
      title = doc.title
      content = (
        <>
          <p>{doc.summary}</p>
          {(['geez', 'amharic', 'english'] as const).map(
            (l, i) =>
              doc.lyrics?.[l] && (
                <p key={l} lang={['gez', 'am', 'en'][i]} className="my-4 whitespace-pre-line">
                  {doc.lyrics[l]}
                </p>
              ),
          )}
        </>
      )
      break
    }
    case 'daily-readings': {
      const [doc] = (
        await payload.find({
          ...read,
          collection: area,
          select: { title: true, introduction: true, readings: { label: true } },
        })
      ).docs
      if (!doc) notFound()
      title = doc.title
      content = (
        <>
          <p>{doc.introduction}</p>
          {doc.readings?.map((r) => (
            <p key={r.id}>{r.label}</p>
          ))}
        </>
      )
      break
    }
    case 'books': {
      const [doc] = (
        await payload.find({
          ...read,
          collection: area,
          select: { title: true, description: true, authors: true },
        })
      ).docs
      if (!doc) notFound()
      title = doc.title
      content = (
        <>
          <p>{doc.authors?.map((a) => a.name).join(', ')}</p>
          <p>{doc.description}</p>
        </>
      )
      break
    }
    case 'publications': {
      const [doc] = (
        await payload.find({
          ...read,
          collection: area,
          select: { title: true, description: true },
        })
      ).docs
      if (!doc) notFound()
      title = doc.title
      content = (
        <>
          <p>{doc.description}</p>
          <Link href={'/read/' + doc.id + '?root=1'}>{copy.home.exploreReadings}</Link>
        </>
      )
      break
    }
    case 'synaxarium': {
      const [doc] = (
        await payload.find({ ...read, collection: area, select: { title: true, summary: true } })
      ).docs
      if (!doc) notFound()
      title = doc.title
      content = <p>{doc.summary}</p>
      break
    }
  }
  return (
    <article className="site-index">
      <Link href={'/explore/' + area}>{copy.sources[area]}</Link>
      <h1>{title}</h1>
      {content}
    </article>
  )
}
