import { Check, CloudOff, Compass, Gem, Plus, Sparkles, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PromptCard, PromptGridSkeleton } from '@/components/prompt/PromptCard'
import { Button, buttonClass } from '@/components/ui/Button'
import { EmptyState, Page, PageHeader } from '@/components/ui/misc'
import type { Prompt } from '@/lib/api/types'
import { answersSearch, type FinderAnswers, findPrompts, MAKE_BY_ID, matchReasons, parseAnswers, WANT_BY_ID } from '@/lib/finder'
import { useFinder, useSurprise } from '@/lib/hooks/finder'
import { useSearchIndex } from '@/lib/hooks/queries'

/** Results come a dozen at a time. */
const PAGE = 12

/** The finder's results. The answers are in the address, so it can be bookmarked and shared. */
export default function FindPage() {
  const [params, setParams] = useSearchParams()
  const { data, isPending, isError, refetch } = useSearchIndex()
  const { open } = useFinder()
  const { surprise, pending, problem } = useSurprise()
  const search = answersSearch(parseAnswers(params))
  // The answers as one stable value: they only change when the address does.
  const answers = useMemo(() => parseAnswers(new URLSearchParams(search)), [search])
  const results = useMemo(() => (data ? findPrompts(data.items, answers) : null), [data, answers])
  const answered = search !== ''

  const without = (key: keyof FinderAnswers) => setParams(answersSearch({ ...answers, [key]: undefined }), { replace: true })

  return (
    <Page className="px-1">
      <title>Find a prompt · Underrated Prompts</title>
      <PageHeader
        className="px-0"
        icon={Compass}
        title={answered ? 'Picked for you' : 'Find a prompt'}
        // Always a line here, so nothing moves down when the results arrive.
        description={
          <span role="status">
            {problem ?? (results ? describe(results, answers) : isError ? 'Something went wrong.' : 'Looking through the prompts…')}
          </span>
        }
        actions={
          <>
            <Button variant="ghost" onClick={() => void surprise(answers.make)} disabled={pending}>
              <Gem className="size-4" aria-hidden /> Surprise me
            </Button>
            <Button variant={answered ? 'outline' : 'primary'} onClick={() => open(answers)}>
              {answered ? 'Change answers' : 'Answer 3 questions'}
            </Button>
          </>
        }
      />

      {answered && (
        <ul aria-label="Your answers" className="flex flex-wrap gap-2 pb-5">
          <Answer label={answers.make && MAKE_BY_ID[answers.make].label} missing="What to make" onAdd={() => open(answers, 0)} onRemove={() => without('make')} />
          <Answer label={answers.ai} missing="Which AI" onAdd={() => open(answers, 1)} onRemove={() => without('ai')} />
          <Answer label={answers.want && WANT_BY_ID[answers.want].label} missing="What matters most" onAdd={() => open(answers, 2)} onRemove={() => without('want')} />
        </ul>
      )}

      {isPending ? (
        <PromptGridSkeleton count={10} />
      ) : isError || !results ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load the prompts"
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </EmptyState>
      ) : results.exact.length + results.close.length + results.others.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No prompts yet"
          action={
            <Link to="/share" className={buttonClass('primary')}>
              Share the first one
            </Link>
          }
        >
          Got a good one? It could be the first thing people find here.
        </EmptyState>
      ) : (
        <div key={search} className="space-y-10">
          <Results label="Prompts that fit" prompts={results.exact} answers={answers} />
          <Results title={results.exact.length ? 'Also close' : undefined} label="Close to what you asked for" prompts={results.close} answers={answers} />
          <Results label="Popular prompts" prompts={results.others} answers={answers} />
        </div>
      )}
    </Page>
  )
}

function describe({ exact, close, others }: ReturnType<typeof findPrompts>, answers: FinderAnswers): string {
  const noun = answers.make ? `${MAKE_BY_ID[answers.make].noun} ` : ''
  if (!answers.make && !answers.ai && !answers.want) return 'Three quick questions, then the prompts that fit. Until then, the most popular ones.'
  if (exact.length === 1) return `1 ${noun}prompt fits your answers.`
  if (exact.length) return `${exact.length} ${noun}prompts fit your answers, best first.`
  if (close.length) return 'Nothing fits every answer yet. These come closest.'
  if (others.length) return `No ${noun}prompts yet, so here is what else people like. Know a good one? Share it.`
  return 'Nothing here yet.'
}

/** An answer, removable; or the question it would answer, if it was skipped. */
function Answer({ label, missing, onAdd, onRemove }: { label: string | undefined; missing: string; onAdd: () => void; onRemove: () => void }) {
  return (
    <li>
      {label ? (
        <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-accent/45 bg-accent/[0.08] pl-3 pr-1.5 text-[13px] font-medium text-fg">
          {label}
          <button type="button" onClick={onRemove} className="grid size-6 place-items-center rounded-full text-muted transition-colors hover:bg-white/10 hover:text-fg" aria-label={`Remove “${label}”`}>
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-line-3 px-3 text-[13px] font-medium text-muted transition-colors hover:border-accent/60 hover:text-fg"
        >
          <Plus className="size-3.5" aria-hidden />
          {missing}
        </button>
      )}
    </li>
  )
}

function Results({ title, label, prompts, answers }: { title?: string; label: string; prompts: Prompt[]; answers: FinderAnswers }) {
  const [shown, setShown] = useState(PAGE)
  if (!prompts.length) return null
  return (
    <section aria-label={title ?? label}>
      {title && <h2 className="mb-4 text-[18px] font-semibold tracking-[-0.01em]">{title}</h2>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-x-[11px] gap-y-[18px]">
        {prompts.slice(0, shown).map((prompt, i) => (
          <li key={prompt.id}>
            <PromptCard prompt={prompt} index={i % PAGE} />
            <Reasons reasons={matchReasons(prompt, answers)} />
          </li>
        ))}
      </ul>
      {prompts.length > shown && (
        <div className="mt-6 text-center">
          <Button variant="secondary" onClick={() => setShown(shown + PAGE)}>
            Show more
          </Button>
        </div>
      )}
    </section>
  )
}

function Reasons({ reasons }: { reasons: string[] }) {
  if (!reasons.length) return null
  return (
    <p className="mt-2 flex items-start gap-1.5 px-1 text-[12.5px] leading-snug text-muted">
      <Check className="mt-[2px] size-3.5 shrink-0 text-accent" strokeWidth={2.4} aria-hidden />
      {reasons.join(' · ')}
    </p>
  )
}
