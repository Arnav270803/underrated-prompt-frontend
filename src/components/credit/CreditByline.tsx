import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { Fragment, type ReactNode, useId, useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '@/components/profile/Avatar'
import { authorLabel, type CreditDetail, creditSource, licenseLabel } from '@/contract/credit'
import type { AuthorRef, CreatorPage } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { formatMonth, formatNumber } from '@/lib/format'

/** A link in a sentence. (On a touch screen it is taller than its line, without moving it.) */
const UNDERLINED =
  'font-medium text-fg underline decoration-accent/55 decoration-1 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent pointer-coarse:py-1.5'
const QUIET_LINK = 'group/link inline-flex items-center gap-[3px] whitespace-nowrap font-medium text-fg-2 transition-colors hover:text-fg'
const POSTER = 'font-semibold text-fg-2 transition-colors hover:text-fg pointer-coarse:py-1.5'

/**
 * Under the title of anything that somebody else made: who, where exactly it is from and under which licence, then two quieter
 * lines: what differs from the source, and who posted it here. What the licence asks to be kept with it (the copyright line,
 * the permission notice) is one click away, in full.
 *
 * On a phone the two lines stay together, and the links share a row under them. On anything wider it is all text that flows.
 */
export function CreditByline({ credit, author }: { credit: CreditDetail; author: AuthorRef }) {
  const { authors, sourceUrl, license, licenseUrl, changes, notice } = credit
  const source = creditSource(sourceUrl)
  const [open, setOpen] = useState(false)
  const noticeId = useId()
  const from = source?.path || changes
  return (
    <div role="group" aria-label="Credit" className="mt-[18px] flex flex-wrap items-baseline justify-between gap-x-5 text-[13.5px] leading-[1.6] text-muted sm:mt-[30px] sm:block sm:leading-[1.8]">
      <p className="basis-full text-[15.5px] leading-[1.75] text-fg-2 sm:text-[16px] sm:leading-[1.6]">
        Originally by{' '}
        {authors.map((person, i) => (
          <Fragment key={`${person.name}-${i}`}>
            {i > 0 && (i === authors.length - 1 ? ' and ' : ', ')}
            <Outside href={person.url} className={UNDERLINED}>
              {authorLabel(person)}
            </Outside>
          </Fragment>
        ))}
        {source && (
          <>
            <Dot />
            <Outside href={sourceUrl} className={UNDERLINED}>
              {source.repo ? <Repo name={source.repo} /> : source.site}
            </Outside>
            {source.repo && <span className="whitespace-nowrap"> on {source.site}</span>}
          </>
        )}
        {license && (
          <>
            <Dot />
            <Outside href={licenseUrl} className={cn(UNDERLINED, 'whitespace-nowrap')}>
              {licenseLabel(license)}
            </Outside>
          </>
        )}
      </p>

      {from && (
        <p className="min-w-0 break-words max-sm:mt-1.5 max-sm:basis-full max-sm:text-balance sm:mr-[18px] sm:inline">
          {source?.path && (
            <>
              From{' '}
              <Outside href={sourceUrl} className="group/file pointer-coarse:py-1.5">
                <code className="break-all font-mono text-[12.5px] text-fg-2 transition-colors group-hover/file:text-accent">{source.path}</code>
              </Outside>
              {source.ref && <> at {source.ref}</>}.{' '}
            </>
          )}
          {changes}
        </p>
      )}
      {(sourceUrl || licenseUrl) && (
        <p className="flex gap-5 max-sm:order-2 sm:inline">
          {sourceUrl && <QuietLink href={sourceUrl}>View the source</QuietLink>}
          {licenseUrl && <QuietLink href={licenseUrl}>Licence</QuietLink>}
        </p>
      )}

      {/* The next line. */}
      <span aria-hidden className="hidden sm:block" />
      <p className="max-sm:mt-0.5 max-sm:basis-full sm:mr-[18px] sm:inline">
        Posted by{' '}
        <Link to={`/u/${author.handle}`} className={POSTER}>
          {author.displayName}
        </Link>{' '}
        @{author.handle}
      </p>
      {notice && (
        <>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={noticeId}
            onClick={() => setOpen(!open)}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md font-medium text-fg-2 transition-colors hover:text-fg max-sm:order-2 max-sm:min-h-11"
          >
            Licence notice
            <ChevronDown className={cn('size-3.5 text-faint transition-transform duration-200', open && 'rotate-180')} aria-hidden />
          </button>
          {/* (Always in the page: it has to be kept with what it is about.) */}
          <div
            id={noticeId}
            hidden={!open}
            role="group"
            aria-label="Licence notice"
            tabIndex={0}
            className="mb-1 mt-2.5 max-h-[232px] basis-full overflow-y-auto whitespace-pre-wrap break-words border-l border-line-3 pl-[18px] font-mono text-[12px] leading-[1.65] text-muted max-sm:order-3"
          >
            {notice}
          </div>
        </>
      )}
    </div>
  )
}

/** Under the title of a creator's own: who, and what else is known about them. Their pass is further down the page. */
export function CreatorByline({ author, page }: { author: AuthorRef; page: CreatorPage | undefined }) {
  const name = page?.profile.displayName ?? author.displayName
  const facts = page && [page.totals.prompts > 0 && `${formatNumber(page.totals.prompts)} ${page.totals.prompts === 1 ? 'prompt' : 'prompts'}`, `here since ${formatMonth(page.profile.joinedAt)}`].filter(Boolean)
  return (
    <div className="mt-[18px] flex items-center gap-3 max-sm:mb-5 sm:mt-[26px]">
      <Avatar handle={author.handle} src={page ? page.profile.avatarUrl : author.avatarUrl} size={34} />
      <p className="min-w-0 text-[15.5px] leading-[1.45] text-fg-2 sm:text-[16px]">
        By{' '}
        <Link to={`/u/${author.handle}`} className={UNDERLINED}>
          {name}
        </Link>
        <span className="block text-[13.5px] text-muted">
          @{author.handle}
          {facts && ` · ${facts.join(' · ')}`}
        </span>
      </p>
    </div>
  )
}

const Dot = () => (
  <span aria-hidden className="mx-[5px] text-faint">
    {' · '}
  </span>
)

/** "owner/name" breaks after the slash and nowhere else, unless a part of it is too long for a phone's line. */
function Repo({ name }: { name: string }) {
  const slash = name.indexOf('/') + 1
  const [owner, repo] = [name.slice(0, slash), name.slice(slash)]
  return (
    <span className={Math.max(owner.length, repo.length) <= 28 ? 'whitespace-nowrap' : undefined}>
      {owner}
      <wbr className="whitespace-normal" />
      {repo}
    </span>
  )
}

function QuietLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn(QUIET_LINK, 'max-sm:min-h-11 sm:mr-[18px]')}>
      {children}
      <ArrowUpRight className="size-3.5 text-faint transition-[color,transform] group-hover/link:-translate-y-px group-hover/link:translate-x-px group-hover/link:text-accent" aria-hidden />
    </a>
  )
}

/** A link off the site. Without an address: just the text. */
function Outside({ href, className, children }: { href: string | undefined; className: string; children: ReactNode }) {
  if (!href) return children
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  )
}
