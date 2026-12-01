import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/auth/AuthProvider'
import { LogoMark } from '@/components/brand/Logo'
import { buttonClass } from '@/components/ui/Button'

/** Where Google sign-in (through Cognito) comes back to. */
export default function AuthCallbackPage() {
  const { completeSignIn } = useAuth()
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    completeSignIn()
      .then((returnTo) => navigate(returnTo, { replace: true }))
      .catch(() => setFailed(true))
  }, [completeSignIn, navigate])

  return (
    <div className="grid min-h-[60vh] place-items-center text-center" aria-busy={!failed}>
      <title>Signing in · Underrated Prompts</title>
      {failed ? (
        <div>
          <p className="text-[17px] font-semibold">Sign-in didn&apos;t finish</p>
          <p className="mt-1 text-[14px] text-muted">The link may have expired. Please try again.</p>
          <Link to="/profile" className={buttonClass('primary', 'md', 'mt-5')}>
            Try again
          </Link>
        </div>
      ) : (
        <div>
          <LogoMark className="mx-auto size-11" />
          <p role="status" className="mt-4 text-[14px] text-muted">
            Signing you in…
          </p>
        </div>
      )}
    </div>
  )
}
