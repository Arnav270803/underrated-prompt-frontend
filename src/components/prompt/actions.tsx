import { Bookmark, Check, Copy, Heart } from 'lucide-react'
import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { railAction } from '@/components/detail/parts'
import { useToast } from '@/components/ui/Toast'
import type { Prompt } from '@/lib/api/types'
import { copyText } from '@/lib/clipboard'
import { cn } from '@/lib/cn'
import { formatCompact } from '@/lib/format'
import { useLiked, useSaved } from '@/lib/hooks/local'
import { useRecordCopy, useToggleLike } from '@/lib/hooks/mutations'

/**
 * A small round button with a sign and no word, on the corner of a card's picture: dark glass, whatever is under it. It is
 * called what it does, with the card's title (a list of cards has many of them).
 */
export const ROUND =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-ink/75 text-fg shadow-[0_1px_2px_rgb(0_0_0/0.25)] backdrop-blur-md transition-[background-color,color,transform] duration-150 hover:bg-ink/95 active:scale-[0.94] disabled:pointer-events-none pointer-coarse:size-9'

/** The round copy button on a card, or the big orange button on the prompt page. */
export function CopyPromptButton({
  prompt,
  text,
  variant = 'round',
  disabled,
}: {
  prompt: Prompt
  text?: string
  variant?: 'round' | 'primary'
  disabled?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const toast = useToast()
  const recordCopy = useRecordCopy()

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onClick = async () => {
    const value = text ?? prompt.body
    const ok = await copyText(value)
    if (!ok) {
      toast({ title: "Couldn't copy", description: 'Your browser blocked the clipboard. Select the text and copy it by hand.', tone: 'error' })
      return
    }
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1600)
    const blanksLeft = /\{\{.+?\}\}/.test(value)
    toast({
      title: 'Prompt copied',
      description: blanksLeft ? 'Replace the {{blanks}} before you send it.' : 'Paste it into your favourite AI tool.',
    })
    recordCopy.mutate(prompt)
  }

  const Icon = copied ? Check : Copy
  if (variant === 'round')
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={copied ? `Copied “${prompt.title}”` : `Copy “${prompt.title}”`}
        title={copied ? 'Copied' : 'Copy prompt'}
        className={cn(ROUND, copied && 'text-accent')}
      >
        <Icon className="size-[15px]" strokeWidth={2} aria-hidden />
      </button>
    )
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[11px] bg-accent px-5 text-[15px] font-semibold text-accent-ink transition-[background-color,transform] duration-150 hover:bg-accent-2 active:scale-[0.96] disabled:pointer-events-none"
    >
      <Icon className="size-[18px]" strokeWidth={2.2} aria-hidden />
      {copied ? 'Copied' : 'Copy prompt'}
    </button>
  )
}

/** Round, on a card's picture; or (`rail`) with a word beside it, on its page. */
export function BookmarkButton({ prompt, rail = false, disabled }: { prompt: Prompt; rail?: boolean; disabled?: boolean }) {
  const { isSaved, toggle } = useSaved()
  const toast = useToast()
  const saved = isSaved(prompt.id)

  const onClick = () => {
    const nowSaved = toggle(prompt)
    if (nowSaved) toast({ title: 'Saved', description: 'Find it under Saved. It stays in this browser.', tone: 'info' })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={saved}
      aria-label={saved ? `Remove “${prompt.title}” from saved` : `Save “${prompt.title}”`}
      title={rail ? undefined : saved ? 'Saved' : 'Save'}
      className={rail ? cn(railAction(saved ? 'on' : 'plain'), 'shrink-0 disabled:pointer-events-none') : cn(ROUND, saved && 'text-accent')}
    >
      <m.span key={String(saved)} initial={{ scale: saved ? 0.55 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 14 }} className="grid">
        <Bookmark className={cn(rail ? 'size-[17px]' : 'size-[15px]', saved && 'fill-current')} strokeWidth={2} aria-hidden />
      </m.span>
      {rail && (saved ? 'Saved' : 'Save')}
    </button>
  )
}

export function LikeButton({ prompt }: { prompt: Prompt }) {
  const { isLiked } = useLiked()
  const toggleLike = useToggleLike()
  const toast = useToast()
  const liked = isLiked(prompt.id)
  const { likes } = prompt.stats

  const onClick = () =>
    toggleLike.mutate(
      { prompt, like: !liked },
      { onError: () => toast({ title: "Couldn't save your like", description: 'Please try again in a moment.', tone: 'error' }) },
    )

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={liked}
      aria-label={`${liked ? 'Unlike' : 'Like'} (${formatCompact(likes)} ${likes === 1 ? 'like' : 'likes'})`}
      className={cn(railAction(liked ? 'bare' : 'plain'), 'tabular-nums', liked && 'text-[#fb7185]')}
    >
      <m.span key={String(liked)} initial={{ scale: liked ? 0.5 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 12 }} className="grid">
        <Heart className={cn('size-[17px]', liked && 'fill-current')} strokeWidth={2} aria-hidden />
      </m.span>
      {formatCompact(likes)}
    </button>
  )
}
