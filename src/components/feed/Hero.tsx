import { LiveCounters } from '@/components/layout/LiveCounters'
import { Squiggle } from './Squiggle'

/** The one line under the name. */
export const TAGLINE = 'Quietly brilliant prompts, collected.'

/**
 * The top of the home page: room above, the name large in the serif with "Prompts" in orange italic (underlined by hand in
 * orange, `Squiggle`), one line of text under it, and room again before the chips and the cards. `heading`: it is the
 * page's heading (nothing filters the grid). On a phone the counters of who is here are under it: its bar has no room for
 * them.
 */
export function Hero({ heading }: { heading: boolean }) {
  const Name = heading ? 'h1' : 'p'
  return (
    <header className="px-1 pb-8 pt-6 sm:pb-14 sm:pt-16 lg:pb-16 lg:pt-20">
      <Name className="font-serif text-[clamp(3rem,13.5vw,4.5rem)] font-normal leading-[0.94] tracking-[-0.02em] text-balance text-fg sm:text-[88px] lg:text-[104px] xl:text-[120px]">
        {/* (No break inside the word: the mark its line hangs from stays with the "P".) */}
        Underrated{' '}
        <span className="italic text-accent whitespace-nowrap">
          <Squiggle />
          Prompts
        </span>
      </Name>
      <p className="mt-3.5 text-[16px] leading-snug text-fg-2 sm:mt-5 sm:text-[19px]">{TAGLINE}</p>
      <LiveCounters className="mt-5 sm:hidden" />
    </header>
  )
}
