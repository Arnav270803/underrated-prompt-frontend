import { useState } from 'react'
import { ImageUploader } from '@/components/share/ImageUploader'
import { toDraftImages } from '@/components/share/parts'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { ApiError, type DraftImage, type ItemRef, type PromptImage } from '@/lib/api/types'
import { useSetItemImages } from '@/lib/hooks/mutations'
import { useItemImages } from '@/lib/hooks/queries'

interface EditorProps {
  item: ItemRef & { title: string }
  onDone: () => void
}

/** Adds, describes, replaces, reorders and removes, as the server has them now; saved all at once. */
export default function ImagesEditor({ item, onDone }: EditorProps) {
  const { data, isPending, isError, refetch } = useItemImages(item)
  if (isPending) return <Skeleton className="h-48 rounded-xl" />
  if (isError || !data)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="alert" className="text-[13.5px] text-danger-2">
          Couldn&apos;t load its images.
        </p>
        <Button variant="secondary" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    )
  // (Read again, after somebody else's change: start over from that.)
  const ids = data.map(({ id }) => id!)
  return <Editor key={ids.join()} item={item} images={data} before={ids} onDone={onDone} onReload={() => void refetch()} />
}

const brief = (images: readonly DraftImage[]) => JSON.stringify(images.map(({ id, role, alt }) => [id, role, alt.trim()]))

function Editor({ item, images, before, onDone, onReload }: EditorProps & { images: PromptImage[]; before: string[]; onReload: () => void }) {
  const [start] = useState(() => toDraftImages(images))
  const [draft, setDraft] = useState(start)
  const [problem, setProblem] = useState<string | null>(null)
  const save = useSetItemImages()
  const toast = useToast()
  const changed = brief(draft) !== brief(start)

  const submit = () => {
    setProblem(null)
    const { kind, id, title } = item
    save.mutate(
      { kind, id, images: draft, before },
      {
        onSuccess: (now) => {
          onDone()
          toast({
            title: now.length ? 'Images saved' : 'Images removed',
            description: `“${title}” ${now.length ? 'shows them' : 'is without them'} everywhere within a minute or two.`,
            tone: 'info',
          })
        },
        // (Said here: a toast would be behind the dialog.)
        onError: (error) => {
          const said = error instanceof ApiError ? (error.fields?.images ?? error.message) : 'Something went wrong. Please try again.'
          setProblem(said)
        },
      },
    )
  }

  return (
    <div>
      <ImageUploader
        value={draft}
        onChange={(next) => {
          setProblem(null)
          setDraft(next)
        }}
        roles={item.kind === 'prompt'}
      />
      {problem && (
        <p role="alert" className="mt-4 rounded-xl bg-danger/10 px-4 py-3 text-[13.5px] text-danger-2">
          {problem}{' '}
          {save.error instanceof ApiError && save.error.status === 409 && (
            <button type="button" onClick={onReload} className="font-semibold underline underline-offset-2">
              Load them again
            </button>
          )}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {draft.length > 0 && (
          <Button variant="danger" className="mr-auto" disabled={save.isPending} onClick={() => setDraft([])}>
            Remove all
          </Button>
        )}
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button variant="primary" loading={save.isPending} disabled={!changed} onClick={submit}>
          Save images
        </Button>
      </div>
    </div>
  )
}
