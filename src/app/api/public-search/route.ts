import { getPayload } from 'payload'
import config from '@/payload.config'
import { searchPublicCatalogue } from '@/lib/server/reading/public-search'
import { normalizeTerm, previewHits, type PublicPreview } from '@/lib/public-search/query'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const term = normalizeTerm(params.get('q') ?? '')
  const groups = term
    ? await searchPublicCatalogue(
        await getPayload({ config }),
        term,
        params.get('locale') === 'am' ? 'am' : 'en',
      )
    : []
  const rows = previewHits(groups, term)
  const preview: PublicPreview = {
    rows,
    failed: groups.filter((g) => g.failed).map((g) => g.source),
    more: groups
      .filter(
        (g) => g.hasNext || g.rows.length > rows.filter((row) => row.source === g.source).length,
      )
      .map((g) => g.source),
  }
  return Response.json(preview, { headers: { 'Cache-Control': 'no-store' } })
}
