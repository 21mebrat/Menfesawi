// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { parseReference, previewHits, type Hit } from '@/lib/public-search/query'

describe('public search queries', () => {
  it.each(['John 3:16', 'John3:16', 'John chapter 3 verse 16', 'John ፫፥፲፮'])(
    'interprets %s as a book, chapter and verse',
    (q) => {
      expect(parseReference(q)).toEqual({ name: 'John', chapter: 3, verse: 16, bare: false })
    },
  )
  it('preserves numbered books and handles number-only and Amharic references', () => {
    expect(parseReference('3:16')).toMatchObject({ name: '', chapter: 3, verse: 16 })
    expect(parseReference('1 John 3')).toMatchObject({ name: '1 John', chapter: 3 })
    expect(parseReference('፲፮')).toMatchObject({ bare: true, chapter: 16 })
    expect(parseReference('ዮሐንስ ምዕራፍ ፫ ቁጥር ፲፮')).toEqual({
      name: 'ዮሐንስ',
      chapter: 3,
      verse: 16,
      bare: false,
    })
    expect(parseReference('verse 16')).toMatchObject({ chapter: undefined, verse: 16 })
    expect(parseReference('daily prayer')).toBe(null)
  })
  it('prioritizes exact titles and ranks text evidence within the same tier deterministically', () => {
    const hit = (title: string, detail: string): Hit => ({
      id: title,
      title,
      detail,
      source: 'books',
      href: '/x/' + title,
    })
    const rows = [
      hit('B', 'prayer'),
      hit('Prayer', ''),
      hit('A', 'no match'),
      hit('Prayer book', ''),
    ]
    const rank = (items: Hit[]) =>
      previewHits([{ source: 'books', hasNext: false, rows: items }], 'prayer').map((h) => h.title)
    expect(rank(rows)).toEqual(['Prayer', 'Prayer book', 'B', 'A'])
    expect(rank([...rows].reverse())).toEqual(rank(rows))
  })
})
