/**
 * Google sign-in through Cognito: Authorization Code + PKCE, no secret in the browser. The library loads
 * only when this mode is on, so the demo and local builds don't carry it.
 */
import type { User, UserManager } from 'oidc-client-ts'
import { COGNITO } from '@/lib/config'

let manager: Promise<UserManager> | null = null

function getManager(): Promise<UserManager> {
  manager ??= import('oidc-client-ts').then(
    ({ UserManager, WebStorageStateStore }) =>
      new UserManager({
        authority: COGNITO.authority,
        client_id: COGNITO.clientId,
        redirect_uri: `${window.location.origin}/auth/callback`,
        post_logout_redirect_uri: `${window.location.origin}/`,
        response_type: 'code',
        scope: 'openid email profile',
        // Stay signed in across tabs and visits; the refresh token renews the ID token.
        userStore: new WebStorageStateStore({ store: window.localStorage }),
        automaticSilentRenew: false,
        loadUserInfo: false,
      }),
  )
  return manager
}

export async function cognitoUser(): Promise<User | null> {
  return (await getManager()).getUser()
}

/** Goes to Google (through Cognito), then comes back to /auth/callback. */
export async function cognitoSignIn(returnTo: string): Promise<void> {
  await (await getManager()).signinRedirect({ extraQueryParams: { identity_provider: 'Google' }, state: { returnTo } })
}

let callback: Promise<{ user: User; returnTo: string }> | null = null

/** Finishes the sign-in on /auth/callback (once, even if React runs the effect twice). */
export function cognitoCallback(): Promise<{ user: User; returnTo: string }> {
  callback ??= getManager().then(async (um) => {
    const user = await um.signinRedirectCallback()
    const state = user.state as { returnTo?: string } | undefined
    return { user, returnTo: state?.returnTo?.startsWith('/') ? state.returnTo : '/' }
  })
  return callback
}

/** A valid ID token for the API, renewed with the refresh token when it has expired. */
export async function cognitoIdToken(): Promise<string | null> {
  const um = await getManager()
  let user = await um.getUser()
  if (user?.expired) {
    try {
      user = await um.signinSilent()
    } catch {
      user = null
    }
  }
  return user && !user.expired ? (user.id_token ?? null) : null
}

export async function cognitoSignOut(): Promise<void> {
  await (await getManager()).removeUser()
  const params = new URLSearchParams({ client_id: COGNITO.clientId, logout_uri: `${window.location.origin}/` })
  window.location.assign(`https://${COGNITO.domain}/logout?${params}`)
}
