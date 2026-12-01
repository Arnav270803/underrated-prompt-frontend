import { Bookmark, CloudOff } from 'lucide-react'
import { Link } from 'react-router'
import { PromptGrid } from '@/components/prompt/PromptCard'
import { PromptGridSkeleton } from '@/components/prompt/PromptGridSkeleton'
import { StatsToggle } from '@/components/prompt/stats'
import { TastePanel } from '@/components/taste/TastePanel'
import { Button, buttonClass } from '@/components/ui/Button'
import { EmptyState, Page, PageHeader } from '@/components/ui/misc'
import { Loading } from '@/components/ui/skeleton'
import type { Prompt } from '@/lib/api/types'
import { useSaved } from '@/lib/hooks/local'
import { useSearchIndex } from '@/lib/hooks/queries'

export default function SavedPage() {
  const { ids } = useSaved()
  const { data, isPending, isError, refetch } = useSearchIndex(ids.length > 0)
  const byId = new Map(data?.items.map((p) => [p.id, p]))
  const prompts = ids.map((id) => byId.get(id)).filter((p): p is Prompt => Boolean(p))

  return (
    <Page>
      <title>Saved · Underrated Prompts</title>
      <h1 className="sr-only">Saved prompts and your taste</h1>
      <TastePanel prompts={data?.items} className="mb-3 mt-1" />
      <PageHeader
        level={2}
        icon={Bookmark}
        title="Saved"
        description="Prompts you bookmarked. They stay in this browser, no account needed."
        actions={prompts.length > 0 && <StatsToggle />}
      />
      {ids.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Nothing saved yet"
          action={
            <Link to="/" className={buttonClass('secondary')}>
              Browse prompts
            </Link>
          }
        >
          Tap the bookmark on any prompt to keep it here.
        </EmptyState>
      ) : isPending ? (
        <Loading label="Loading what you saved">
          <PromptGridSkeleton count={Math.min(ids.length, 10)} />
        </Loading>
      ) : isError ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load your saved prompts"
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          They&apos;re still saved. Check your connection and try again.
        </EmptyState>
      ) : prompts.length === 0 ? (
        <EmptyState icon={Bookmark} title="They're no longer here">
          The prompts you saved have been taken off the site.
        </EmptyState>
      ) : (
        <PromptGrid prompts={prompts} />
      )}
    </Page>
  )
}
