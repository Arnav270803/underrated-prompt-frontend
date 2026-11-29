import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import type { Skill } from '@/lib/api/types'
import { SkillGrid } from './SkillCard'

/** A few are enough here: the Skills page has all of them. */
const MAX = 6

/** Under a search's prompts: the skills that match it too. (Loaded with the first search, not with the home page.) */
export default function FoundSkills({ skills, className }: { skills: readonly Skill[]; className?: string }) {
  return (
    <section aria-labelledby="found-skills" className={className}>
      <div className="flex items-center justify-between gap-4 px-1 pb-3">
        <h2 id="found-skills" className="text-[16px] font-semibold tracking-[-0.01em]">
          Skills <span className="tabular-nums text-muted">{skills.length}</span>
        </h2>
        <Link to="/skills" className="inline-flex items-center gap-1 text-[13px] font-semibold text-fg-2 transition-colors hover:text-fg">
          All skills
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <SkillGrid skills={skills.slice(0, MAX)} />
    </section>
  )
}
