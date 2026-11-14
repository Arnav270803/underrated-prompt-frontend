import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { inputClass } from '@/components/ui/Field'
import { readJSON, writeJSON } from '@/lib/storage'
import { devSignIn } from './dev'

const LAST_EMAIL = 'up:dev-email'

/** The local stand-in for Google sign-in: pick any email; tick admin to review submissions. */
export function DevSignInDialog({
  open,
  onClose,
  onSignedIn,
}: {
  open: boolean
  onClose: () => void
  onSignedIn: (token: string) => void
}) {
  const [email, setEmail] = useState(() => readJSON(LAST_EMAIL, 'you@example.com'))
  const [admin, setAdmin] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const token = await devSignIn({ email: email.trim(), admin })
      writeJSON(LAST_EMAIL, email.trim())
      onSignedIn(token)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Local sign-in"
      description="Stands in for Google sign-in on your machine. The same email always gets the same account."
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[13.5px] font-medium text-fg-2">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            autoComplete="off"
            autoFocus
          />
        </label>
        <label className="flex items-center gap-2.5 text-[14px] text-fg-2">
          <input type="checkbox" checked={admin} onChange={(e) => setAdmin(e.target.checked)} className="size-4 accent-accent" />
          Sign in as an admin (can review submissions)
        </label>
        {error && <p className="text-[13.5px] text-[#fca5a5]">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" variant="primary" loading={busy}>
            Sign in
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
