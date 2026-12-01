import { ArrowRight, ArrowUpRight, Copy, Lightbulb, Play, SearchX, SlidersHorizontal } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AdminChoiceButton, AdminStrip, EditCreditButton } from '@/components/admin/curation'
import { ImagesButton } from '@/components/admin/images'
import { RemovePromptButton } from '@/components/admin/moderation'
import { AdminChoiceBadge } from '@/components/choice/AdminChoice'
import { CreditBox } from '@/components/credit/CreditBox'
import { DeleteItemButton } from '@/components/item/DeleteItem'
import { CreatorCard } from '@/components/profile/CreatorCard'
import { BookmarkButton, LikeButton } from '@/components/prompt/actions'
import { HighlightedPrompt, ToolChip, TypeBadge } from '@/components/prompt/bits'
import { ReportButton, ShareLinkButton } from '@/components/prompt/page-actions'
import { PagePictures } from '@/components/prompt/PagePictures'
import { PromptBox } from '@/components/prompt/PromptBox'
import { PromptGrid } from '@/components/prompt/PromptCard'
import { ChecklistView, CodeView, TextView } from '@/components/prompt/previews'
import { PageStats, StatsToggle } from '@/components/prompt/stats'
import { BackLink } from '@/components/ui/BackLink'
import { buttonClass } from '@/components/ui/Button'
import { EmptyState, Page, Skeleton } from '@/components/ui/misc'
import type { CreatorPage, Prompt } from '@/lib/api/types'
import { DEFAULT_SORT } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { formatDate, formatNumber, hostname, timeAgo } from '@/lib/format'
import { notePrompt } from '@/lib/hooks/local'
import { useCreator, useFeed, useIsAdmin, useIsOwn, usePrompt, useRelated } from '@/lib/hooks/queries'
import { recordUsed } from '@/lib/metrics'
import { moreLists, others, pagePictures, totalsNow } from '@/lib/prompt-page'
import { idFromSlugParam, parseSampleOutput, promptPath } from '@/lib/prompt-utils'

/** One column, in the middle of whatever room there is. */
const COLUMN = 'mx-auto max-w-[840px] px-1 sm:px-3'

export default function PromptPage() {
  const { slug = '' } = useParams()
  const id = idFromSlugParam(slug)
  const { data: prompt, isPending, isError } = usePrompt(id)
  const navigate = useNavigate()

  useEffect(() => {
    if (!prompt) return
    recordUsed(prompt.id)
    notePrompt(prompt, 'opened')
    // Old links keep working if the title changed; show the current URL.
    const canonical = promptPath(prompt)
    if (`/p/${slug}` !== canonical) navigate(canonical, { replace: true })
  }, [prompt, slug, navigate])

  if (isPending) return <PromptPageSkeleton />
  if (isError || !prompt)
    return (
      <EmptyState
        icon={SearchX}
        title="This prompt isn't here"
        action={
          <Link to="/" className={buttonClass('secondary')}>
            Browse prompts
          </Link>
        }
      >
        It may have been removed, or the link is mistyped.
      </EmptyState>
    )

  // (From one prompt to another, nothing that was filled in, opened or selected comes along.)
  return <PromptDetail key={prompt.id} prompt={prompt} />
}

/** Who and what first, then the numbers and what to do with it, the prompt (once), what goes with it, and more. */
function PromptDetail({ prompt }: { prompt: Prompt }) {
  const { isAdmin } = useIsAdmin()
  const mine = useIsOwn(prompt.author)
  const navigate = useNavigate()
  const { credit } = prompt
  // Who it's about is whoever made it. If somebody else posted it, their pass and their other prompts aren't.
  const own = !credit
  const creator = useCreator(prompt.author.handle, own)
  const page = own && creator.data ? { ...creator.data, totals: totalsNow(creator.data, prompt) } : undefined
  const pageLoading = own && creator.isPending
  const pictures = pagePictures(prompt)
  const item = { kind: 'prompt', id: prompt.id, title: prompt.title } as const

  return (
    <Page className={cn(COLUMN, 'pb-8')}>
      <title>{`${prompt.title} · Underrated Prompts`}</title>
      <meta name="description" content={prompt.whatItDoes} />

      <BackLink to="/">Back to prompts</BackLink>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/?type=${prompt.type}`} title="More of this kind" className="rounded-full transition-opacity hover:opacity-80">
            <TypeBadge type={prompt.type} />
          </Link>
          {prompt.adminChoice && (
            <Link to="/?choice=1" title="Everything the admin picked" className="rounded-full transition-opacity hover:opacity-80">
              <AdminChoiceBadge variant="page" />
            </Link>
          )}
          {prompt.tools.map((tool) => (
            <Link key={tool} to={`/?q=${encodeURIComponent(tool)}`} title={`Prompts for ${tool}`} className="rounded-full transition-opacity hover:opacity-80">
              <ToolChip tool={tool} />
            </Link>
          ))}
          <p className="text-[13px] text-muted sm:ml-auto">
            Published{' '}
            <time dateTime={prompt.publishedAt} title={formatDate(prompt.publishedAt)}>
              {timeAgo(prompt.publishedAt)}
            </time>
          </p>
        </div>
        <h1 className={cn('mt-4 break-words font-semibold leading-[1.1] tracking-[-0.025em] text-balance', prompt.title.length > 44 ? 'text-[28px] sm:text-[36px]' : 'text-[32px] sm:text-[44px]')}>
          {prompt.title}
        </h1>
        <p className="mt-3 break-words text-[16.5px] leading-relaxed text-fg-2 sm:text-[18px]">{prompt.whatItDoes}</p>
      </header>

      {credit ? (
        <CreditBox credit={credit} author={prompt.author} className="mt-6" />
      ) : (
        <CreatorCard author={prompt.author} page={page} loading={pageLoading} className="mt-6" />
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-y border-line py-4">
        <PageStats stats={prompt.stats} more={[{ label: 'Copies', value: prompt.stats.copies, icon: Copy }]} />
        <div className="flex items-center gap-2 max-sm:w-full max-sm:flex-wrap sm:-mr-3">
          <LikeButton prompt={prompt} />
          <BookmarkButton prompt={prompt} withLabel />
          <ShareLinkButton path={promptPath(prompt)} title={prompt.title} text={prompt.whatItDoes} />
          {mine ? <DeleteItemButton item={item} onDeleted={() => navigate('/profile', { replace: true })} /> : <ReportButton prompt={prompt} />}
        </div>
      </div>
      {isAdmin && (
        <AdminStrip>
          <AdminChoiceButton item={item} on={prompt.adminChoice === true} />
          <EditCreditButton item={item} credit={credit} />
          <ImagesButton item={item} count={prompt.images.length} />
          <RemovePromptButton promptId={prompt.id} title={prompt.title} onRemoved={() => navigate('/')} />
          {!mine && <DeleteItemButton item={item} look="admin" onDeleted={() => navigate('/', { replace: true })} />}
        </AdminStrip>
      )}

      {pictures && <PagePictures pictures={pictures} title={prompt.title} className="mt-5" />}
      <PromptBox prompt={prompt} className="mt-5" />
      <Extras prompt={prompt} />
      <More prompt={prompt} creator={page} creatorLoading={pageLoading} />
    </Page>
  )
}

/* ---------------------------------------------------------------- what goes with the prompt */

const PANEL = 'rounded-[20px] border border-line bg-card p-5 sm:p-6'

function Extras({ prompt: { sampleOutput, tips, settings, videoUrl, tags } }: { prompt: Prompt }) {
  return (
    <>
      {sampleOutput?.trim() && <SampleOutput sample={sampleOutput} />}

      {(tips || settings || videoUrl) && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {tips && (
            <Extra icon={Lightbulb} title="Tips" wide>
              <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-fg-2">
                <HighlightedPrompt body={tips} />
              </p>
            </Extra>
          )}
          {settings && (
            <Extra icon={SlidersHorizontal} title="Settings used" wide={!videoUrl}>
              <code className="block break-words rounded-lg border border-line-2 bg-inset px-3 py-2 font-mono text-[13px] leading-relaxed text-fg-2">{settings}</code>
            </Extra>
          )}
          {videoUrl && (
            <a
              href={videoUrl}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className={cn(PANEL, 'group flex items-center gap-4 transition-colors hover:border-line-3', !settings && 'sm:col-span-2')}
            >
              <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-colors group-hover:bg-accent-2">
                <Play className="size-5 translate-x-px fill-current" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">Watch the result</span>
                <span className="mt-0.5 block truncate text-[13.5px] text-muted">{hostname(videoUrl)}</span>
              </span>
              <ArrowUpRight className="size-5 shrink-0 text-muted transition-colors group-hover:text-fg" aria-hidden />
            </a>
          )}
        </div>
      )}

      {tags.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <Link
              key={tag}
              to={`/?q=${encodeURIComponent(tag)}`}
              className="rounded-full bg-white/[0.05] px-3 py-1 text-[13px] text-fg-2 transition-colors hover:bg-white/[0.09] hover:text-fg"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}
    </>
  )
}

function Extra({ icon: Icon, title, wide, children }: { icon: typeof Lightbulb; title: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={cn(PANEL, 'min-w-0', wide && 'sm:col-span-2')}>
      <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold">
        <Icon className="size-[18px] text-accent" aria-hidden />
        {title}
      </h2>
      {children}
    </section>
  )
}

function SampleOutput({ sample }: { sample: string }) {
  const view = parseSampleOutput(sample)
  return (
    <section aria-labelledby="sample-output" className="mt-4 overflow-hidden rounded-[20px] border border-line bg-card-2">
      <h2 id="sample-output" className="border-b border-line bg-card px-5 py-4 text-[17px] font-semibold tracking-[-0.01em] sm:px-6">
        Sample output
      </h2>
      {view.kind === 'code' ? (
        <CodeView code={view.code} lang={view.lang} filename={view.filename} size="page" />
      ) : view.kind === 'checklist' ? (
        <ChecklistView heading={view.heading} items={view.items} size="page" />
      ) : (
        <TextView heading={view.heading} text={view.text} size="page" />
      )}
    </section>
  )
}

/* ---------------------------------------------------------------- more */

function More({ prompt, creator, creatorLoading }: { prompt: Prompt; creator: CreatorPage | undefined; creatorLoading: boolean }) {
  const related = useRelated(prompt.id)
  // Both at once: what is in the first list isn't in the second.
  const ready = !creatorLoading && !related.isPending
  const { fromCreator, alike } = moreLists(prompt, creator?.prompts, related.data)
  // The first of its kind, by someone with nothing else: what people like, rather than a dead end.
  const alone = ready && fromCreator.length === 0 && alike.length === 0
  const feed = useFeed(DEFAULT_SORT, 'all', alone)
  if (!ready) return null
  const popular = alone ? others(prompt, feed.data?.pages[0]?.items) : []
  return (
    <>
      {fromCreator.length > 0 && creator && (
        <Shelf title={`More from ${creator.profile.displayName}`} prompts={fromCreator}>
          {creator.prompts.length - 1 > fromCreator.length && (
            <Link to={`/u/${creator.profile.handle}`} className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-fg-2 transition-colors hover:text-fg">
              All {formatNumber(creator.prompts.length)}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
          <StatsToggle />
        </Shelf>
      )}
      {alike.length > 0 && (
        <Shelf title="More like this" prompts={alike}>
          {fromCreator.length === 0 && <StatsToggle />}
        </Shelf>
      )}
      {popular.length > 0 && (
        <Shelf title="Popular right now" prompts={popular}>
          <StatsToggle />
        </Shelf>
      )}
    </>
  )
}

function Shelf({ title, prompts, children }: { title: string; prompts: Prompt[]; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-14">
      <div className="mb-4 flex min-h-[31px] items-center justify-between gap-4">
        <h2 className="min-w-0 truncate text-[20px] font-semibold tracking-[-0.015em]">{title}</h2>
        <div className="flex shrink-0 items-center gap-4">{children}</div>
      </div>
      <PromptGrid prompts={prompts} narrow />
    </section>
  )
}

function PromptPageSkeleton() {
  return (
    <div className={COLUMN} aria-busy="true" aria-label="Loading prompt">
      <Skeleton className="mt-2 h-6 w-36" />
      <Skeleton className="mt-6 h-7 w-48 rounded-full" />
      <Skeleton className="mt-4 h-11 w-4/5" />
      <Skeleton className="mt-4 h-5 w-3/5" />
      <Skeleton className="mt-6 h-[186px] w-full rounded-[20px]" />
      <Skeleton className="mt-5 h-[82px] w-full" />
      <Skeleton className="mt-5 h-80 w-full rounded-[20px]" />
    </div>
  )
}
