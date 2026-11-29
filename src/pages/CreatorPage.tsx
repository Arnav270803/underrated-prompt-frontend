import { CircleUser, CloudOff, Sparkles, UserPen } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { RemovePhotoButton } from '@/components/admin/moderation'
import { CreatorPass, PassLayout, PassSkeleton } from '@/components/profile/CreatorPass'
import { PromptGrid, PromptGridSkeleton } from '@/components/prompt/PromptCard'
import { StatsToggle } from '@/components/prompt/stats'
import { SkillGrid } from '@/components/skill/SkillCard'
import { Button, buttonClass } from '@/components/ui/Button'
import { EmptyState, Page, Skeleton } from '@/components/ui/misc'
import { ApiError } from '@/lib/api/types'
import { useCreator, useIsAdmin, useMe } from '@/lib/hooks/queries'

export default function CreatorPage() {
  const { handle = '' } = useParams()
  const { data, isPending, error, refetch } = useCreator(handle.toLowerCase())
  const { isAdmin } = useIsAdmin()
  const me = useMe()

  if (isPending)
    return (
      <div className="px-1" aria-busy="true" aria-label="Loading profile">
        <PassLayout pass={<PassSkeleton />}>
          <Skeleton className="mb-4 h-8 w-32" />
          <PromptGridSkeleton count={6} narrow />
        </PassLayout>
      </div>
    )

  if (!data)
    return error instanceof ApiError && error.status === 404 ? (
      <EmptyState
        icon={CircleUser}
        title={`@${handle} isn't here`}
        action={
          <Link to="/" className={buttonClass('secondary')}>
            Browse prompts
          </Link>
        }
      >
        This creator doesn&apos;t exist, changed their handle, or has no approved prompts yet.
      </EmptyState>
    ) : (
      <EmptyState
        icon={CloudOff}
        title="Couldn't load this profile"
        action={
          <Button variant="secondary" onClick={() => void refetch()}>
            Try again
          </Button>
        }
      >
        Check your connection and try again.
      </EmptyState>
    )

  // Your own page shows your new photo at once; everyone else's copy follows with the publisher.
  const mine = me.data?.profile?.handle === data.profile.handle ? me.data.profile : null
  const profile = mine ? { ...data.profile, avatarUrl: mine.avatarUrl } : data.profile
  const admin = isAdmin && Boolean(profile.avatarUrl)
  return (
    <Page className="px-1">
      <title>{`${profile.displayName} (@${profile.handle}) · Underrated Prompts`}</title>
      {profile.bio && <meta name="description" content={profile.bio} />}
      <PassLayout
        pass={
          <CreatorPass
            key={profile.handle}
            profile={profile}
            summary={data}
            tools={
              (mine || admin) && (
                <>
                  {mine && (
                    <Link to="/profile" className={buttonClass('outline', 'sm')}>
                      <UserPen className="size-4" aria-hidden /> Your profile
                    </Link>
                  )}
                  {admin && <RemovePhotoButton handle={profile.handle} />}
                </>
              )
            }
          />
        }
      >
        <section aria-labelledby="creator-prompts">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 id="creator-prompts" className="text-[26px] font-semibold tracking-[-0.02em]">
              Prompts
            </h2>
            {data.prompts.length > 0 && <StatsToggle />}
          </div>
          {data.prompts.length ? (
            <PromptGrid prompts={data.prompts} narrow />
          ) : (
            <EmptyState icon={Sparkles} title="No prompts yet" className="py-12">
              Their first prompt will show up here.
            </EmptyState>
          )}
        </section>
        {data.skills.length > 0 && (
          <section aria-labelledby="creator-skills" className="mt-12">
            <h2 id="creator-skills" className="mb-4 text-[26px] font-semibold tracking-[-0.02em]">
              Skills
            </h2>
            <SkillGrid skills={data.skills} narrow />
          </section>
        )}
      </PassLayout>
    </Page>
  )
}
