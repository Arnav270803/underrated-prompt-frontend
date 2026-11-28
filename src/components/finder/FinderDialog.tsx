import {
  AudioLines,
  ChevronLeft,
  CircleQuestionMark,
  Clapperboard,
  Clock,
  Code,
  Copy,
  Gem,
  GraduationCap,
  Heart,
  Image as ImageIcon,
  ListChecks,
  MessageCircle,
  PenLine,
  Presentation,
  TextCursorInput,
  type LucideIcon,
} from 'lucide-react'
import { m } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { CloseButton, Modal } from '@/components/ui/Dialog'
import type { Prompt } from '@/lib/api/types'
import { TOOL_GROUPS } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { answersSearch, type FinderAnswers, MAKE_OPTIONS, type MakeId, toolOptions, WANT_OPTIONS, type WantId } from '@/lib/finder'
import { type FinderOpening, useSurprise } from '@/lib/hooks/finder'
import { useSearchIndex } from '@/lib/hooks/queries'

const TITLES = ['What do you want to make?', 'Which AI will you use?', 'What matters most?']
const LAST_STEP = TITLES.length - 1

const MAKE_LOOK: Record<MakeId, { icon: LucideIcon; tint: string }> = {
  image: { icon: ImageIcon, tint: 'text-peach' },
  write: { icon: PenLine, tint: 'text-accent' },
  code: { icon: Code, tint: 'text-lilac' },
  sound: { icon: AudioLines, tint: 'text-fg-2' },
  learn: { icon: GraduationCap, tint: 'text-warning' },
  work: { icon: ListChecks, tint: 'text-sky' },
}

const WANT_LOOK: Record<WantId, { icon: LucideIcon; tint: string }> = {
  loved: { icon: Heart, tint: 'text-accent' },
  gem: { icon: Gem, tint: 'text-sky' },
  new: { icon: Clock, tint: 'text-warning' },
  quick: { icon: Copy, tint: 'text-peach' },
  blanks: { icon: TextCursorInput, tint: 'text-lilac' },
  example: { icon: Presentation, tint: 'text-fg-2' },
}

const GROUP_ICON: Record<string, LucideIcon> = { 'Chat & text': MessageCircle, Image: ImageIcon, Video: Clapperboard, Audio: AudioLines }
const toolIcon = (tool: string) => GROUP_ICON[TOOL_GROUPS.find((group) => group.tools.includes(tool))?.label ?? ''] ?? MessageCircle

/** Three questions, one at a time. Picking an answer moves on; the last one opens the results. */
export default function FinderDialog({ opening, onClose }: { opening: FinderOpening; onClose: () => void }) {
  const [answers, setAnswers] = useState<FinderAnswers>(opening.answers)
  const [step, setStep] = useState(() => Math.min(LAST_STEP, Math.max(0, opening.step)))
  const { surprise, pending, problem } = useSurprise()
  // Loads while the first question is read, so the second one can offer the AIs people here really use.
  const { data: index } = useSearchIndex()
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
    if (step < LAST_STEP) setStep(step + 1)
    // Replaces the finder's own history entry: Back from the results leads to where it was opened.
    else void navigate(`/find${answersSearch(next)}`, { replace: true })
  }
  const skip = () => answer([{ make: undefined }, { ai: undefined }, { want: undefined }][step]!)

  return (
    <Modal
      open
      onClose={close}
      label="Find a prompt"
      className="max-h-[calc(100dvh-24px)] w-[min(754px,calc(100vw-24px))] overflow-y-auto overscroll-contain rounded-[14px] border-accent/25 bg-card-2 backdrop:bg-ink/70 backdrop:backdrop-blur-[7px]"
    >
      <div className="p-5 sm:p-7">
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
            Step {step + 1} of {TITLES.length}
          </p>
          <span aria-hidden className="flex items-center gap-[7px]">
            {TITLES.map((title, i) => (
              <span key={title} className={cn('size-[7px] rounded-full transition-colors', i === step ? 'bg-accent' : 'bg-accent/40')} />
            ))}
          </span>
          <CloseButton onClick={close} className="-mr-1.5 ml-auto" />
        </div>

        <m.div key={step} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
          <h2
            ref={heading}
            tabIndex={-1}
            aria-describedby="finder-step"
            className="mt-3 text-[25px] font-semibold leading-tight tracking-[-0.02em] outline-none sm:text-[31px]"
          >
            {TITLES[step]}
          </h2>
          {step === 0 && (
            <Tiles>
              {MAKE_OPTIONS.map(({ id, label }) => (
                <Tile key={id} {...MAKE_LOOK[id]} label={label} selected={answers.make === id} onClick={() => answer({ make: id })} />
              ))}
            </Tiles>
          )}
          {step === 1 && <AiTiles prompts={index?.items ?? []} make={answers.make} selected={answers.ai} onPick={(ai) => answer({ ai })} />}
          {step === 2 && (
            <Tiles>
              {WANT_OPTIONS.map(({ id, label }) => (
                <Tile key={id} {...WANT_LOOK[id]} label={label} selected={answers.want === id} onClick={() => answer({ want: id })} />
              ))}
            </Tiles>
          )}
        </m.div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 sm:mt-7">
          <button type="button" onClick={skip} className="-mx-2 rounded-lg px-2 py-1.5 text-[16px] font-medium text-fg transition-colors hover:bg-white/5">
            Skip
          </button>
          <button
            type="button"
            onClick={() => void surprise(answers.make, { replace: true })}
            disabled={pending}
            className="-mx-2 rounded-lg px-2 py-1.5 text-left text-[15.5px] text-accent transition-colors hover:bg-accent/[0.08] disabled:opacity-60"
          >
            Surprise me with something underrated
          </button>
        </div>
        {problem && (
          <p role="alert" className="mt-3 rounded-lg bg-danger/10 px-3 py-2 text-[13.5px] text-danger-2">
            {problem}
          </p>
        )}
      </div>
    </Modal>
  )
}

/** The AIs to pick from. Chosen once per visit to the question, so tiles never move under the pointer. */
function AiTiles({
  prompts,
  make,
  selected,
  onPick,
}: {
  prompts: Prompt[]
  make: MakeId | undefined
  selected: string | undefined
  onPick: (ai: string | undefined) => void
}) {
  const [tools] = useState(() => toolOptions(prompts, make))
  return (
    <Tiles>
      {tools.map((tool) => (
        <Tile key={tool} icon={toolIcon(tool)} tint="text-peach" label={tool} selected={selected === tool} onClick={() => onPick(tool)} />
      ))}
      <Tile icon={CircleQuestionMark} tint="text-muted" label="Not sure yet" selected={false} onClick={() => onPick(undefined)} />
    </Tiles>
  )
}

function Tiles({ children }: { children: ReactNode }) {
  return <ul className="mt-5 grid auto-rows-fr grid-cols-2 gap-2.5 sm:mt-6 sm:grid-cols-3 sm:gap-4">{children}</ul>
}

function Tile({ icon: Icon, tint, label, selected, onClick }: { icon: LucideIcon; tint: string; label: string; selected: boolean; onClick: () => void }) {
  return (
    <li className="grid">
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        className={cn(
          'flex min-h-[104px] flex-col items-center justify-center gap-3 rounded-[10px] border px-3 py-4 text-center transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] sm:min-h-[138px] sm:gap-4',
          selected ? 'border-accent bg-accent/[0.1]' : 'border-line bg-raised/80 hover:border-accent/60 hover:bg-accent/[0.06]',
        )}
      >
        <Icon className={cn('size-9 sm:size-11', tint)} strokeWidth={1.5} aria-hidden />
        <span className="text-[14.5px] leading-snug text-fg sm:text-[17px]">{label}</span>
      </button>
    </li>
  )
}
