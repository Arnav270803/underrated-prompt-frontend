/** Search-console and Bing tags, only when a token is set. Empty values are left out. */

export type HtmlTag = {
  tag: 'meta'
  attrs: Record<string, string>
  injectTo: 'head'
}

export function verificationTags(env: Record<string, string | undefined>): HtmlTag[] {
  const meta = (name: string, content: string): HtmlTag => ({
    tag: 'meta',
    attrs: { name, content },
    injectTo: 'head',
  })
  const tags: HtmlTag[] = []
  const google = env.VITE_GOOGLE_SITE_VERIFICATION?.trim()
  const bing = env.VITE_BING_SITE_VERIFICATION?.trim()
  if (google) tags.push(meta('google-site-verification', google))
  if (bing) tags.push(meta('msvalidate.01', bing))
  return tags
}
