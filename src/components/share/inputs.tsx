import { X } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import type { PromptType } from '@/lib/api/types'
import { LIMITS, PROMPT_TYPES, TOOL_GROUPS } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { normalizeTag } from '@/lib/validation'

const chip = (active: boolean) =>
  cn(
    'inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[13.5px] font-medium transition-colors',
    active ? 'border-accent/60 bg-accent/10 text-fg' : 'border-line-2 text-fg-2 hover:border-line-3 hover:text-fg',
  )

export function TypePicker({ label, value, onChange, invalid }: { label: string; value: PromptType | ''; onChange: (type: PromptType) => void; invalid?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} aria-invalid={invalid} className="flex flex-wrap gap-2">
      {PROMPT_TYPES.map(({ id, long, icon: Icon }) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)} className={chip(value === id)}>
          <Icon className={cn('size-4', value === id ? 'text-accent' : 'text-muted')} aria-hidden />
          {long}
        </button>
      ))}
    </div>
  )
}

export function ToolPicker({ value, onChange }: { value: string[]; onChange: (tools: string[]) => void }) {
  const toggle = (tool: string) =>
    onChange(value.includes(tool) ? value.filter((t) => t !== tool) : value.length >= LIMITS.tools ? value : [...value, tool])
  return (
    <div className="space-y-3">
      {TOOL_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-faint">{group.label}</p>
          <div className="flex flex-wrap gap-2">
            {group.tools.map((tool) => (
              <button key={tool} type="button" aria-pressed={value.includes(tool)} onClick={() => toggle(tool)} className={chip(value.includes(tool))}>
                {tool}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function TagInput({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('')
  const full = value.length >= LIMITS.tags

  const add = (raw: string) => {
    const tags = raw.split(',').map(normalizeTag).filter((t) => t.length >= 2)
    const next = [...value]
    for (const tag of tags) if (!next.includes(tag) && next.length < LIMITS.tags) next.push(tag)
    onChange(next)
    setText('')
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      if (text.trim()) add(text)
    } else if (event.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-[10px] border border-line-2 bg-field-2 px-2 py-1.5 focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/15">
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-white/[0.07] py-1 pl-2.5 pr-1 text-[13px] text-fg">
          #{tag}
          <button type="button" onClick={() => onChange(value.filter((t) => t !== tag))} className="grid size-5 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-fg" aria-label={`Remove ${tag}`}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => text.trim() && add(text)}
        disabled={full}
        placeholder={full ? 'That’s 5 tags' : value.length ? 'Add another' : 'portrait, seo, python…'}
        aria-label="Add a tag"
        className="h-8 min-w-[120px] flex-1 bg-transparent px-1.5 text-[14px] text-fg outline-none placeholder:text-faint disabled:cursor-not-allowed"
      />
    </div>
  )
}
