/** Admin: the images of something published. The button; what it opens is loaded with the first click. */
import { Images } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Skeleton } from '@/components/ui/misc'
import type { ItemRef } from '@/lib/api/types'
import { LIMITS } from '@/lib/catalog'

const ImagesEditor = lazy(() => import('./ImagesEditor'))

export function ImagesButton({ item, count, size = 'md' }: { item: ItemRef & { title: string }; count: number; size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size={size} onClick={() => setOpen(true)}>
        <Images className="size-4" aria-hidden /> {count ? `Images (${count})` : 'Add images'}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Images of “${item.title}”`}
        description={`Up to ${LIMITS.images} examples of what it makes. The first one is the cover: it's on its card.`}
        className="max-h-[calc(100dvh-24px)] w-[min(760px,calc(100vw-24px))] overflow-y-auto"
      >
        <Suspense
          fallback={
            <div role="status" aria-label="Loading">
              <Skeleton className="h-48 rounded-xl" />
            </div>
          }
        >
          <ImagesEditor item={item} onDone={() => setOpen(false)} />
        </Suspense>
      </Dialog>
    </>
  )
}
