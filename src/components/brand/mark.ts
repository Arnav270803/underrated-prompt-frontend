/**
 * The Underrated Prompts mark: "uP", the initials, which also read as "up". The u starts low, its top cut on a
 * rising diagonal; the P stands tallest, because the best prompts rise to the top.
 *
 * Drawn on a 40×40 grid. The app's logo (Logo.tsx) and every icon file (`npm run brand`) come from these values;
 * brand/README.md has the construction and usage notes.
 */
export const MARK = {
  /** The tile (the accent orange) and the glyph on it (the accent ink). */
  tile: '#F97424',
  ink: '#1C0E04',
  /** The tile's corner radius on the 40×40 grid. */
  radius: 10,
  /** The glyph as one filled outline, and the box around it (as an SVG viewBox: x y width height). */
  glyph:
    'M8.12 20.11L12.96 16.5V24.02A2.31 2.31 0 0 0 15.27 26.34A2.31 2.31 0 0 0 17.58 24.02V11.04A2.42 2.42 0 0 1 20 8.62H24.4A7.48 7.48 0 0 1 31.88 16.11A7.48 7.48 0 0 1 24.4 23.58H22.42V24.02A7.15 7.15 0 0 1 15.27 31.17A7.15 7.15 0 0 1 8.12 24.02ZM22.42 13.46V18.74H24.4A2.64 2.64 0 0 0 27.04 16.11A2.64 2.64 0 0 0 24.4 13.46Z',
  glyphBox: '8.12 8.62 23.76 22.55',
} as const
