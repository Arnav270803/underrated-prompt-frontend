import { Bookmark, Compass, Hammer, Heart, type LucideIcon } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Skeleton } from '@/components/ui/misc'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { useSignals } from '@/lib/hooks/local'
import { useSearchIndex } from '@/lib/hooks/queries'
import { readTaste, ROLE_LABEL, type RoleId, type Taste } from '@/lib/taste'
import { drawTasteArt } from '@/lib/taste-art'
import { ShareTasteDialog } from './ShareTasteDialog'

const PANEL = 'rounded-2xl border border-line bg-card p-5 sm:p-6'

/**
 * "Your taste", on the Saved page: made from what this browser has saved, liked and copied, in this browser. It
 * sends nothing; the only thing that can leave is the image, when its owner shares it.
 */
export function TastePanel({ className }: { className?: string }) {
  const { saved, liked, copied } = useSignals()
  const any = saved.length + liked.length + copied.length > 0
  const { data, isPending, isError } = useSearchIndex(any)
  const result = useMemo(() => (data ? readTaste({ saved, liked, copied }, data.items) : null), [data, saved, liked, copied])

  if (!any) return <Locked className={className} />
  if (isPending) return <Skeleton className={cn('h-[262px] rounded-2xl', className)} />
  // The list below says what went wrong and has the button to try again.
  if (isError || !result) return null
  return result.ready ? <TasteCard taste={result.taste} className={className} /> : <Locked have={result.have} need={result.need} className={className} />
}

/** Not enough to go on yet. `need` is unknown until something has been saved, liked or copied. */
function Locked({ have = 0, need, className }: { have?: number; need?: number; className?: string }) {
  const more = (need ?? 0) - have
  return (
    <section aria-labelledby="taste-heading" className={cn(PANEL, 'flex items-center gap-5', className)}>
      <span aria-hidden className="hidden size-12 shrink-0 place-items-center rounded-xl border border-line-2 bg-inset text-muted sm:grid">
        <Compass className="size-[22px]" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="taste-heading" className="text-[18px] font-semibold tracking-[-0.01em]">
          Your taste
        </h2>
        <p className="mt-1 text-[14px] leading-relaxed text-muted">
          {need
            ? `Save, like or copy ${more} more ${more === 1 ? 'prompt' : 'prompts'} and it shows up here. Only in this browser.`
            : 'Save, like or copy a few prompts and it shows up here. Only in this browser.'}
        </p>
      </div>
      {need !== undefined && need > 1 && (
        <p className="flex shrink-0 items-center gap-1.5">
          <span className="sr-only">
            {have} of {need}
          </span>
          {Array.from({ length: need }, (_, i) => (
            <span key={i} aria-hidden className={cn('h-2 w-6 rounded-full', i < have ? 'bg-accent' : 'bg-accent/20')} />
          ))}
        </p>
      )}
    </section>
  )
}

const ROLE_ICON: Record<RoleId, LucideIcon> = { maker: Hammer, collector: Bookmark, fan: Heart, explorer: Compass }

function TasteCard({ taste, className }: { taste: Taste; className?: string }) {
  const [sharing, setSharing] = useState(false)
  const RoleIcon = ROLE_ICON[taste.role]
  return (
    <section aria-labelledby="taste-heading" className={cn(PANEL, className)}>
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(270px,340px)]">
        <div className="min-w-0">
          <h2 id="taste-heading" className="text-[24px] font-semibold tracking-[-0.02em]">
            Your taste
          </h2>
          <div className="mt-4 flex items-start gap-4 sm:items-center sm:gap-6">
            <TasteArt taste={taste} className="size-[104px] shrink-0 rounded-xl sm:size-[206px] sm:rounded-2xl" />
            <div className="min-w-0">
              <p className="text-[23px] font-bold leading-[1.15] tracking-[-0.02em] sm:text-[31px]">
                {taste.vibe} <span className="mr-1">{ROLE_LABEL[taste.role]}</span>{' '}
                {/* The name already says it: the badge is for the eye. */}
                <span
                  aria-hidden
                  className="inline-flex -translate-y-[3px] items-center gap-1 rounded-full bg-accent px-2.5 py-1 align-middle text-[13px] font-semibold leading-none tracking-normal text-accent-ink"
                >
                  <RoleIcon className="size-3.5" strokeWidth={2.4} />
                  {ROLE_LABEL[taste.role]}
                </span>
              </p>
              <p className="mt-2.5 max-w-[42ch] text-[14.5px] leading-relaxed text-fg-2 sm:mt-3 sm:text-[15.5px]">{taste.summary}</p>
              <p className="mt-2 text-[12.5px] text-muted">
                From {taste.prompts} {taste.prompts === 1 ? 'prompt' : 'prompts'} you saved, liked or copied
              </p>
            </div>
          </div>
        </div>

        <div className="lg:border-l lg:border-line lg:pl-8">
          <ul aria-label="What you go for" className="space-y-3">
            {taste.shares.map(({ type, percent }, i) => (
              <li key={type}>
                <p className="flex justify-between text-[14px]">
                  <span>{TYPE_BY_ID[type].label}</span>
                  <span className="tabular-nums">{percent}%</span>
                </p>
                <div aria-hidden className="mt-1.5 h-[7px] overflow-hidden rounded-full bg-accent/15">
                  <m.div
                    className="h-full origin-left rounded-full bg-accent"
                    style={{ width: `${percent}%` }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.08 * i }}
                  />
                </div>
              </li>
            ))}
          </ul>
          {taste.rest > 0 && <p className="mt-2 text-[12.5px] text-muted">And {taste.rest}% of everything else</p>}
          {taste.tags.length > 0 && (
            <ul aria-label="Your tags" className="mt-4 flex flex-wrap gap-2">
              {taste.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    to={`/?q=${encodeURIComponent(tag)}`}
                    className="block rounded-lg border border-line bg-inset px-2.5 py-1 text-[13px] text-fg-2 transition-colors hover:border-line-3 hover:text-fg"
                  >
                    #{tag}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => setSharing(true)}
            className="mt-4 h-10 w-full rounded-[10px] border border-accent/60 text-[14px] font-medium text-fg transition-colors hover:border-accent hover:bg-accent/[0.08]"
          >
            Share image
          </button>
          <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted">Only in this browser. Nobody sees it unless you share the image.</p>
        </div>
      </div>
      <ShareTasteDialog taste={taste} open={sharing} onClose={() => setSharing(false)} />
    </section>
  )
}

/** Big enough for the largest place it's shown, on a sharp screen. */
const ART_SIZE = 480

function TasteArt({ taste, className }: { taste: Taste; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    try {
      const ctx = ref.current?.getContext('2d')
      if (ctx) drawTasteArt(ctx, taste, { x: 0, y: 0, width: ART_SIZE, height: ART_SIZE })
    } catch {
      // A browser that can't draw it goes without: it's decoration, the numbers are next to it.
    }
  }, [taste])
  const mix = taste.shares.map(({ type, percent }) => `${TYPE_BY_ID[type].label} ${percent}%`).join(', ')
  return <canvas ref={ref} width={ART_SIZE} height={ART_SIZE} role="img" aria-label={`Clay bowls, one for each type: ${mix}`} className={className} />
}
