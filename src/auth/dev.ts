/**
 * Sign-in against the local backend (`npm run dev` in the backend repo): any email, optionally as an admin.
 * It stands in for Google sign-in and never exists in AWS.
 */
import { ApiError } from '@/lib/api'
import { readJSON, removeKey, writeJSON } from '@/lib/storage'
import { decodeToken, isExpired } from './claims'

const KEY = 'up:dev-token'

export function devToken(): string | null {
  const token = readJSON<string | null>(KEY, null)
  return token && !isExpired(decodeToken(token)) ? token : null
}

export async function devSignIn(input: { email: string; name?: string; admin: boolean }): Promise<string> {
  let response: Response
  try {
    response = await fetch('/dev-auth/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  } catch {
    throw new ApiError("Can't reach the local backend. Is `npm run dev` running in the backend repo?", 0, 'network')
  }
  const body = (await response.json().catch(() => null)) as { idToken?: string; error?: { message?: string } } | null
  if (!response.ok || !body?.idToken) throw new ApiError(body?.error?.message ?? 'Sign-in failed.', response.status)
  writeJSON(KEY, body.idToken)
  return body.idToken
}

export function devSignOut(): void {
  removeKey(KEY)
}
