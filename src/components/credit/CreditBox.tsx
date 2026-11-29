import { ArrowUpRight, ChevronRight, Feather, Scale } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Avatar } from '@/components/profile/Avatar'
import { buttonClass } from '@/components/ui/Button'
import { authorLabel, type CreditDetail, creditSource, licenseLabel } from '@/contract/credit'
import type { AuthorRef } from '@/lib/api/types'
import { cn } from '@/lib/cn'

/**
 * Who made it, where exactly it is from, and under which licence: on the page of anything that somebody else made. What
 * the licence asks to be kept with it (the copyright line, the permission notice) is one click away, in full.
 */
export function CreditBox({ credit, author, className }: { credit: CreditDetail; author: AuthorRef; className?: string }) {
  const { authors, sourceUrl, license, licenseUrl, changes, notice } = credit
  const source = creditSource(sourceUrl)
  return (
    <section
      aria-labelledby="credit"
      className={cn('overflow-hidden rounded-[20px] border border-accent/25 bg-linear-to-b from-raised to-card', className)}
    >
      <div className="p-5 sm:flex sm:gap-5 sm:p-6">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[22%] border border-accent/25 bg-accent/[0.08] text-accent max-sm:mb-3.5">
          <Feather className="size-5" strokeWidth={1.9} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="credit" className="break-words text-[17px] font-semibold leading-[1.45] tracking-[-0.01em] sm:text-[18px]">
            Originally by{' '}
            {authors.map((person, i) => (
              <Fragment key={`${person.name}-${i}`}>
                {i > 0 && (i === authors.length - 1 ? ' and ' : ', ')}
                <Outside href={person.url}>{authorLabel(person)}</Outside>
              </Fragment>
            ))}
            {source && (
              <>
                {source.repo && (
                  <>
                    {' '}
                    in <Outside href={sourceUrl}>{source.repo}</Outside>
                  </>
                )}{' '}
                on {source.repo ? source.site : <Outside href={sourceUrl}>{source.site}</Outside>}
              </>
            )}
            {license && (
              <>
                ,{' '}
                <span className="whitespace-nowrap">
                  <Outside href={licenseUrl}>{licenseLabel(license)}</Outside>
                </span>
              </>
            )}
          </h2>
          {(source?.path || changes) && (
            <p className="mt-1.5 break-words text-[13.5px] leading-relaxed text-muted">
              {source?.path && (
                <>
                  From <code className="break-all font-mono text-[12.5px] text-fg-2">{source.path}</code>
                  {source.ref && <> at {source.ref}</>}.{' '}
                </>
              )}
              {changes}
            </p>
          )}
          {(sourceUrl || licenseUrl) && (
            <p className="mt-4 flex flex-wrap gap-2">
              {sourceUrl && (
                <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'sm')}>
                  View the source
                  <ArrowUpRight className="size-3.5 text-muted" aria-hidden />
                </a>
              )}
              {licenseUrl && (
                <a href={licenseUrl} target="_blank" rel="noopener noreferrer" className={buttonClass('outline', 'sm')}>
                  <Scale className="size-3.5 text-muted" aria-hidden />
                  Licence
                </a>
              )}
            </p>
          )}
        </div>
      </div>

      {notice && (
        <details className="group border-t border-line">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-5 py-2 text-[13.5px] font-medium text-fg-2 transition-colors hover:text-fg sm:px-6 [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 text-muted transition-transform duration-200 group-open:rotate-90" aria-hidden />
            Licence notice
          </summary>
          <div
            role="group"
            aria-label="Licence notice"
            tabIndex={0}
            className="mx-5 mb-5 max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-inset px-4 py-3 font-mono text-[12px] leading-relaxed text-fg-2 sm:mx-6"
          >
            {notice}
          </div>
        </details>
      )}

      <p className="flex min-h-11 items-center gap-2.5 border-t border-line px-5 py-2 text-[13px] text-muted sm:px-6">
        <Avatar handle={author.handle} src={author.avatarUrl} size={22} />
        <span className="min-w-0 truncate">
          Posted by{' '}
          <Link to={`/u/${author.handle}`} className="font-semibold text-fg-2 transition-colors hover:text-fg">
            {author.displayName}
          </Link>{' '}
          @{author.handle}
        </span>
      </p>
    </section>
  )
}

/** A link off the site, in running text. Without an address: just the text. */
function Outside({ href, children }: { href: string | undefined; children: ReactNode }) {
  if (!href) return children
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline decoration-accent/50 decoration-[1.5px] underline-offset-[4px] transition-colors hover:text-accent hover:decoration-accent"
    >
      {children}
    </a>
  )
}
