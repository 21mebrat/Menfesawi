export const catalogueFields = {
  publications: ['title', 'slug', 'description', 'attribution'],
  books: ['title', 'slug', 'authors.name', 'description'],
  teachings: [
    'title',
    'slug',
    'attribution',
    'sources.reference',
    'resources.title',
    'content.root.children.children.text',
    'content.root.children.children.children.text',
    'content.root.children.children.children.children.text',
  ],
  hymns: ['title', 'slug', 'summary', 'lyrics.geez', 'lyrics.amharic', 'lyrics.english'],
  synaxarium: ['title', 'slug', 'summary'],
  'daily-readings': ['title', 'slug', 'introduction', 'readings.label'],
  'publication-sections': ['title', 'slug', 'displayLabel', 'introduction'],
  passages: ['displayLabel', 'text.geez', 'text.amharic', 'text.english'],
} as const

export type Source = keyof typeof catalogueFields
export const isSource = (s: unknown): s is Source =>
  typeof s === 'string' && Object.hasOwn(catalogueFields, s)
export const searchSources = Object.keys(catalogueFields).filter(isSource)
export type Hit = { id: string; source: Source; title: string; detail: string; href: string }
export type SearchGroup = { source: Source; rows: Hit[]; hasNext: boolean; failed?: boolean }
export type PublicPreview = { rows: Hit[]; more: Source[]; failed: Source[] }
export type Locale = 'am' | 'en'

export function resultsURL(term: string, source?: Source, page?: number) {
  const params = new URLSearchParams({ q: term })
  if (source) params.set('source', source)
  if (page && page > 1) params.set('page', String(page))
  return '/explore/search?' + params
}
export function normalizeTerm(term: string) {
  return term.slice(0, 100).normalize('NFKC').trim().replace(/\s+/gu, ' ')
}

// Scripture chapter and verse numbers fit in the Ethiopic units, tens and hundreds.
function arabicNumerals(value: string) {
  return value.replace(/[፩-፻]+/gu, (digits) => {
    let total = 0
    let part = 0
    for (const char of digits) {
      const n = char.charCodeAt(0) - 0x1368
      if (char === '፻') {
        total += (part || 1) * 100
        part = 0
      } else part += n <= 9 ? n : (n - 9) * 10
    }
    return String(total + part)
  })
}
export function parseReference(query: string) {
  const text = arabicNumerals(query)
    .replace(/(?:chapter|ምዕራፍ|ምዕራፍ፡)\s*(?=\d)/iu, ' ')
    .replace(/(\d)\s*(?:verse|ቁጥር)\s*(?=\d)/iu, '$1:')
    .trim()
  const verseOnly = /^(?:verse|ቁጥር)\s*(\d{1,6})$/iu.exec(text)
  if (verseOnly) return { name: '', chapter: undefined, verse: Number(verseOnly[1]), bare: false }
  const match = /^(?:(.*?[\p{L}\p{M}.])\s*)?(\d{1,6})(?:\s*[:፡፥]\s*(\d{1,6}))?$/u.exec(text)
  if (!match) return null
  return {
    name: match[1]?.trim() ?? '',
    chapter: Number(match[2]),
    verse: match[3] ? Number(match[3]) : undefined,
    bare: /^\d+$/.test(text) && !/chapter|ምዕራፍ/iu.test(query),
  }
}

export function previewHits(groups: SearchGroup[], term: string) {
  const needle = normalizeTerm(term).toLocaleLowerCase()
  const reference = parseReference(needle)
  // Exact references, then exact titles, title prefixes, title substrings and body matches.
  // Rank only the bounded preview. Collection pages expose the complete match set.
  const rank = (row: Hit) => {
    if (reference && (row.source === 'passages' || row.source === 'publication-sections')) return 0
    const title = row.title.toLocaleLowerCase()
    return title === needle ? 1 : title.startsWith(needle) ? 2 : title.includes(needle) ? 3 : 4
  }
  // BM25 breaks ties within each priority tier using the bounded candidate set.
  // Counts are local to this preview; no global corpus or reader data is maintained.
  const words = (value: string) => value.toLocaleLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
  const terms = [...new Set(words(needle))]
  const candidates = groups
    .flatMap((g) => g.rows)
    .map((row) => {
      const tokens = words(row.title + ' ' + row.detail)
      const frequency = new Map<string, number>()
      for (const token of tokens) frequency.set(token, (frequency.get(token) ?? 0) + 1)
      return { row, tier: rank(row), frequency, length: tokens.length }
    })
  if (!candidates.length) return []
  const mean = candidates.reduce((n, d) => n + d.length, 0) / candidates.length || 1
  const idf = terms.map((t) => {
    const docs = candidates.filter((d) => d.frequency.has(t)).length
    return Math.log1p((candidates.length - docs + 0.5) / (docs + 0.5))
  })
  const k1 = 1.2,
    b = 0.75
  return candidates
    .map((d) => ({
      ...d,
      score: terms.reduce((score, t, i) => {
        const tf = d.frequency.get(t) ?? 0
        return score + (idf[i] * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / mean))
      }, 0),
    }))
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        b.score - a.score ||
        a.row.title.localeCompare(b.row.title) ||
        a.row.href.localeCompare(b.row.href),
    )
    .slice(0, 12)
    .map((d) => d.row)
}
