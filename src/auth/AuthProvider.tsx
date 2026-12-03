import { useQueryClient } from '@tanstack/react-query'
import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from 'react'
import { type Session, setTokenSource } from '@/lib/api'
import { AUTH_MODE } from '@/lib/config'
import { readJSON, removeKey, writeJSON } from '@/lib/storage'
import { getVisitorId } from '@/lib/visitor'
import { decodeToken, sessionFromClaims } from './claims'
import { devSignOut, devToken } from './dev'
import { DevSignInDialog } from './DevSignInDialog'

/**
 * Sign-in is only needed to share prompts. Visitors browse, copy, like and save without it.
 *
 * Three modes (src/lib/config.ts), one shape for the rest of the app:
 *   cognito  Google sign-in through Cognito (AWS)
 *   dev      the local backend's sign-in: any email, optionally as an admin
 *   mock     the in-browser demo, which pretends to sign in with Google
 */
interface AuthContextValue {
  session: Session | null
  signingIn: boolean
  signInWithGoogle: () => Promise<void>
  signOut: () => void
  /** Finishes a Cognito sign-in on /auth/callback; returns where to go next. */
  completeSignIn: () => Promise<string>
}

const AuthContext = createContext<AuthContextValue | null>(null)
const DEMO_SESSION_KEY = 'up:demo-session'
const PRIVATE_QUERIES = ['me', 'my-submissions', 'admin-queue', 'admin-reports', 'admin-avatars', 'admin-choice', 'admin-visitors']

function initialSession(): Session | null {
  if (AUTH_MODE === 'mock') {
    return readJSON<Session | null>(DEMO_SESSION_KEY, null)
  }
  if (AUTH_MODE === 'dev') {
    const token = devToken()
    return token ? sessionFromClaims(decodeToken(token)) : null
  }
  return null
}

const loadCognito = () => import('./cognito')

if (AUTH_MODE === 'dev') setTokenSource(async () => devToken())
if (AUTH_MODE === 'cognito') setTokenSource(async () => (await loadCognito()).cognitoIdToken())

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(initialSession)
  const [signingIn, setSigningIn] = useState(false)
  const [devDialog, setDevDialog] = useState(false)

  // Cognito keeps the signed-in user in localStorage; pick it up on load.
  useEffect(() => {
    if (AUTH_MODE !== 'cognito') return
    void loadCognito()
      .then((cognito) => cognito.cognitoUser())
      .then((user) => setSession(user ? sessionFromClaims(user.profile as Record<string, unknown>) : null))
  }, [])

  const signedIn = useCallback(
    async (next: Session | null) => {
      setSession(next)
      await queryClient.invalidateQueries({ queryKey: ['me'] })
    },
    [queryClient],
  )

  const signInWithGoogle = useCallback(async () => {
    if (AUTH_MODE === 'dev') {
      setDevDialog(true)
      return
    }
    if (AUTH_MODE === 'cognito') {
      setSigningIn(true)
      await (await loadCognito()).cognitoSignIn(window.location.pathname + window.location.search)
      return
    }
    setSigningIn(true)
    // Demo: stands in for the Google consent screen.
    await new Promise((resolve) => setTimeout(resolve, 900))
    const next: Session = {
      userId: `demo-${getVisitorId().slice(0, 8)}`,
      email: 'you@example.com',
      name: 'Demo Creator',
      // In the demo you are also the admin, so you can review your own submissions.
      isAdmin: true,
    }
    writeJSON(DEMO_SESSION_KEY, next)
    setSigningIn(false)
    await signedIn(next)
  }, [signedIn])

  const signOut = useCallback(() => {
    for (const key of PRIVATE_QUERIES) queryClient.removeQueries({ queryKey: [key] })
    setSession(null)
    if (AUTH_MODE === 'cognito') void loadCognito().then((cognito) => cognito.cognitoSignOut())
    else if (AUTH_MODE === 'dev') devSignOut()
    else removeKey(DEMO_SESSION_KEY)
  }, [queryClient])

  const completeSignIn = useCallback(async () => {
    const { user, returnTo } = await (await loadCognito()).cognitoCallback()
    await signedIn(sessionFromClaims(user.profile as Record<string, unknown>))
    return returnTo
  }, [signedIn])

  const value = useMemo(
    () => ({ session, signingIn, signInWithGoogle, signOut, completeSignIn }),
    [session, signingIn, signInWithGoogle, signOut, completeSignIn],
  )

  return (
    <AuthContext value={value}>
      {children}
      {AUTH_MODE === 'dev' && (
        <DevSignInDialog
          open={devDialog}
          onClose={() => setDevDialog(false)}
          onSignedIn={(token) => {
            setDevDialog(false)
            void signedIn(sessionFromClaims(decodeToken(token)))
          }}
        />
      )}
    </AuthContext>
  )
}

export function useAuth(): AuthContextValue {
  const context = use(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
