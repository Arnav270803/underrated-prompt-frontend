import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router'

/** Back to where you came from; `to`, if you came straight here. */
export function BackLink({ to, children }: { to: string; children: string }) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(to))}
      className="-ml-1 inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-[14px] font-medium text-muted transition-colors hover:text-fg"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </button>
  )
}
