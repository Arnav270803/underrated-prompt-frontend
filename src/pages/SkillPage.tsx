import { CloudOff, Languages, SearchX } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AdminChoiceButton, AdminStrip, EditCreditButton, RemoveSkillButton } from '@/components/admin/curation'
import { ImagesButton } from '@/components/admin/images'
import { CreatorByline, CreditByline } from '@/components/credit/CreditByline'
import { COLUMN } from '@/components/detail/column'
import { Kicker, Masthead, Rail } from '@/components/detail/parts'
import { DetailSkeleton } from '@/components/detail/skeleton'
import { DeleteItemButton } from '@/components/item/DeleteItem'
import { PagePictures } from '@/components/prompt/PagePictures'
import { ShareLinkButton } from '@/components/prompt/page-actions'
import { PageStats, StatsToggle } from '@/components/prompt/stats'
import { Caveats, InstallPart, SkillText } from '@/components/skill/boxes'
import { SkillGrid } from '@/components/skill/SkillCard'
import { BackLink } from '@/components/ui/BackLink'
import { Button, buttonClass } from '@/components/ui/Button'
import { EmptyState, Page } from '@/components/ui/misc'
import { ApiError, type SkillDetail } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { useIsAdmin, useIsOwn, useSkill, useSkills } from '@/lib/hooks/queries'
import { recordUsed } from '@/lib/metrics'
import { idFromSlugParam } from '@/lib/prompt-utils'
import { preloadSerif } from '@/lib/serif'
import { moreSkills, skillPath, skillsAddress } from '@/lib/skills'

preloadSerif()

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

  if (isPending) return <DetailSkeleton kind="skill" />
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
  const pictured = images !== undefined && images.length > 0

  return (
    <Page className={cn(COLUMN, 'pb-8')}>
      <title>{`${name} · Skills · Underrated Prompts`}</title>
      <meta name="description" content={whatItDoes} />

      <BackLink to="/skills">Back to skills</BackLink>

      <header>
        <Kicker
          type={skill.type}
          typeTo={skillsAddress({ type: skill.type })}
          choiceTo={skill.adminChoice ? skillsAddress({ choice: true }) : undefined}
          verb="Added"
          date={skill.publishedAt}
        >
          {skill.language && (
            <span className="inline-flex min-h-6 items-center gap-[5px] font-medium text-fg-2 sm:gap-[7px]">
              <Languages className="size-3.5 text-muted" aria-hidden />
              {skill.language}
            </span>
          )}
        </Kicker>
        <Masthead title={name} deck={whatItDoes} />
        {credit ? <CreditByline credit={credit} author={author} /> : <CreatorByline author={author} page={undefined} />}
      </header>

      <Rail stats={<PageStats stats={skill.stats} />}>
        <ShareLinkButton path={skillPath(skill)} title={`${name}: an agent skill`} text={whatItDoes} />
        {mine && <DeleteItemButton item={item} look="rail" onDeleted={() => navigate('/profile', { replace: true })} />}
      </Rail>
      {isAdmin && (
        <AdminStrip>
          <AdminChoiceButton item={item} on={skill.adminChoice === true} />
          <EditCreditButton item={item} credit={credit} />
          <ImagesButton item={item} count={images?.length ?? 0} />
          <RemoveSkillButton skillId={id} name={name} onRemoved={() => navigate('/skills')} />
          {!mine && <DeleteItemButton item={item} look="admin" onDeleted={() => navigate('/skills', { replace: true })} />}
        </AdminStrip>
      )}

      {pictured && <PagePictures pictures={{ kind: 'images', images }} title={name} className="mt-6 sm:mt-[34px]" />}
      <Caveats caveats={skill.caveats} />
      <InstallPart skill={skill} first={!pictured && skill.caveats.length === 0} />
      <SkillText skill={skill} />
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
    <section aria-labelledby="more-skills" className="mt-14 border-t border-line pt-6">
      <div className="mb-4 flex min-h-[31px] items-center justify-between gap-4">
        <h2 id="more-skills" className="min-w-0 truncate font-serif text-[26px] font-normal leading-[1.2] tracking-[-0.01em] sm:text-[30px]">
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
