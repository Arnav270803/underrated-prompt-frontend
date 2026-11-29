import { ImageOff } from 'lucide-react'
import { Link } from 'react-router'
import { Avatar } from '@/components/profile/Avatar'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { timeAgo } from '@/lib/format'
import { useAdminAvatars } from '@/lib/hooks/queries'
import { BanButton, RemovePhotoButton } from './moderation'

/** Creators' photos, newest first. They go up without a review, so this is the place to look them over. */
export function AvatarsPanel() {
  const avatars = useAdminAvatars(true)
  if (avatars.isPending) return <Skeleton className="h-40 rounded-2xl" />
  const items = avatars.data ?? []
  if (!items.length)
    return (
      <EmptyState icon={ImageOff} title="No photos yet">
        When creators add a photo, it shows up here. Photos go live without a review.
      </EmptyState>
    )
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {items.map(({ handle, displayName, avatarUrl, changedAt, banned }) => (
        <li key={handle} className="flex gap-4 rounded-2xl border border-line bg-card p-4">
          <Avatar handle={handle} src={avatarUrl} size={96} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{displayName}</p>
            <Link to={`/u/${handle}`} className="block truncate text-[13px] text-muted transition-colors hover:text-fg">
              @{handle}
              {banned && ' (banned)'}
            </Link>
            <p className="mt-0.5 text-[12.5px] text-muted">{timeAgo(changedAt)}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <RemovePhotoButton handle={handle} />
              <BanButton handle={handle} banned={banned} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}
