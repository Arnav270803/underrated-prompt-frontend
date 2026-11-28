import {
  AudioLines,
  BookOpen,
  ChevronLeft,
  Clapperboard,
  Code,
  GraduationCap,
  Image as ImageIcon,
  ListChecks,
  MessageCircle,
  PenLine,
  Shapes,
  Timer,
  type LucideIcon,
  Zap,
} from 'lucide-react'
import { m } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { CloseButton, Modal } from '@/components/ui/Dialog'
import { TOOL_GROUPS } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { type FinderAnswers, MAKE_BY_ID, MAKE_OPTIONS, type MakeId, TIME_OPTIONS, type TimeId, withAnswers } from '@/lib/finder'
import type { FinderOpening } from '@/lib/hooks/finder'
import { useFinderTools, useSurprise } from '@/lib/hooks/finder-dialog'

/** The questions, and the answer each of them skips. */
const STEPS: Array<{ title: string; answer: keyof FinderAnswers }> = [
  { title: 'What do you want to make?', answer: 'make' },
  { title: 'Which tool do you use?', answer: 'tool' },
  { title: 'How much time do you have?', answer: 'time' },
]
const LAST_STEP = STEPS.length - 1

interface Look {
  icon: LucideIcon
  tint: string
}

const MAKE_LOOK: Record<MakeId, Look> = {
  image: { icon: ImageIcon, tint: 'text-peach' },
  write: { icon: PenLine, tint: 'text-accent' },
  code: { icon: Code, tint: 'text-lilac' },
  sound: { icon: AudioLines, tint: 'text-fg-2' },
  learn: { icon: GraduationCap, tint: 'text-warning' },
  work: { icon: ListChecks, tint: 'text-sky' },
}

const TIME_LOOK: Record<TimeId, Look> = {
  quick: { icon: Zap, tint: 'text-warning' },
  medium: { icon: Timer, tint: 'text-accent' },
  deep: { icon: BookOpen, tint: 'text-sky' },
}

const GROUP_ICON: Record<string, LucideIcon> = { 'Chat & text': MessageCircle, Image: ImageIcon, Video: Clapperboard, Audio: AudioLines }
const toolIcon = (tool: string) => GROUP_ICON[TOOL_GROUPS.find((group) => group.tools.includes(tool))?.label ?? ''] ?? MessageCircle

/** Three questions, one at a time. Picking an answer moves on; the last one filters the grid. A sheet on phones. */
export default function FinderDialog({ opening, onClose }: { opening: FinderOpening; onClose: () => void }) {
  const [answers, setAnswers] = useState<FinderAnswers>(opening.answers)
  const [step, setStep] = useState(() => Math.min(LAST_STEP, Math.max(0, opening.step)))
  const { surprise, pending, problem } = useSurprise()
  const { search } = useLocation()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  // Closing goes back one history entry, so it must happen once, however many ways it's asked for.
  const closed = useRef(false)

  // Each question takes the focus when it appears, so it's read out and Tab starts at its answers.
  useEffect(() => heading.current?.focus(), [step])

  const close = () => {
    if (closed.current) return
    closed.current = true
    onClose()
  }

  const answer = (patch: FinderAnswers) => {
    const next = { ...answers, ...patch }
    setAnswers(next)
    if (step < LAST_STEP) {
      setStep(step + 1)
      return
    }
    // The grid, filtered. The sort stays; a search or a type chip gives way to the answers. This replaces the
    // finder's own history entry, so Back leads to the grid as it was.
    const params = withAnswers(new URLSearchParams(search), next)
    params.delete('q')
    params.delete('type')
    void navigate({ pathname: '/', search: params.toString() }, { replace: true })
  }
  const skip = () => answer({ [STEPS[step]!.answer]: undefined })

  return (
    <Modal
      open
      sheet
      onClose={close}
      label="Find a prompt"
      className="w-[min(754px,calc(100vw-24px))] overflow-hidden rounded-[14px] border-accent/25 bg-card-2 backdrop:bg-ink/70 backdrop:backdrop-blur-[7px]"
    >
      {/* The browser keeps a dialog 38px shorter than the window; inside that, only the answers scroll. */}
      <div className="flex max-h-[calc(100dvh-38px)] flex-col">
        <div className="px-5 pt-3 sm:px-7 sm:pt-7">
          <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line-3 sm:hidden" />
          <div className="flex h-8 items-center gap-3">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                aria-label="Back to the previous question"
                className="-ml-2 grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-white/5 hover:text-fg"
              >
                <ChevronLeft className="size-5" aria-hidden />
              </button>
            )}
            <p id="finder-step" className="text-[15px] text-fg-2">
              Step {step + 1} of {STEPS.length}
            </p>
            <span aria-hidden className="flex items-center gap-[7px]">
              {STEPS.map(({ title }, i) => (
                <span key={title} className={cn('size-[7px] rounded-full transition-colors', i === step ? 'bg-accent' : 'bg-accent/40')} />
              ))}
            </span>
            <CloseButton onClick={close} className="-mr-1.5 ml-auto" />
          </div>
        </div>

        <m.div
          key={step}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-7 sm:pb-7 [@media(min-width:40rem)_and_(min-height:620px)]:min-h-[372px]"
        >
          <h2
            ref={heading}
            tabIndex={-1}
            aria-describedby="finder-step"
            className="mt-3 text-[25px] font-semibold leading-tight tracking-[-0.02em] outline-none sm:text-[31px]"
          >
            {STEPS[step]!.title}
          </h2>
          {step === 0 && (
            <Tiles>
              {MAKE_OPTIONS.map(({ id, label }) => (
                <Tile key={id} {...MAKE_LOOK[id]} label={label} selected={answers.make === id} onClick={() => answer({ make: id })} />
              ))}
            </Tiles>
          )}
          {step === 1 && <ToolTiles make={answers.make} selected={answers.tool} onPick={(tool) => answer({ tool })} />}
          {step === 2 && (
            <Tiles className="max-sm:grid-cols-1">
              {TIME_OPTIONS.map(({ id, label, hint }) => (
                <Tile key={id} {...TIME_LOOK[id]} size="tall" label={label} hint={hint} selected={answers.time === id} onClick={() => answer({ time: id })} />
              ))}
            </Tiles>
          )}
        </m.div>

        {/* Always in view, however long the answers are. */}
        <div className="border-t border-line px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 sm:px-7 sm:pb-4 sm:pt-4">
          {problem && (
            <p role="alert" className="mb-2 rounded-lg bg-danger/10 px-3 py-2 text-[13.5px] text-danger-2">
              {problem}
            </p>
          )}
          <div className="flex items-center justify-between gap-x-4">
            <button type="button" onClick={skip} className="-mx-2 shrink-0 rounded-lg px-2 py-1.5 text-[16px] font-medium text-fg transition-colors hover:bg-white/5">
              Skip
            </button>
            <button
              type="button"
              onClick={() => void surprise(answers.make, { replace: true })}
              disabled={pending}
              className="-mx-2 rounded-lg px-2 py-1.5 text-right text-[14.5px] leading-snug text-accent transition-colors hover:bg-accent/[0.08] disabled:opacity-60 sm:text-[15.5px]"
            >
              Surprise me with something underrated
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

/** "Any", then the tools the published prompts of that kind name. Nothing that would lead nowhere. */
function ToolTiles({ make, selected, onPick }: { make: MakeId | undefined; selected: string | undefined; onPick: (tool: string | undefined) => void }) {
  const { data: tools, isPending, isError } = useFinderTools(make)
  return (
    <>
      <Tiles className="auto-rows-auto" busy={isPending}>
        <Tile size="row" icon={Shapes} tint="text-fg-2" label="Any" selected={false} onClick={() => onPick(undefined)} />
        {tools?.map((tool) => (
          <Tile key={tool} size="row" icon={toolIcon(tool)} tint="text-peach" label={tool} selected={selected === tool} onClick={() => onPick(tool)} />
        ))}
        {isPending && Array.from({ length: 5 }, (_, i) => <li key={i} aria-hidden className="h-[58px] animate-pulse rounded-[10px] bg-white/[0.05] sm:h-[64px]" />)}
      </Tiles>
      {(isError || tools?.length === 0) && (
        <p role="status" className="mt-4 text-[14px] leading-relaxed text-muted">
          {isError
            ? "The tools couldn't be loaded. Pick Any to go on."
            : `Nobody has shared ${make ? `${MAKE_BY_ID[make].noun} prompts` : 'a prompt'} yet. You can go on, or let us surprise you.`}
        </p>
      )}
    </>
  )
}

function Tiles({ children, busy, className }: { children: ReactNode; busy?: boolean; className?: string }) {
  return (
    <ul aria-busy={busy} className={cn('mt-5 grid auto-rows-fr grid-cols-2 gap-2.5 sm:mt-6 sm:grid-cols-3 sm:gap-4', className)}>
      {children}
    </ul>
  )
}

interface TileProps extends Look {
  label: string
  hint?: string
  selected: boolean
  /** A row: there can be many tools. Tall: three of them fill the space of six. */
  size?: 'square' | 'row' | 'tall'
  onClick: () => void
}

const TILE = {
  square: { box: 'min-h-[104px] flex-col justify-center gap-3 px-3 py-4 text-center sm:min-h-[138px] sm:gap-4', icon: 'size-9 sm:size-11', label: 'text-[14.5px] sm:text-[17px]' },
  row: { box: 'min-h-[58px] gap-3 px-3.5 py-2.5 text-left sm:min-h-[64px] sm:px-4', icon: 'size-[22px]', label: 'text-[15px]' },
  tall: { box: 'min-h-[104px] flex-col justify-center gap-3 px-3 py-4 text-center sm:min-h-[292px] sm:gap-6', icon: 'size-9 sm:size-14', label: 'text-[15px] sm:text-[19px]' },
}

function Tile({ icon: Icon, tint, label, hint, selected, size = 'square', onClick }: TileProps) {
  const look = TILE[size]
  return (
    <li className="grid">
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        className={cn(
          'flex items-center rounded-[10px] border transition-[background-color,border-color,transform] duration-150 active:scale-[0.98]',
          look.box,
          selected ? 'border-accent bg-accent/[0.1]' : 'border-line bg-raised/80 hover:border-accent/60 hover:bg-accent/[0.06]',
        )}
      >
        <Icon className={cn('shrink-0', look.icon, tint)} strokeWidth={size === 'row' ? 1.75 : 1.5} aria-hidden />
        <span className={cn('min-w-0 leading-snug text-fg', look.label)}>
          {label}
          {hint && <span className="mt-1 block text-[13px] text-muted sm:text-[14px]">{hint}</span>}
        </span>
      </button>
    </li>
  )
}
