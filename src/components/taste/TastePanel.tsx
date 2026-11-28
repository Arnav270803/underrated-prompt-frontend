import { Bookmark, Compass, Hammer, type LucideIcon, Wrench } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { Prompt } from '@/lib/api/types'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { useTasteInputs } from '@/lib/hooks/local'
import { readTaste, ROLE_LABEL, type RoleId, type Taste } from '@/lib/taste'
import { drawTasteArt } from '@/lib/taste-art'
import { ShareTasteDialog } from './ShareTasteDialog'

const PANEL = 'rounded-2xl border border-line bg-card p-5 sm:p-6'

/**
 * "Your taste", on the Saved page: made in this browser from what it has copied, used, saved, liked and opened. No
 * request, no sign-in; the only thing that can leave is the image, when its owner shares it.
 * `prompts`: ones the page has loaded anyway (for lists older than the notes the taste is made from).
 */
export function TastePanel({ prompts, className }: { prompts?: readonly Prompt[]; className?: string }) {
  const { signals, traits } = useTasteInputs(prompts)
  const taste = useMemo(() => readTaste(signals, traits), [signals, traits])
  return taste ? <TasteCard taste={taste} className={className} /> : <NoTaste className={className} />
}

function NoTaste({ className }: { className?: string }) {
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
          Nothing to go on yet. Open, like, copy or save a few prompts and it shows up here: a name, your mix, and an image to share if you
          want to. Only in this browser.
        </p>
      </div>
    </section>
  )
}

const ROLE_ICON: Record<RoleId, LucideIcon> = { maker: Hammer, collector: Bookmark, explorer: Compass }

/** With fewer prompts than this it's a first impression, and says so. */
const EARLY = 3

function TasteCard({ taste, className }: { taste: Taste; className?: string }) {
  const [sharing, setSharing] = useState(false)
  const RoleIcon = ROLE_ICON[taste.role]
  const chip = 'flex items-center gap-1.5 rounded-lg border border-line bg-inset px-2.5 py-1 text-[13px] text-fg-2 transition-colors hover:border-line-3 hover:text-fg'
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
                {taste.prompts < EARLY
                  ? `From ${taste.prompts === 1 ? 'one prompt' : `${taste.prompts} prompts`} so far. It sharpens as you go.`
                  : `From ${taste.prompts} prompts you opened, liked, copied or saved`}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:border-l lg:border-line lg:pl-8">
          <ul aria-label="Your categories" className="space-y-3">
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
          {(taste.tool || taste.tags.length > 0) && (
            <ul aria-label="Your tool and tags" className="mt-4 flex flex-wrap gap-2">
              {taste.tool && (
                <li>
                  <Link to={`/?q=${encodeURIComponent(taste.tool)}`} className={chip}>
                    <Wrench className="size-[13px] text-accent" strokeWidth={2.2} aria-hidden />
                    <span className="sr-only">Your tool: </span>
                    {taste.tool}
                  </Link>
                </li>
              )}
              {/* One row with the tool; the sentence names the third. */}
              {taste.tags.slice(0, 2).map((tag) => (
                <li key={tag}>
                  <Link to={`/?q=${encodeURIComponent(tag)}`} className={chip}>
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
  return <canvas ref={ref} width={ART_SIZE} height={ART_SIZE} role="img" aria-label={`Clay bowls, one for each category: ${mix}`} className={className} />
}
