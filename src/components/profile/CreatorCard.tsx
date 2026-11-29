import { ArrowRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import type { AuthorRef, CreatorPage } from '@/lib/api/types'
import { BADGES } from '@/lib/badges'
import { cn } from '@/lib/cn'
import { formatCompact, formatMonth, formatNumber } from '@/lib/format'
import { Avatar } from './Avatar'
import { BadgeSign, Makes, ProfileLinks } from './bits'

const TOTALS = [
  ['impressions', 'Impressions'],
  ['used', 'People used'],
  ['likes', 'Likes'],
  ['copies', 'Copies'],
] as const

/**
 * Who made a prompt, on its page: their pass as a ticket, with the totals of all their prompts on the stub. All of it
 * opens their page.
 *
 * The name and the picture come with the prompt. The rest is their own file (`page`), which the list of their other
 * prompts needs anyway: until it's there, and if it can't be read, the card does without.
 */
export function CreatorCard({
  author,
  page,
  loading,
  className,
}: {
  author: AuthorRef
  page: CreatorPage | undefined
  loading: boolean
  className?: string
}) {
  const navigate = useNavigate()
  const path = `/u/${author.handle}`
  const profile = page?.profile
  const name = profile?.displayName ?? author.displayName
  const about = loading || Boolean(profile && (profile.bio || profile.links.length))
  const stub = loading || Boolean(page)

  return (
    <section
      aria-label={`Made by ${name}`}
      className={cn(
        'group relative isolate rounded-[20px] border border-accent/25 bg-linear-to-b from-raised to-card transition-colors duration-200 hover:border-accent/45 has-[a.card-link:focus-visible]:ring-2 has-[a.card-link:focus-visible]:ring-accent',
        stub ? 'sm:grid sm:grid-cols-[minmax(0,1fr)_256px]' : 'flex items-center',
        className,
      )}
    >
      <div className="min-w-0 flex-1 p-5 sm:p-6">
        <div className={cn('grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 sm:gap-x-5', about && 'sm:items-start')}>
          <Avatar handle={author.handle} src={profile ? profile.avatarUrl : author.avatarUrl} size={72} className={about ? 'sm:row-span-2' : undefined} />
          <div>
            <p className="truncate text-[19px] font-semibold leading-[1.25] tracking-[-0.015em]">
              <Link to={path} className="card-link outline-none after:absolute after:inset-0 after:z-[1] after:rounded-[20px] after:content-['']">
                {name}
              </Link>
            </p>
            <div className="mt-0.5 text-[13.5px] leading-snug text-muted md:flex md:gap-1.5">
              <p className="min-w-0 truncate">@{author.handle}</p>
              {profile && (
                <p className="shrink-0 max-md:mt-0.5">
                  <span aria-hidden className="mr-1.5 max-md:hidden">
                    ·
                  </span>
                  Creator since {formatMonth(profile.joinedAt)}
                </p>
              )}
              {loading && <Placeholder className="mt-1.5 h-3 w-32 md:mt-1" />}
            </div>
          </div>
          {about && (
            <div className="col-span-2 max-sm:mt-4 sm:col-span-1 sm:col-start-2 sm:mt-2">
              {profile?.bio && <p className="break-words text-[14.5px] leading-normal text-fg-2">{profile.bio}</p>}
              {profile && <ProfileLinks links={profile.links} className="relative z-10 mt-0.5 w-fit [&_a]:py-1" />}
              {loading && <Placeholder className="h-3.5 w-4/5" />}
            </div>
          )}
        </div>
        {page && page.makes.length > 0 && <Makes makes={page.makes} className="mt-4 sm:mt-5" />}
        {page && page.badges.length > 0 && (
          <ul aria-label="Badges" className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
            {page.badges.map((badge) => (
              // Above the card's link, for its tooltip; a click opens their page all the same. (So are the totals.)
              <li key={badge} title={BADGES[badge].how} onClick={() => navigate(path)} className="relative z-10 flex cursor-pointer items-center gap-2 text-[13px] text-fg">
                <BadgeSign badge={badge} className="size-7" />
                {BADGES[badge].label}
              </li>
            ))}
          </ul>
        )}
        {loading && <Placeholder className="mt-6 h-1.5 w-full" />}
      </div>

      {stub ? (
        <div className="relative flex flex-col border-t border-dashed border-line-3 px-5 py-4 sm:border-l sm:border-t-0 sm:px-6 sm:pt-6">
          <Notch className="-left-[10px] -top-[10px] [clip-path:inset(0_0_0_50%)] sm:[clip-path:inset(50%_0_0_0)]" />
          <Notch className="-right-[10px] -top-[10px] [clip-path:inset(0_50%_0_0)] sm:-bottom-[10px] sm:-left-[10px] sm:right-auto sm:top-auto sm:[clip-path:inset(0_0_50%_0)]" />
          <div className="flex items-center justify-between gap-3 text-[13px] font-semibold leading-snug">
            {page ? <p>{page.totals.prompts === 1 ? '1 prompt' : `${formatNumber(page.totals.prompts)} prompts`} in total</p> : <Placeholder className="h-3.5 w-24" />}
            <Hint />
          </div>
          <dl
            onClick={() => navigate(path)}
            className="relative z-10 mt-2 grid flex-1 cursor-pointer grid-cols-2 gap-x-6 text-[13.5px] sm:mt-2.5 sm:auto-rows-fr sm:grid-cols-1 sm:divide-y sm:divide-line"
          >
            {TOTALS.map(([key, label]) => (
              <div key={key} title={page && `${label}: ${formatNumber(page.totals[key])}`} className="flex min-h-[29px] items-center justify-between gap-3">
                <dt className="text-muted">{label}</dt>
                <dd className="font-semibold tabular-nums text-fg">{page ? formatCompact(page.totals[key]) : <Placeholder className="h-3 w-8" />}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <div className="pr-5 sm:pr-6">
          <Hint />
        </div>
      )}
    </section>
  )
}

/** What a click on the card does. (The link is the name.) */
function Hint() {
  return (
    <span aria-hidden className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-accent">
      Profile
      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
    </span>
  )
}

/** Half a hole in the card's edge, where the stub tears off. */
function Notch({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute z-10 size-[18px] rounded-full border border-accent/25 bg-ink transition-colors duration-200 group-hover:border-accent/45', className)}
    />
  )
}

function Placeholder({ className }: { className: string }) {
  return <span aria-hidden className={cn('block animate-pulse rounded bg-white/[0.06]', className)} />
}
