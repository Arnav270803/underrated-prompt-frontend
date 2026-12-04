import { useInView } from 'motion/react'
import { Award, CloudOff, Compass, SearchX, Sparkles } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FilterBar } from '@/components/feed/FilterBar'
import { Hero } from '@/components/feed/Hero'
import { PromptCard, PromptGrid } from '@/components/prompt/PromptCard'
import { PromptGridSkeleton } from '@/components/prompt/PromptGridSkeleton'
import { Button, buttonClass } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/misc'
import { Loading } from '@/components/ui/skeleton'
import type { FeedScope, Prompt, SortKey, TypeFilter } from '@/lib/api/types'
import { DEFAULT_SORT, PROMPT_TYPES, SORTS, TYPE_BY_ID } from '@/lib/catalog'
import {
  describeAnswers,
  differences,
  feedOf,
  FINDER_PARAMS,
  type FinderAnswers,
  fits,
  hasAnswers,
  MAKE_BY_ID,
  makeOfType,
  parseAnswers,
  sift,
  withAnswers,
} from '@/lib/finder'
import { useFinder } from '@/lib/hooks/finder'
import { useFeed, useSkills } from '@/lib/hooks/queries'
import { useSearch } from '@/lib/hooks/search'
import { searchSkills } from '@/lib/skills'

/** Only a search shows any: not part of the first page's code. */
const FoundSkills = lazy(() => import('@/components/skill/FoundSkills'))

const parseType = (value: string | null): TypeFilter =>
  PROMPT_TYPES.some((t) => t.id === value) ? (value as TypeFilter) : 'all'
/** All (and each type) defaults to Popular: every published prompt, most seen, used and liked first. */
const parseSort = (value: string | null): SortKey => (SORTS.some((s) => s.id === value) ? (value as SortKey) : DEFAULT_SORT)

export default function PromptsPage() {
  const [params, setParams] = useSearchParams()
  const { open } = useFinder()
  const type = parseType(params.get('type'))
  const sort = parseSort(params.get('sort'))
  // Only what the admin picked. Goes together with everything else: a type, a sort, the finder, a search.
  const choice = params.get('choice') === '1'
  const query = (params.get('q') ?? '').trim()
  // `params` only changes when the address does, so neither do the answers.
  const answers = useMemo(() => parseAnswers(params), [params])
  const finding = hasAnswers(answers)

  const update = (change: (next: URLSearchParams) => void) => {
    const next = new URLSearchParams(params)
    change(next)
    setParams(next, { replace: true })
  }
  const set = (next: URLSearchParams, key: string, value: string | null) => (value ? next.set(key, value) : next.delete(key))
  const openFinder = () => open(finding ? answers : { make: makeOfType(type) })
  const clearFinder = () => setParams(withAnswers(params, {}), { replace: true })
  /** From "nothing like that among the admin's picks" to everything. */
  const clearChoice = () =>
    update((next) => {
      for (const name of [...FINDER_PARAMS, 'type', 'choice']) next.delete(name)
    })

  const found = describeAnswers(answers)
  const title = query
    ? `“${query}” · Underrated Prompts`
    : finding
      ? `Finder: ${found} · Underrated Prompts`
      : type !== 'all'
        ? `${TYPE_BY_ID[type].long} prompts · Underrated Prompts`
        : choice
          ? 'Admin choice · Underrated Prompts'
          : 'Underrated Prompts'

  // Nothing filters the grid: the name at the top is the page's heading.
  const plain = !query && !finding && !choice && type === 'all'

  return (
    <>
      <title>{title}</title>
      {/* Not over search results: they come first. */}
      {!query && <Hero heading={plain} />}
      {!plain && (
        <h1 className="sr-only">
          {query
            ? `Search results for ${query}`
            : finding
              ? `Prompts the finder picked: ${found}`
              : choice
                ? 'Prompts the admin picked'
                : `${TYPE_BY_ID[type as Exclude<TypeFilter, 'all'>].long} prompts`}
        </h1>
      )}
      <FilterBar
        type={answers.make ? null : type}
        choice={choice}
        sort={sort}
        searching={Boolean(query)}
        answers={answers}
        // A type chip answers the finder's first question another way.
        onType={(t) =>
          update((next) => {
            next.delete('make')
            set(next, 'type', t === 'all' ? null : t)
          })
        }
        onChoice={() => update((next) => set(next, 'choice', choice ? null : '1'))}
        onSort={(s) => update((next) => set(next, 'sort', s === DEFAULT_SORT ? null : s))}
        onFinder={openFinder}
        onClearFinder={clearFinder}
      />
      {query ? (
        <SearchResults query={query} type={type} choice={choice} answers={answers} onFinder={openFinder} onClearFinder={clearFinder} />
      ) : finding || (choice && type !== 'all') ? (
        <FoundFeed
          key={`${sort}-${type}-${choice}-${found}`}
          sort={sort}
          type={type}
          choice={choice}
          answers={answers}
          onFinder={openFinder}
          onClear={choice ? clearChoice : clearFinder}
        />
      ) : (
        <Feed sort={sort} type={choice ? 'choice' : type} />
      )}
    </>
  )
}

/* ---------------------------------------------------------------- the feed */

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      icon={CloudOff}
      title="Couldn't load prompts"
      action={
        <button type="button" className={buttonClass('secondary')} onClick={onRetry}>
          Try again
        </button>
      }
    >
      Check your connection and try again.
    </EmptyState>
  )
}

function GridLoading({ count, label = 'Loading prompts' }: { count: number; label?: string }) {
  return (
    <Loading label={label}>
      <PromptGridSkeleton count={count} />
    </Loading>
  )
}

function NoPrompts({ type }: { type: FeedScope }) {
  if (type === 'choice') return <NoChoice />
  return (
    <EmptyState
      icon={Sparkles}
      title={`No ${type === 'all' ? '' : TYPE_BY_ID[type].label.toLowerCase() + ' '}prompts yet`}
      action={
        <Link to="/share" className={buttonClass('primary')}>
          Share the first one
        </Link>
      }
    >
      Got a good one? It could be the first thing people see here.
    </EmptyState>
  )
}

function NoChoice() {
  return (
    <EmptyState
      icon={Award}
      title="No Admin choice yet"
      action={
        <Link to="/" className={buttonClass('secondary')}>
          Browse all prompts
        </Link>
      }
    >
      The prompts the admin picks will show up here.
    </EmptyState>
  )
}

function Feed({ sort, type }: { sort: SortKey; type: FeedScope }) {
  const { data, isPending, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useFeed(sort, type)
  const sentinel = useRef<HTMLDivElement>(null)
  const nearEnd = useInView(sentinel, { margin: '0px 0px 600px 0px' })

  useEffect(() => {
    if (nearEnd && hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [nearEnd, hasNextPage, isFetchingNextPage, fetchNextPage])

  if (isPending) return <GridLoading count={15} />
  if (isError) return <LoadError onRetry={() => void refetch()} />

  const prompts = data.pages.flatMap((page) => page.items)
  if (prompts.length === 0) return <NoPrompts type={type} />

  return (
    <>
      {type === 'choice' && (
        <p role="status" className="px-1 pb-3 text-[13px] text-muted">
          <Count n={data.pages[0]?.total ?? prompts.length} /> picked by the admin, with credit to whoever made them
        </p>
      )}
      <PromptGrid key={`${sort}-${type}`} prompts={prompts} />
      <div ref={sentinel} className="min-h-16 pt-[15px] text-center text-[13px] text-muted">
        {isFetchingNextPage && <GridLoading count={5} label="Loading more" />}
        {!hasNextPage && prompts.length > 20 && <p className="pt-2.5">You&apos;ve reached the end. Try another sort or type.</p>}
      </div>
    </>
  )
}

const Count = ({ n }: { n: number }) => (
  <span className="font-semibold text-fg">
    {n} {n === 1 ? 'prompt' : 'prompts'}
  </span>
)

/* ---------------------------------------------------------------- the feed, through the finder */

/** Feed pages looked through before asking: a rare combination shouldn't read a whole big feed by itself. */
const SCAN_PAGES = 10
/** With fewer matches than this, the closest other prompts follow (at most this many of them). */
const FEW = 4
const CLOSE = 8

/**
 * The same feed, in the same order, with only what fits the answers (and, of the admin's picks, the chosen type). Reads
 * on until the screen is full.
 */
function FoundFeed({
  sort,
  type,
  choice,
  answers,
  onFinder,
  onClear,
}: {
  sort: SortKey
  type: TypeFilter
  choice: boolean
  answers: FinderAnswers
  onFinder: () => void
  onClear: () => void
}) {
  const { data, isPending, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useFeed(sort, feedOf(answers, type, choice))
  const [limit, setLimit] = useState(SCAN_PAGES)
  const sentinel = useRef<HTMLDivElement>(null)
  const nearEnd = useInView(sentinel, { margin: '0px 0px 600px 0px' })
  const pages = data?.pages.length ?? 0
  const reading = hasNextPage && pages < limit

  useEffect(() => {
    if (nearEnd && reading && !isFetchingNextPage) void fetchNextPage()
  }, [nearEnd, reading, isFetchingNextPage, fetchNextPage])

  const { fitting, close } = useMemo(() => sift(data?.pages.flatMap((page) => page.items) ?? [], answers, type), [data, answers, type])
  const described = [
    choice && 'Admin choice',
    !answers.make && type !== 'all' && TYPE_BY_ID[type].label.toLowerCase(),
    describeAnswers(answers),
  ].filter(Boolean)

  if (isPending) return <GridLoading count={10} />
  if (isError) return <LoadError onRetry={() => void refetch()} />
  if (!hasNextPage && fitting.length === 0 && close.length === 0)
    return <NothingOfThatKind answers={answers} type={type} choice={choice} onClear={onClear} />

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-2.5 px-1 pb-3 text-[13px] text-muted">
        <p role="status">
          <Count n={fitting.length} />
          {hasNextPage ? ' so far' : ''}: {described.join(', ')}
        </p>
        {hasAnswers(answers) && (
          <button type="button" onClick={onFinder} className="font-semibold text-fg-2 underline-offset-2 transition-colors hover:text-fg hover:underline">
            Change
          </button>
        )}
      </div>

      {fitting.length > 0 ? <PromptGrid prompts={fitting} /> : reading && <GridLoading count={5} />}

      <div ref={sentinel} className="flex min-h-16 items-center justify-center text-[13px] text-muted">
        {isFetchingNextPage ? (
          <span role="status">Looking for more…</span>
        ) : (
          hasNextPage &&
          !reading && (
            <Button variant="secondary" onClick={() => setLimit(pages + SCAN_PAGES)}>
              Keep looking
            </Button>
          )
        )}
      </div>

      {!hasNextPage && fitting.length < FEW && close.length > 0 && (
        <section aria-labelledby="finder-close">
          <h2 id="finder-close" className="px-1 pb-3 text-[16px] font-semibold tracking-[-0.01em]">
            {fitting.length ? 'Also close' : 'Nothing fits all of that yet. These come closest:'}
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-x-[11px] gap-y-[18px]">
            {close.slice(0, CLOSE).map((prompt, i) => (
              <li key={prompt.id}>
                <PromptCard prompt={prompt} index={i} />
                <p className="mt-2 px-1 text-[12.5px] leading-snug text-muted">{differences(prompt, answers).join(' · ')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

/** The whole list has been read, and there's nothing of that kind in it. */
function NothingOfThatKind({ answers, type, choice, onClear }: { answers: FinderAnswers; type: TypeFilter; choice: boolean; onClear: () => void }) {
  const kind = answers.make ? `${MAKE_BY_ID[answers.make].noun} ` : type === 'all' ? '' : `${TYPE_BY_ID[type].label.toLowerCase()} `
  if (choice)
    return (
      <EmptyState
        icon={Award}
        title={`No ${kind}prompts among the admin's picks`}
        action={
          <Button variant="secondary" onClick={onClear}>
            Show everything else
          </Button>
        }
      >
        There may be some among all the prompts.
      </EmptyState>
    )
  return (
    <EmptyState
      icon={Compass}
      title={`No ${kind}prompts yet`}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="secondary" onClick={onClear}>
            Show everything else
          </Button>
          <Link to="/share" className={buttonClass('outline')}>
            Share the first one
          </Link>
        </div>
      }
    >
      Nobody has shared one so far. Got a good one?
    </EmptyState>
  )
}

/* ---------------------------------------------------------------- search */

function SearchResults({
  query,
  type,
  choice,
  answers,
  onFinder,
  onClearFinder,
}: {
  query: string
  type: TypeFilter
  choice: boolean
  answers: FinderAnswers
  onFinder: () => void
  onClearFinder: () => void
}) {
  const { results, isPending, isError } = useSearch(query, type)
  const finding = hasAnswers(answers)
  // The finder and the admin's picks filter a search the way they filter the feed.
  const shown: Prompt[] = useMemo(
    () => results.filter((prompt) => (!choice || prompt.adminChoice) && (!hasAnswers(answers) || fits(prompt, answers))),
    [results, choice, answers],
  )
  // (The finder is about prompts.)
  const skills = useSkills(!finding)
  const foundSkills = useMemo(() => (finding ? [] : searchSkills(skills.data ?? [], query, { type, choice })), [finding, skills.data, query, type, choice])

  if (isPending) return <GridLoading count={10} />
  if (isError) return <EmptyState icon={CloudOff} title="Search isn't available right now">Please try again in a moment.</EmptyState>
  if (shown.length === 0 && foundSkills.length > 0)
    return (
      <>
        <p className="px-1 pb-5 text-[13px] text-muted">No prompts for “{query}”, but:</p>
        <Suspense fallback={null}>
          <FoundSkills skills={foundSkills} />
        </Suspense>
      </>
    )
  if (shown.length === 0)
    return (
      <EmptyState
        icon={SearchX}
        title={`Nothing matches “${query}”${finding ? ' here' : ''}`}
        action={
          finding ? (
            <Button variant="secondary" onClick={onClearFinder}>
              Search without the finder
            </Button>
          ) : (
            <Button variant="outline" onClick={onFinder}>
              Not sure what you need?
            </Button>
          )
        }
      >
        {finding ? (
          `The finder only shows ${describeAnswers(answers)}.`
        ) : (
          <>
            Try fewer words, a tool name like <span className="text-fg-2">Midjourney</span>, or a creator&apos;s handle.
            {type !== 'all' && ' You can also clear the type filter.'}
            {choice && ' Only the admin’s picks were searched.'}
          </>
        )}
      </EmptyState>
    )

  return (
    <>
      <p className="px-1 pb-3 text-[13px] text-muted">
        {shown.length} {shown.length === 1 ? 'prompt' : 'prompts'} for “{query}”{finding && `: ${describeAnswers(answers)}`}
      </p>
      <PromptGrid key={`search-${query}-${type}`} prompts={shown} />
      {foundSkills.length > 0 && (
        <Suspense fallback={null}>
          <FoundSkills skills={foundSkills} className="mt-10" />
        </Suspense>
      )}
    </>
  )
}
