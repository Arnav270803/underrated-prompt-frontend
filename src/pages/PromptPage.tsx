import { ArrowRight, ArrowUpRight, Play, SearchX } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { COLUMN, PHONE_STATS, PICTURES, TOP } from '@/components/detail/column'
import { Kicker, Masthead, Part, Rail, Tag } from '@/components/detail/parts'
import { ProvenanceTag } from '@/components/detail/ProvenanceTag'
import { DetailSkeleton } from '@/components/detail/skeleton'
import { ItemMenu } from '@/components/item/ItemMenu'
import { CreatorCard } from '@/components/profile/CreatorCard'
import { BookmarkButton, LikeButton } from '@/components/prompt/actions'
import { HighlightedPrompt } from '@/components/prompt/bits'
import { ShareLinkButton } from '@/components/prompt/page-actions'
import { PagePictures } from '@/components/prompt/PagePictures'
import { PromptBox } from '@/components/prompt/PromptBox'
import { PromptGrid } from '@/components/prompt/PromptCard'
import { ChecklistView, CodeView, TextView } from '@/components/prompt/previews'
import { PageStats } from '@/components/prompt/stats'
import { BackLink } from '@/components/ui/BackLink'
import { buttonClass } from '@/components/ui/Button'
import { EmptyState, Page } from '@/components/ui/misc'
import type { CreatorPage, Prompt } from '@/lib/api/types'
import { DEFAULT_SORT } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { formatNumber, hostname } from '@/lib/format'
import { notePrompt } from '@/lib/hooks/local'
import { useCreator, useFeed, useIsAdmin, useIsOwn, usePrompt, useRelated } from '@/lib/hooks/queries'
import { recordUsed } from '@/lib/metrics'
import { moreLists, others, pagePictures, totalsNow } from '@/lib/prompt-page'
import { idFromSlugParam, parseSampleOutput, promptPath } from '@/lib/prompt-utils'
import { preloadSerif, preloadTypewriter } from '@/lib/serif'

preloadSerif()
preloadTypewriter()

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

  if (isPending) return <DetailSkeleton kind="prompt" />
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

/**
 * What it is and whose, the numbers and what to do with it, the prompt (once), what goes with it, its creator, and more. What
 * only some people do (report it, delete it, the admin's controls) is behind "⋯", beside the way back. On a phone its
 * picture comes first, and its numbers come after the prompt.
 */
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
    <Page className={cn(COLUMN, 'pb-8 max-sm:flex max-sm:flex-col')}>
      <title>{`${prompt.title} · Underrated Prompts`}</title>
      <meta name="description" content={prompt.whatItDoes} />

      <div className={TOP}>
        <BackLink to="/">Back to prompts</BackLink>
        <ItemMenu
          item={item}
          mine={mine}
          isAdmin={isAdmin}
          adminChoice={prompt.adminChoice === true}
          credit={credit}
          imageCount={prompt.images.length}
          reportable={prompt}
          onDeleted={() => navigate(mine ? '/profile' : '/', { replace: true })}
          onTakenDown={() => navigate('/')}
        />
      </div>

      <header>
        <Kicker type={prompt.type} typeTo={`/?type=${prompt.type}`} choiceTo={prompt.adminChoice ? '/?choice=1' : undefined} verb="Published" date={prompt.publishedAt}>
          {prompt.tools.map((tool) => (
            <Tag key={tool} to={`/?q=${encodeURIComponent(tool)}`} title={`Prompts for ${tool}`}>
              {tool}
            </Tag>
          ))}
        </Kicker>
        <Masthead title={prompt.title} deck={prompt.whatItDoes} tag={<ProvenanceTag item={prompt} creator={page} />} />
      </header>

      <Rail many stats={<PageStats stats={prompt.stats} kind="prompt" className="max-sm:hidden" />}>
        <LikeButton prompt={prompt} />
        <BookmarkButton prompt={prompt} rail />
        <ShareLinkButton path={promptPath(prompt)} title={prompt.title} text={prompt.whatItDoes} />
      </Rail>

      {pictures && <PagePictures pictures={pictures} title={prompt.title} className={PICTURES} />}
      <PromptBox prompt={prompt} first={!pictures} />
      <PageStats stats={prompt.stats} kind="prompt" className={PHONE_STATS} />
      <Extras prompt={prompt} />
      {own && <CreatorCard author={prompt.author} page={page} loading={pageLoading} className="mt-12" />}
      <More prompt={prompt} creator={page} creatorLoading={pageLoading} />
    </Page>
  )
}

/* ---------------------------------------------------------------- what goes with the prompt */

function Extras({ prompt: { sampleOutput, tips, settings, videoUrl, tags } }: { prompt: Prompt }) {
  return (
    <>
      {sampleOutput?.trim() && <SampleOutput sample={sampleOutput} />}
      {tips && (
        <Part id="tips" title="Tips">
          <p className="mt-2 max-w-[42em] whitespace-pre-line break-words text-[15.5px] leading-relaxed text-fg-2">
            <HighlightedPrompt body={tips} />
          </p>
        </Part>
      )}
      {settings && (
        <Part id="settings" title="Settings used">
          <code className="mt-2 block break-words rounded-[10px] bg-card px-4 py-3 font-mono text-[13px] leading-relaxed text-fg-2">{settings}</code>
        </Part>
      )}
      {videoUrl && (
        <a
          href={videoUrl}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          className="group mt-8 flex items-center gap-4 border-y border-line py-4 transition-colors hover:border-line-3 sm:mt-11"
        >
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-colors group-hover:bg-accent-2">
            <Play className="size-[18px] translate-x-px fill-current" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Watch the result</span>
            <span className="mt-0.5 block truncate text-[13.5px] text-muted">{hostname(videoUrl)}</span>
          </span>
          <ArrowUpRight className="size-5 shrink-0 text-muted transition-colors group-hover:text-fg" aria-hidden />
        </a>
      )}

      {tags.length > 0 && (
        <p className="mt-5 flex flex-wrap gap-x-[18px] gap-y-1 text-[13.5px] text-muted">
          {tags.map((tag) => (
            <Link key={tag} to={`/?q=${encodeURIComponent(tag)}`} className="py-1.5 transition-colors hover:text-fg pointer-coarse:py-2.5">
              #{tag}
            </Link>
          ))}
        </p>
      )}
    </>
  )
}

function SampleOutput({ sample }: { sample: string }) {
  const view = parseSampleOutput(sample)
  return (
    <Part id="sample-output" title="Sample output">
      <div className="mt-4 overflow-hidden rounded-[12px] border border-line bg-card-2">
        {view.kind === 'code' ? (
          <CodeView code={view.code} lang={view.lang} filename={view.filename} size="page" />
        ) : view.kind === 'checklist' ? (
          <ChecklistView heading={view.heading} items={view.items} size="page" />
        ) : (
          <TextView heading={view.heading} text={view.text} size="page" />
        )}
      </div>
    </Part>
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
        </Shelf>
      )}
      {alike.length > 0 && <Shelf title="More like this" prompts={alike} />}
      {popular.length > 0 && <Shelf title="Popular right now" prompts={popular} />}
    </>
  )
}

function Shelf({ title, prompts, children }: { title: string; prompts: Prompt[]; children?: ReactNode }) {
  return (
    <section aria-label={title} className="mt-14 border-t border-line pt-6">
      <div className="mb-4 flex min-h-[31px] items-center justify-between gap-4">
        <h2 className="min-w-0 truncate font-serif text-[26px] font-normal leading-[1.2] tracking-[-0.01em] sm:text-[30px]">{title}</h2>
        <div className="flex shrink-0 items-center gap-4">{children}</div>
      </div>
      <PromptGrid prompts={prompts} narrow />
    </section>
  )
}
