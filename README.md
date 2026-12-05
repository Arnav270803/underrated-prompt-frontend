# Underrated Prompts: frontend

The website for Underrated Prompts: share and discover creative AI prompts.

Built with Vite, React 19, TypeScript, Tailwind CSS v4, Motion, React Router and TanStack Query.
The backend lives in its own repository, `Underrated-prompt-backend`.

## Run it

```bash
npm install
npm run dev        # the in-browser demo: http://localhost:5173
npm run dev:live   # against the local backend (run `npm run dev` in the backend repo first)
```

```bash
npm run check      # TypeScript, then the tests
npm run typecheck  # TypeScript
npm test           # the theme's contrast, the finder, the taste, the visitor ID, what counts as seen and used, creators' passes, marks and photos, the detail pages, credits, skills, example images, deleting, loading (Node's own test runner, test/). ui.test.ts renders the app's real pages (test/support/app.ts); delete, detail and loading.test.ts click through them in a DOM (test/support/screen.ts, happy-dom); api.test.ts calls both clients
npm run build      # production build in dist/ (demo mode)
npm run build:live # production build against the local backend; `npm run preview:live` serves it
npm run brand      # redraws the icons and link-preview image in public/ from the mark (brand/README.md)
```

## Three ways to run

| Mode | Data | Sign-in | How |
|---|---|---|---|
| Demo | answered in the browser (`src/lib/api/mock/`), stored in `localStorage` | pretends to sign in with Google, as an admin | `npm run dev` |
| Local backend | the backend's files and API on port 8787, through Vite's proxy | a local sign-in dialog: any email, optionally as an admin | `npm run dev:live` (settings in `.env.live`) |
| AWS | the CDN's files and the API | Google through Cognito | build with the values in `.env.example` (put them in `.env.production.local`) |

`src/lib/api/index.ts` is the only file the UI imports for data. It loads either the live client
(`src/lib/api/live/`) or the demo, so only one of them is in a build.

With the live backend:

- Feeds, prompt pages, creator pages, skills and search come from the publisher's JSON files; counters come from
  one small stats file (skills have their own). Your own likes and copies show at once and stay until that file
  catches up.
- Example images (up to 4, of a prompt or a skill) are made in the browser in two sizes (WebP, or JPEG on Safari)
  and uploaded straight to storage through signed forms when you submit. A creator's photo is one 256 × 256 file,
  made and uploaded the same way.
- `src/contract/` is copied from the backend by its `npm run sync:contract`: the same schemas on both sides.
  Don't edit it here.

To reset the demo, clear this site's data in your browser (or run `localStorage.clear()` in the console).


## Search engines

`public/robots.txt` lets crawlers through, points them at `https://www.uprompt.in/sitemap.xml`, and keeps `/admin` and `/api` out.

To prove the site is yours in Google Search Console or Bing Webmaster Tools, do one of these, then deploy the frontend:

- Paste the HTML-tag token into `.env.local` (gitignored) as `VITE_GOOGLE_SITE_VERIFICATION` and/or `VITE_BING_SITE_VERIFICATION`. The tags appear in `index.html` only when a token is set. The backend's `npm run deploy -- frontend` writes `.env.production.local` but does not overwrite these keys, so `.env.local` is enough.
- Or drop the HTML verification file (for example `googleXXXXXXXX.html` or `BingSiteAuth.xml`) into `public/`.

## Where things are

| Path | What |
|---|---|
| `src/routes.tsx`, `src/pages/` | Which address is which page, and one file per page (Prompts, Trending, prompt detail, Saved, Skills, skill detail, Profile, Share, Admin…) |
| `src/components/prompt/` | Prompt cards and their previews (image, before/after, code, checklist, text). A card is quiet: its picture with two round buttons on its corner (copy, save), its title in the serif, and under a thin line who made it and its numbers, small (`stats.tsx`: a prompt's impressions, likes and copies on its card; impressions, people used and copies on its page; a skill's impressions and people used). The card's parts are shared with its skeleton (`PromptGridSkeleton.tsx`) and the skills' cards. The prompt page's parts: `PromptBox.tsx` (the prompt, with its blanks and what to do with it; the only place its text is on that page), `PagePictures.tsx`, `page-actions.tsx` (share, report) |
| `src/components/skill/`, `src/lib/skills.ts` | Skills: their cards, the parts of their page (what to know, how to install, the SKILL.md), and the list's filter and search, which run over the one file that has them all. The filter is in the address (`?type=&choice=1`) |
| `src/components/images/`, `src/lib/images.ts` | Example images: "+N" on a card, the large view (`Lightbox.tsx`: keys, swipes, focus), all of them in the review queue, and which one is the cover. A page's gallery is `components/prompt/PagePictures.tsx`, for skills too. Without images, cards and pages look as they did before there were any |
| `src/components/share/`, `src/pages/SharePage.tsx`, `ShareSkillPage.tsx` | The share forms, one for a prompt and one for a skill, and what both have in common. `ImageUploader.tsx` adds, describes, orders, replaces and removes images; the admin's editor (`components/admin/ImagesEditor.tsx`, for anything published) is the same one |
| `src/components/detail/`, `src/lib/titles.ts`, `serif.ts`, `src/assets/fonts/` | What a prompt's page and a skill's page are put together from: the way back with "⋯" beside it, the line above the title, the title (its size goes by its length), the rail with the small numbers and the actions, the sections, and the skeleton of all that. On a phone the picture comes first and the numbers come after the prompt (`column.ts`). The serif is for titles (these pages, the cards, the name on the home page and beside the mark): Instrument Serif with two characters changed (`brand/make-serif.py`), its italic for the one word "Prompts" (`brand/make-serif-italic.py`), and its licence |
| `src/components/detail/ProvenanceTag.tsx`, `src/lib/provenance.ts` | The provenance tag on a prompt's and a skill's page: a paper luggage tag that turns over. Front: the authors' GitHub faces (or initials) and "No. <id> · licence"; back: who wrote it, where it was published (file and commit), who curated or posted it and when, what differs, the source, the licence and its notice. Its look and its turn are in `src/index.css`; its typewriter is Courier Prime (`src/assets/fonts/`, OFL) |
| `src/components/credit/`, `src/lib/credit.ts` | Who made a prompt or a skill, when somebody else posted it: the name on its card, what a search finds, the admin's form. How a credit is put into words is in `src/contract/credit.ts` |
| `src/components/choice/`, `src/components/admin/ChoicePanel.tsx`, `curation.tsx` | Admin choice: the badge, the chip that shows only those (`?choice=1` on the home page reads the publisher's own list of them), and the admin's controls for the flag and the credits |
| `src/components/item/DeleteItem.tsx`, `src/components/ui/ConfirmDialog.tsx`, `src/lib/deleted.ts`, `src/lib/hooks/drop.ts` | Deleting a prompt or a skill for good: the button (on your profile, the admin's list) or the item of its page's "⋯" menu, the question before it, and what keeps it out of every list in this browser until the public files have caught up |
| `src/components/item/ItemMenu.tsx`, `src/components/ui/Menu.tsx` | "⋯" on a prompt's and a skill's page: what only some people do, in one menu (report it; delete what one posted; the admin's Admin choice, credit, images, taking it down, deleting it). `Menu.tsx` is the menu button itself (WAI-ARIA: arrows, Home/End, a letter, Esc and Tab; the focus back on "⋯" after a dialog) |
| `src/components/profile/` | The creator pass (front, back, the strap), the creator's card on a prompt's page, the photo or mark, and the dialog that crops and uploads a photo |
| `src/lib/prompt-page.ts` | What goes around the prompt on its page: its pictures, and the lists under it (more from its creator, from the creator's file; more like it, from its own) |
| `src/lib/avatar-mark.ts`, `badges.ts` | The mark drawn for a creator without a photo, made from the handle alone, and the badges' names, signs and what they take (the rules are in `src/contract/creator.ts`) |
| `src/lib/crop.ts`, `encode.ts`, `avatar-image.ts` | A photo: the square that's cut out, the quality it needs to stay under 50 KB, the file |
| `index.html`, `vite.boot.ts`, `src/lib/boot.ts`, `src/components/layout/TopProgress.tsx`, `src/lib/delayed.ts`, `busy.ts`, `src/components/skeletons.tsx`, `ui/skeleton.tsx` | Loading. The screen before the app (CSS alone, in `index.html`; it plays on every visit), the line across the top (only for what takes longer than 200 ms), and skeletons with the lines of the real thing. Where less motion is asked for, none of it moves. What plays as a page appears waits until the screen has gone (`afterBoot`) |
| `src/components/layout/`, `src/components/feed/` | Sidebar, top bar with the live/visitors counters (quiet; on a phone they are under the home page's name) and search (on a phone behind a sign, opening under the bar), the floating tab bar of phones and tablets. The home page's name and line (`feed/Hero.tsx`), the hand-drawn orange line under its "Prompts" (`feed/Squiggle.tsx`: it draws itself from the left a moment after the loading screen has gone, once a visit, and is simply there where less motion is asked for), the filter row and its chips (`feed/FilterBar.tsx`, `chips.ts`) |
| `src/lib/catalog.ts` | Editable lists: prompt types, "works with" tools, sort orders, limits |
| `src/lib/validation.ts` | Zod rules for the share forms and profiles |
| `src/lib/api/live/` | The client for the real backend: files, API calls, uploads, counters |
| `src/auth/` | Sign-in: Cognito (Google), the local dev sign-in, or the demo |
| `src/contract/` | Schemas and types copied from the backend repo |
| `src/lib/finder.ts`, `src/components/finder/` | The prompt finder: three questions that filter the Prompts grid over the feed files, in the browser. The answers are in the address (`?make=&tool=&time=`) |
| `src/lib/taste.ts`, `taste-art.ts`, `taste-card.ts`, `src/components/taste/` | Your taste on the Saved page, its picture and the image to share. Made from localStorage alone (`src/lib/hooks/local.ts`): no request, nothing leaves the browser |
| `src/index.css` | The Ember theme: every colour is a token here. `test/theme.test.ts` checks their contrast |
| `src/lib/visitor.ts`, `visitor-id.ts` | The browser's anonymous ID, which the Visitors counter counts once, ever: in localStorage, with a cookie (set by the server) as the fallback. A browser that keeps neither says so, and isn't counted |
| `src/lib/presence.ts` | The Visitors / Live heartbeat: one per browser per interval, shared by its tabs; reloads and clicks send nothing. It carries impressions and uses; a page that is hidden or closes sends the rest as a beacon |
| `src/lib/impressions.ts`, `dwell.ts`, `event-log.ts`, `metrics.ts` | Impressions (a card half on screen for a second) and uses (opened, copied, opened in an AI tool), each once per browser per prompt per day. For any published item (prompts and skills): `useImpression(id)` on its card, `recordUsed(id)` when it's used |
| `src/components/brand/` | The logo; `mark.ts` holds the mark every icon is drawn from |
| `brand/` | Brand notes and the script that draws the icons and link-preview image |
