// Replace each empty sample with the approved public profile or page URL.
// The Telegram destination is resolved from the existing public announcement group.
export const footerURLs: Record<
  'facebook' | 'instagram' | 'privacy' | 'terms' | 'accessibility' | 'contact',
  string | null
> = {
  facebook: null,
  instagram: null,
  privacy: null,
  terms: null,
  accessibility: null,
  contact: null,
}
