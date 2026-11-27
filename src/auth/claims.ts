import type { Session } from '@/lib/api'

const ADMIN_GROUP = 'admin'

/** The claims inside a JWT (not verified: the API checks the token, this is only for showing who you are). */
export function decodeToken(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1] ?? ''
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>
  } catch {
    return null
  }
}

export function isExpired(claims: Record<string, unknown> | null, skewSeconds = 30): boolean {
  const exp = typeof claims?.exp === 'number' ? claims.exp : 0
  return exp * 1000 < Date.now() + skewSeconds * 1000
}

/**
 * Cognito puts groups in `cognito:groups`. `isAdmin` here is only a hint from the token: what the app shows
 * comes from the server's answer (useIsAdmin, GET /api/me), and the server checks every admin request itself.
 */
export function sessionFromClaims(claims: Record<string, unknown> | null): Session | null {
  if (!claims || typeof claims.sub !== 'string') return null
  const email = typeof claims.email === 'string' ? claims.email : ''
  const groups = Array.isArray(claims['cognito:groups']) ? (claims['cognito:groups'] as unknown[]).map(String) : []
  const name = typeof claims.name === 'string' && claims.name ? claims.name : email.split('@')[0] || 'You'
  return { userId: claims.sub, email, name, isAdmin: groups.includes(ADMIN_GROUP) }
}
