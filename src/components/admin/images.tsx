/** Admin: the images of something published. The button; what it opens is loaded with the first click. */
import { Images } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Skeleton } from '@/components/ui/misc'
import type { ItemRef } from '@/lib/api/types'
import { LIMITS } from '@/lib/catalog'

const ImagesEditor = lazy(() => import('./ImagesEditor'))

/** What the button (and a menu's item) says: how many there are, or that there are none yet. */
export const imagesLabel = (count: number) => (count ? `Images (${count})` : 'Add images')

export function ImagesButton({ item, count, size = 'md' }: { item: ItemRef & { title: string }; count: number; size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size={size} onClick={() => setOpen(true)}>
        <Images className="size-4" aria-hidden /> {imagesLabel(count)}
      </Button>
      <ImagesDialog open={open} onClose={() => setOpen(false)} item={item} />
    </>
  )
}

/** The editor, in its dialog: for the button above, or for an item of a page's "⋯" menu. */
export function ImagesDialog({ open, onClose, item }: { open: boolean; onClose: () => void; item: ItemRef & { title: string } }) {
  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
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
          <ImagesEditor item={item} onDone={() => onClose()} />
        </Suspense>
      </Dialog>
    </>
  )
}
