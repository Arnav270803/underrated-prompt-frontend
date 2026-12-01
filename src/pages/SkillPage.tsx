import { CloudOff, Languages, SearchX } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AdminStrip, AdminChoiceButton, EditCreditButton, RemoveSkillButton } from '@/components/admin/curation'
import { ImagesButton } from '@/components/admin/images'
import { AdminChoiceBadge } from '@/components/choice/AdminChoice'
import { CreditBox } from '@/components/credit/CreditBox'
import { CardAuthor } from '@/components/credit/CardAuthor'
import { DeleteItemButton } from '@/components/item/DeleteItem'
import { TypeBadge } from '@/components/prompt/bits'
import { PagePictures } from '@/components/prompt/PagePictures'
import { ShareLinkButton } from '@/components/prompt/page-actions'
import { PageStats, StatsToggle } from '@/components/prompt/stats'
import { Caveats, InstallBox, SkillText } from '@/components/skill/boxes'
import { SkillGrid } from '@/components/skill/SkillCard'
import { BackLink } from '@/components/ui/BackLink'
import { Button, buttonClass } from '@/components/ui/Button'
import { EmptyState, Page, Skeleton } from '@/components/ui/misc'
import { ApiError, type SkillDetail } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { formatDate, timeAgo } from '@/lib/format'
import { useIsAdmin, useIsOwn, useSkill, useSkills } from '@/lib/hooks/queries'
import { recordUsed } from '@/lib/metrics'
import { idFromSlugParam } from '@/lib/prompt-utils'
import { moreSkills, skillPath, skillsAddress } from '@/lib/skills'

/** One column, as on a prompt's page. */
const COLUMN = 'mx-auto max-w-[840px] px-1 sm:px-3'

export default function SkillPage() {
  const { slug = '' } = useParams()
  const id = idFromSlugParam(slug)
  const { data: skill, isPending, error, refetch } = useSkill(id)
  const navigate = useNavigate()

  useEffect(() => {
    if (!skill) return
    recordUsed(skill.id)
    // Old links keep working if its name changed; show the current URL.
    const canonical = skillPath(skill)
    if (`/skills/${slug}` !== canonical) navigate(canonical, { replace: true })
  }, [skill, slug, navigate])

  if (isPending) return <SkillPageSkeleton />
  if (!skill)
    return error instanceof ApiError && error.status !== 404 ? (
      <EmptyState
        icon={CloudOff}
        title="Couldn't load this skill"
        action={
          <Button variant="secondary" onClick={() => void refetch()}>
            Try again
          </Button>
        }
      >
        Check your connection and try again.
      </EmptyState>
    ) : (
      <EmptyState
        icon={SearchX}
        title="This skill isn't here"
        action={
          <Link to="/skills" className={buttonClass('secondary')}>
            Browse skills
          </Link>
        }
      >
        It may have been removed, or the link is mistyped.
      </EmptyState>
    )

  // (From one skill to another, nothing that was opened or selected comes along.)
  return <Detail key={skill.id} skill={skill} />
}

/** What it is and whose, what to know, how to install it, all of its text, and more. */
function Detail({ skill }: { skill: SkillDetail }) {
  const { isAdmin } = useIsAdmin()
  const navigate = useNavigate()
  const { id, name, whatItDoes, images, credit, author } = skill
  const mine = useIsOwn(author)
  const item = { kind: 'skill', id, title: name } as const

  return (
    <Page className={cn(COLUMN, 'pb-8')}>
      <title>{`${name} · Skills · Underrated Prompts`}</title>
      <meta name="description" content={whatItDoes} />

      <BackLink to="/skills">Back to skills</BackLink>

      <header className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={skillsAddress({ type: skill.type })} title="More of this kind" className="rounded-full transition-opacity hover:opacity-80">
            <TypeBadge type={skill.type} />
          </Link>
          {skill.adminChoice && (
            <Link to={skillsAddress({ choice: true })} title="Everything the admin picked" className="rounded-full transition-opacity hover:opacity-80">
              <AdminChoiceBadge variant="page" />
            </Link>
          )}
          {skill.language && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line-2 px-2.5 py-[3px] text-[12.5px] font-medium text-fg-2">
              <Languages className="size-3.5 text-muted" aria-hidden />
              {skill.language}
            </span>
          )}
          <p className="text-[13px] text-muted sm:ml-auto">
            Added{' '}
            <time dateTime={skill.publishedAt} title={formatDate(skill.publishedAt)}>
              {timeAgo(skill.publishedAt)}
            </time>
          </p>
        </div>
        <h1 className={cn('mt-4 break-words font-semibold leading-[1.1] tracking-[-0.025em] text-balance', name.length > 24 ? 'text-[28px] sm:text-[36px]' : 'text-[32px] sm:text-[44px]')}>
          {name}
        </h1>
        <p className="mt-3 break-words text-[16.5px] leading-relaxed text-fg-2 sm:text-[18px]">{whatItDoes}</p>
      </header>

      {credit ? (
        <CreditBox credit={credit} author={author} className="mt-6" />
      ) : (
        <p className="mt-4 flex items-baseline gap-1.5 text-[13.5px] text-muted">
          By <CardAuthor item={skill} />
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-y border-line py-4">
        <PageStats stats={skill.stats} />
        <div className="flex items-center gap-2 max-sm:w-full">
          <ShareLinkButton path={skillPath(skill)} title={`${name}: an agent skill`} text={whatItDoes} />
          {mine && <DeleteItemButton item={item} onDeleted={() => navigate('/profile', { replace: true })} />}
        </div>
      </div>
      {isAdmin && (
        <AdminStrip>
          <AdminChoiceButton item={item} on={skill.adminChoice === true} />
          <EditCreditButton item={item} credit={credit} />
          <ImagesButton item={item} count={images?.length ?? 0} />
          <RemoveSkillButton skillId={id} name={name} onRemoved={() => navigate('/skills')} />
          {!mine && <DeleteItemButton item={item} look="admin" onDeleted={() => navigate('/skills', { replace: true })} />}
        </AdminStrip>
      )}

      {images && images.length > 0 && <PagePictures pictures={{ kind: 'images', images }} title={name} className="mt-5" />}
      <Caveats caveats={skill.caveats} className="mt-5" />
      <InstallBox skill={skill} className="mt-5" />
      <SkillText skill={skill} className="mt-5" />
      <More skill={skill} />
    </Page>
  )
}

/** One row, where the column is at its widest. */
const MORE = 3

function More({ skill }: { skill: SkillDetail }) {
  const { data } = useSkills()
  const others = moreSkills(skill, data ?? [], MORE)
  if (!others.length) return null
  return (
    <section aria-labelledby="more-skills" className="mt-14">
      <div className="mb-4 flex min-h-[31px] items-center justify-between gap-4">
        <h2 id="more-skills" className="min-w-0 truncate text-[20px] font-semibold tracking-[-0.015em]">
          More skills
        </h2>
        <div className="flex shrink-0 items-center gap-4">
          <Link to="/skills" className="text-[13.5px] font-semibold text-fg-2 transition-colors hover:text-fg">
            All {data?.length}
          </Link>
          <StatsToggle />
        </div>
      </div>
      <SkillGrid skills={others} narrow />
    </section>
  )
}

function SkillPageSkeleton() {
  return (
    <div className={COLUMN} aria-busy="true" aria-label="Loading skill">
      <Skeleton className="mt-2 h-6 w-36" />
      <Skeleton className="mt-6 h-7 w-48 rounded-full" />
      <Skeleton className="mt-4 h-11 w-3/5" />
      <Skeleton className="mt-4 h-5 w-4/5" />
      <Skeleton className="mt-6 h-[186px] w-full rounded-[20px]" />
      <Skeleton className="mt-5 h-[82px] w-full" />
      <Skeleton className="mt-5 h-64 w-full rounded-[20px]" />
    </div>
  )
}
