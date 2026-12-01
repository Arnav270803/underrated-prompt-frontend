import { Award, CloudOff, Layers } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { AdminChoiceChip } from '@/components/choice/AdminChoice'
import { ChipRow, TypeChips } from '@/components/feed/FilterBar'
import { StatsToggle } from '@/components/prompt/stats'
import { SkillGrid } from '@/components/skill/SkillCard'
import { SkillGridSkeleton } from '@/components/skill/SkillGridSkeleton'
import { Button, buttonClass } from '@/components/ui/Button'
import { EmptyState, Page, PageHeader } from '@/components/ui/misc'
import { Loading } from '@/components/ui/skeleton'
import { TYPE_BY_ID } from '@/lib/catalog'
import { useSkills } from '@/lib/hooks/queries'
import { countByType, parseSkillFilter, type SkillFilter, skillsIn, withSkillFilter } from '@/lib/skills'

export default function SkillsPage() {
  const [params, setParams] = useSearchParams()
  const filter = parseSkillFilter(params)
  const { data, isPending, isError, refetch } = useSkills()
  const shown = skillsIn(data ?? [], filter)
  const change = (next: Partial<SkillFilter>) => setParams(withSkillFilter(params, { ...filter, ...next }), { replace: true })
  const kind = filter.type === 'all' ? '' : TYPE_BY_ID[filter.type].label

  return (
    <Page>
      <title>{`${kind ? `${kind} skills` : filter.choice ? 'Admin choice skills' : 'Skills'} · Underrated Prompts`}</title>
      <meta name="description" content="Skills for AI agents: what each one does, how to install it, and who made it." />
      <PageHeader
        icon={Layers}
        title="Skills"
        description="Instructions that teach an AI agent a whole job. Read one, copy its install command, and your agent knows when to use it."
      />
      <div className="flex items-center gap-2 pb-[13px] sm:gap-3">
        <ChipRow>
          <AdminChoiceChip pressed={filter.choice} onToggle={() => change({ choice: !filter.choice })} />
          <StatsToggle className="sm:hidden" />
          <TypeChips
            label="Kind of skill"
            type={filter.type}
            onType={(type) => change({ type })}
            counts={data && countByType(data, filter.choice)}
          />
        </ChipRow>
        <StatsToggle className="max-sm:hidden" />
      </div>

      {isPending ? (
        <Loading label="Loading skills">
          <SkillGridSkeleton />
        </Loading>
      ) : isError ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load the skills"
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </EmptyState>
      ) : shown.length > 0 ? (
        <SkillGrid key={`${filter.type}-${filter.choice}`} skills={shown} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No skills yet"
          action={
            <Link to="/" className={buttonClass('secondary')}>
              Browse prompts
            </Link>
          }
        >
          The first ones will show up here.
        </EmptyState>
      ) : (
        <EmptyState
          icon={filter.choice ? Award : Layers}
          title={filter.choice ? `No ${kind.toLowerCase()} skills among the admin's picks`.replace('  ', ' ') : `No ${kind.toLowerCase()} skills yet`}
          action={
            <Button variant="secondary" onClick={() => change({ type: 'all', choice: false })}>
              Show all skills
            </Button>
          }
        >
          Try another kind.
        </EmptyState>
      )}
    </Page>
  )
}
