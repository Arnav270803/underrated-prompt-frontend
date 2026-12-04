import { Check, Copy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useToast } from '@/components/ui/Toast'
import type { Skill } from '@/lib/api/types'
import { copyText } from '@/lib/clipboard'
import { cn } from '@/lib/cn'
import { recordUsed } from '@/lib/metrics'

const VARIANTS = {
  /** On a card, beside a command. */
  card: 'h-[29px] min-w-[104px] gap-[6px] rounded-full bg-pill px-[11px] text-[11.75px] text-fg hover:bg-pill-2',
  /** A box's main button. */
  primary: 'h-11 gap-2 rounded-[11px] bg-accent px-5 text-[15px] text-accent-ink hover:bg-accent-2',
  /** The same, where it's the second thing to do: words. */
  text: 'min-h-11 gap-2 rounded-md text-[14px] text-fg hover:text-accent sm:min-h-10',
  /** In the corner of a command: just the sign. */
  icon: 'size-11 rounded-[8px] text-muted hover:bg-white/[0.06] hover:text-fg sm:size-10',
  /** The same, small, at the end of a command on a card. */
  mini: 'size-7 rounded-[6px] text-muted hover:bg-white/[0.06] hover:text-fg pointer-coarse:size-8',
} as const

/** Copies something of a skill: a command that installs it, or all of it. Either way it was used. `done`: what to say then. */
export function CopySkillButton({
  skill,
  text,
  label,
  done,
  variant = 'card',
  disabled,
}: {
  skill: Pick<Skill, 'id'>
  text: string
  label: string
  done: string
  variant?: keyof typeof VARIANTS
  disabled?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const toast = useToast()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onClick = async () => {
    if (!(await copyText(text))) {
      toast({ title: "Couldn't copy", description: 'Your browser blocked the clipboard. Select the text and copy it by hand.', tone: 'error' })
      return
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1600)
    toast({ title: done })
    recordUsed(skill.id)
  }

  const Icon = copied ? Check : Copy
  const icon = variant === 'icon' || variant === 'mini'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={icon ? label : undefined}
      title={icon ? label : undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.96] disabled:pointer-events-none',
        VARIANTS[variant],
      )}
    >
      <Icon className={variant === 'card' || variant === 'mini' ? 'size-[14px]' : 'size-[17px]'} strokeWidth={2.2} aria-hidden />
      {!icon && (copied ? 'Copied' : label)}
    </button>
  )
}
