import { Copy, Download, Share2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, buttonClass } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Skeleton } from '@/components/ui/misc'
import { cn } from '@/lib/cn'
import { type Taste, tasteTitle } from '@/lib/taste'
import { CARD, renderTasteCard } from '@/lib/taste-card'

interface Image {
  file: File
  url: string
}

/** Said in the dialog itself: a toast would be behind it. */
interface Note {
  text: string
  problem?: boolean
}

/** Web Share, wherever it takes files. On a phone it's the main button; on a desktop, Download is. */
const canShare = (file: File) => typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
const isTouch = () => window.matchMedia('(pointer: coarse)').matches
const canCopy = () => typeof ClipboardItem === 'function' && typeof navigator.clipboard?.write === 'function'

/** Shows the exact image before it goes anywhere. It's made here, and nothing is uploaded. */
export function ShareTasteDialog({ taste, open, onClose }: { taste: Taste; open: boolean; onClose: () => void }) {
  const [image, setImage] = useState<Image | null>(null)
  const [failed, setFailed] = useState(false)
  const [note, setNote] = useState<Note | null>(null)

  useEffect(() => {
    if (!open) return
    let stale = false
    let url: string | undefined
    setFailed(false)
    setNote(null)
    renderTasteCard(taste)
      .then((file) => {
        if (stale) return
        url = URL.createObjectURL(file)
        setImage({ file, url })
      })
      .catch(() => !stale && setFailed(true))
    return () => {
      stale = true
      if (url) URL.revokeObjectURL(url)
      setImage(null)
    }
  }, [open, taste])

  const share = async (file: File) => {
    try {
      await navigator.share({ files: [file], title: tasteTitle(taste) })
    } catch (error) {
      // Closing the share sheet isn't a failure.
      if ((error as DOMException).name !== 'AbortError') setNote({ text: "Couldn't share it. Download the image instead.", problem: true })
    }
  }

  const copy = async (file: File) => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })])
      setNote({ text: 'Image copied. Paste it anywhere.' })
    } catch {
      setNote({ text: "Your browser didn't allow copying it. Download the image instead.", problem: true })
    }
  }

  const shareable = image && canShare(image.file)
  const shareFirst = shareable && isTouch()
  return (
    <Dialog open={open} onClose={onClose} title="Share your taste" description="This is the image. It's made in your browser, and nothing is uploaded." className="max-h-[calc(100dvh-24px)] w-[min(420px,calc(100vw-32px))] overflow-y-auto">
      {failed ? (
        <p role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-[14px] text-danger-2">
          This browser couldn&apos;t make the image. Try another browser.
        </p>
      ) : (
        <>
          <div className="mx-auto max-h-[52dvh] overflow-hidden rounded-xl border border-line-2 bg-card-2" style={{ aspectRatio: `${CARD.width} / ${CARD.height}` }}>
            {image ? (
              <img src={image.url} width={CARD.width} height={CARD.height} alt={`${tasteTitle(taste)}. ${taste.summary}`} className="h-full w-full object-contain" />
            ) : (
              <Skeleton className="h-full w-full rounded-none" />
            )}
          </div>
          <div className="mt-5 flex flex-wrap justify-center gap-2" aria-busy={!image}>
            {shareable && (
              <Button variant={shareFirst ? 'primary' : 'outline'} className={shareFirst ? undefined : 'order-last'} onClick={() => void share(image.file)}>
                <Share2 className="size-4" aria-hidden /> Share
              </Button>
            )}
            <a
              href={image?.url}
              download={image?.file.name}
              aria-disabled={!image}
              className={buttonClass(shareFirst ? 'secondary' : 'primary', 'md', image ? undefined : 'pointer-events-none opacity-50')}
            >
              <Download className="size-4" aria-hidden /> Download
            </a>
            {canCopy() && (
              <Button variant="outline" disabled={!image} onClick={() => image && void copy(image.file)}>
                <Copy className="size-4" aria-hidden /> Copy image
              </Button>
            )}
          </div>
          <p role="status" className={cn('mt-3 min-h-5 text-center text-[13px]', note?.problem ? 'text-danger-2' : 'text-success')}>
            {note?.text}
          </p>
        </>
      )}
    </Dialog>
  )
}
