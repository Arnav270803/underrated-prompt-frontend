# Brand

## The mark

**uP**: the initials of Underrated Prompts, which also read as "up". The u starts low, its top cut on a rising
diagonal; the P stands tallest. It is the site's promise in one shape: the best prompts rise to the top.

- **Grid:** 40×40, an orange tile with corner radius 10.
- **Glyph:** one round stroke 4.4 wide. The u (arm at x 12, bowl radius 4.3) runs into the P's stem (x 20.6); the
  P's bowl is 4 wide plus a radius of 4.6. Scaled 1.1 and set a touch below the middle, where it looks centred.
- **Cut:** the u's top is cut at 36.7°, the angle from the top of the u to the top of the P.
- It is outlined into one filled path in `src/components/brand/mark.ts`, the single source for the app's logo and
  every icon file.

## Colours and type

| Use | Hex | Token in `src/index.css` |
|---|---|---|
| Tile, accent | `#F97424` | `--color-accent` |
| Glyph on the tile | `#1C0E04` | `--color-accent-ink` |
| Page | `#120C08` | `--color-ink` |
| Text | `#F6F1EA` | `--color-fg` |

The tile and the glyph never change with the theme. The page and text colours are the Ember theme (November 2026);
`npm run brand` reads them from `src/index.css` for the link-preview image, and `npm test` checks every text colour's
contrast.

The wordmark is Inter Bold (the site's font) as live text: `Wordmark` in `src/components/brand/Logo.tsx`.

A second font, **Instrument Serif**, is for the detail pages alone (their titles, section headings and numbers) and, as
outlines, for the name on the loading screen (`index.html`). `make-serif.py` makes our file of it: Latin, without hinting,
with a figure 1 that can't be taken for an l and a hyphen that isn't a dash. It is under the SIL Open Font License
(`src/assets/fonts/OFL.txt`).

## Using it

- The ink glyph on the orange tile, everywhere. On a dark background the glyph alone may be orange, as on
  `og-image.png`. No other colours, outlines, shadows, gradients or rotation.
- Smallest size 16 px. Keep a quarter of the tile's width clear around it.

## Files

`npm run brand` redraws these in `public/` from `mark.ts` (it needs Edge or Chrome; set `BROWSER` if it can't find one):

| File | For |
|---|---|
| `favicon.svg` | Browser tabs |
| `favicon.ico` | 16, 32 and 48 px, for older browsers and tools that ask for `/favicon.ico` |
| `apple-touch-icon.png` | iOS home screen, 180 px, square (iOS rounds the corners) |
| `icon-192.png`, `icon-512.png` | Android, through `site.webmanifest` |
| `icon-maskable-512.png` | Android adaptive icons: square, the glyph inside the safe circle |
| `og-image.png` | The site's link preview, 1200×630 (prompt pages get their own from the publisher) |

`index.html` links them; the absolute `og:image` and `og:url` tags are added at build time from `VITE_SITE_URL`
(see `vite.config.ts`), which the backend's `npm run deploy -- frontend` sets.

## Directions considered (November 2026)

From Awwwards (Sites of the Day, logo and branding inspiration), the LogoLounge 2026 trend report and recent
community rebrands such as Koto's Stack Overflow:

1. **uP monogram** (chosen): initials that say "up"; a rising silhouette, legible at 16 px, ownable.
2. **Rising caret:** the prompt chevron turned up into an upvote over a cursor. Simple, but reads as "upload".
3. **Under-line wordmark:** "underrated" on a thick underline with one slanted letter. Typographic, but no icon.
4. **Rising spark:** a star half under a horizon line. Clear story, but sparkles are every AI product's mark.
5. **Quote lift:** quotation marks stacked into an upward chevron. Weak at small sizes.

The old mark, an orange tile with a knot, came from the first reference design and didn't say anything about the site.
