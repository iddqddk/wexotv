# WEXOTV

A responsive movie guide built for the WEXO code challenge: browse nine genres, open a movie page
with cast, director and trailer, search for films and series, and keep your own list in the browser.

> Independent demo, not an official WEXO service. No streaming, accounts, database or payments.
> Movie data and images: [TMDB](https://www.themoviedb.org). This product uses the TMDB API but is
> not endorsed or certified by TMDB.

## Quick start

Requires **Node.js 22.18+** and a TMDB account.
Tested with Node.js 22.18.0 and npm 10.2.4.

1. Get a token: on <https://www.themoviedb.org/settings/api>, copy the **API Read Access Token**
   (the long one, not the short "API Key").
2. Install and add the token locally:

   ```bash
   npm ci
   cp .env.example .env.local        # PowerShell: Copy-Item .env.example .env.local
   ```

   Open `.env.local` and paste the token after `TMDB_READ_ACCESS_TOKEN=` (no quotes).
3. Run it:

   ```bash
   npm run dev                       # http://localhost:3000
   ```

   Or as in production: `npm run build`, then `npm start`.

Run `npm run check` for linting, type checking, unit tests and a production build.
Run `npm run verify:tmdb` separately to test the live TMDB integration with your own token.

### Environment variable

| Name | Where | Value |
| --- | --- | --- |
| `TMDB_READ_ACCESS_TOKEN` | `.env.local` locally, secret env var on the host | TMDB "API Read Access Token" |

The token is only read on the server (`lib/tmdb.ts`, guarded by `server-only`). The browser only
talks to our own pages and `/api/search`, never to the TMDB API, so the token never reaches it.
It is never logged, and `.env.local` is git-ignored. `npm run build` does **not** need the token;
pages fetch at request time. Without a token the pages show a clear error instead of crashing.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / run it on any Node host |
| `npm test` | Unit tests (Vitest): Min liste rules, TMDB mapping and paging, genre mapping, count labels, search (incl. Enter only opening a current result), hero posters, poster motion |
| `npm run lint` | ESLint (Next.js config) |
| `npm run typecheck` | Generates route types, then `tsc --noEmit` |
| `npm run verify:tmdb` | Live check against TMDB (needs the token): every genre ID, TV matches, page limit, one real movie |
| `npm run check` | lint + typecheck + test + build |

## Key decisions

- Server-side TMDB requests keep the token private and let the app cache responses.
- Each front-page row shows up to 12 titles to keep browsing compact. Movie genre pages
  include the page number in the URL so readers can share a specific page of results.
- Movies and series use separate genre mappings because TMDB has no direct TV equivalent
  for some movie genres.
- Min liste uses `localStorage` so visitors can save titles in their browser without an account.
- Search, recommendations and theme switching are extras beyond the challenge requirements.

## How it was built

I built WEXOTV with three AI tools. I set the direction, made the decisions and approved each
step; the tools did the work I asked of them.

- **Claude Code** – I asked it to propose the language, framework and overall solution before
  any code was written, and to compare Vercel with self-hosting (the app stays host-neutral, see
  Deployment). It then wrote the architecture, code and unit tests, fixed bugs, ran browser
  checks in Chrome and made the commits.
- **ChatGPT (Astra)** – logo and image design, a review against the original challenge before
  delivery, README improvements and contrast fixes in the light theme.
- **Higgsfield** – generated the WEXOTV wordmark and the welcome image from prompts.

Security was checked repeatedly: the TMDB token is read only on the server, `.env.local` is
ignored by Git, and the browser bundle, build output and Git history were scanned to confirm the
token never appears in them.

Beyond the automated tests, I tested the site by hand on a 12.9-inch iPad and an iPhone 14 in
Safari.

## Architecture

Next.js 16 (App Router, TypeScript, Cache Components). No UI or state libraries.

```
app/
  page.tsx               Front page: welcome section, 9 movie rows, matching TV rows
  genre/[slug]/page.tsx  Genre page with shareable ?page=N pagination (24 titles per page)
  movie/[id]/page.tsx    Movie details via TitleDetails
  tv/[id]/page.tsx       Series details via TitleDetails
  my-list/page.tsx       Min liste (static shell, filled in the browser)
  api/search/route.ts    Search endpoint for the header search (calls TMDB on the server)
  layout.tsx             Header (menu, search, theme), footer with TMDB credit, fonts
  loading.tsx, error.tsx, not-found.tsx
components/              MovieCard, PosterImage, GenreRow, Pagination, MyListButton, HeaderSearch, ...
lib/
  tmdb.ts                The only file that calls TMDB (server-only, cached)
  tmdb-mappers.ts        Pure functions: raw TMDB JSON -> small UI types, paging, search ranking
  genres.ts              Genre mapping (movie + TV IDs)
  my-list.ts             Min liste rules (add/remove/no duplicates/parse storage)
  use-my-list.ts         React hook connecting those rules to localStorage
  search-view.ts         What the search window shows, and which result Enter may open
tests/                   Vitest unit tests
scripts/verify-tmdb.mjs  Live TMDB verification
```

### Data flow

1. A page (Server Component) calls a function in `lib/tmdb.ts`, e.g. `discoverGenrePage(28, 2)`.
2. `tmdb.ts` sends `GET https://api.themoviedb.org/3/discover/movie?with_genres=28&page=...`
   with `Authorization: Bearer <token>`, as in TMDB's Getting Started guide.
3. The answer is cached for an hour (`"use cache"` + `cacheLife("hours")`). 404s are cached too.
   Other HTTP failures and timeouts (10 seconds) are not.
4. `tmdb-mappers.ts` turns the raw JSON into small types (`MovieSummary`, `MovieDetails`, `Paged<T>`).
5. Every call returns `{ ok: true, data }` or `{ ok: false, reason }`
   (`missing_token`, `not_found`, `unavailable`), so pages always render a clear state instead of crashing.

The movie page requests credits, videos, images, release dates and translations together
using TMDB's `append_to_response`. Movie and series plots prefer Danish (`da-DK`). If unavailable,
the UI labels the English (`en-US`) fallback or shows a Danish message if both are missing.
Title and genre names still come from the main response.

Recommendations ("Lignende film") load in their own Suspense boundary; if they are empty or fail,
the row is left out and the rest of the page is unaffected.

### Search

The magnifier in the header (or Ctrl/⌘+K, or "/") opens a search window. Typing asks our own
`/api/search?q=...` (2–80 characters), which calls TMDB's `/search/multi` on the server and returns
up to 8 films and series. Titles that start with the query come first, then titles with a poster,
then popularity; people and adult titles are left out. Enter opens the first result, but only once
the answer to what is typed now has arrived, never a result left on screen from an earlier query.

### Genre mapping (`lib/genres.ts`)

TMDB has separate genre lists for movies and TV. All IDs below were verified against
`/genre/movie/list` and `/genre/tv/list` with `npm run verify:tmdb`.

| Genre | Movie ID | TV genre | Match |
| --- | --- | --- | --- |
| Action | 28 | Action & Adventure (10759) | umbrella category, labelled as such |
| Comedy | 35 | Comedy (35) | exact |
| Thriller | 53 | none | no TV genre exists |
| War | 10752 | War & Politics (10768) | umbrella category, labelled as such |
| Romance | 10749 | none | no TV genre exists (Soap is a different thing) |
| Drama | 18 | Drama (18) | exact |
| Crime | 80 | Crime (80) | exact |
| Documentary | 99 | Documentary (99) | exact |
| Horror | 27 | none | no TV genre exists |

Series are shown in their own section on the front page, marked "Serie", with their own count.
They are never added to the movie counts.

### Min liste

Stored in `localStorage` under `wexotv:my-list:v1` as `[{ id, kind, title, posterPath, year }]`
(older entries without `kind` are movies). Storing title and poster means the list page renders
without calling TMDB. Adding a title that is already saved is a no-op, and broken or duplicated
storage is cleaned up when read. The list belongs to one browser on one device. If the browser
refuses to store it, the button stays on "Gem" and an error is shown; it never reports a save
that didn't happen.

## TMDB limits (verified live)

- **Counts are capped.** `/discover` does not report exact totals above 20,000. Above that the UI
  shows "Over 20.000 film" instead of a false exact number.
- **Paging is capped.** TMDB serves at most page 500 of 20 titles, so at most 10,000 titles per
  genre can be browsed. Our genre pages show 24 titles each (two TMDB pages joined), so
  pagination stops at **page 417**, and the genre page says so. A page number past the last one
  shows "Den side findes ikke"; a missing or invalid number shows page 1.
- Rows and pages are sorted by popularity, with adult titles excluded. Counts use the same query.

Movies and series share a detail layout. Series use TMDB’s TV endpoints, first air date,
creators, seasons and episodes. The site starts in light mode; the header remembers a switch to dark under `wexotv:theme`.

## Motion

- The footer switch "Stop automatisk bevægelse" (off by default) covers WCAG 2.2.2 Pause, Stop,
  Hide: it stops the poster lanes in the welcome section, the muted trailer autoplay and the
  entrance effects. The choice is stored in localStorage and applied by a small script in
  `<head>` before first paint (`lib/motion-setting.ts`). The system's reduce-motion setting does
  the same.
- Opening reel on the front page (`components/IntroReel.tsx`, `lib/intro.ts`): the front page's
  own posters drift past in tilted strips (rows on wide screens, columns on tall ones), the
  WEXOTV wordmark is cut out of the velvet so the posters show through the letters, the letters
  are inked in with a glint, and the logo flies into the header as the lights come up. Then the
  welcome text rises in word by word. A script in `<head>` decides before first paint, so the
  page never flashes first. It plays on every load of the front page (moving around inside the
  site never replays it), and the footer link "Start intro" (`/?intro`) plays it again. Any
  click, key, scroll or "Spring over" ends it, and it never starts by itself with reduce motion
  or "Stop automatisk bevægelse". It plays on desktop only: every browser on iPhone and iPad
  runs on WebKit, which ran out of layer memory on the reel, also in a lighter cut. Touch
  screens and phone-sized windows get a short fade in from white instead, and the footer
  hides "Start intro" there.
- Clicking a poster lets it glide into place on the movie page, also on a slow first load (the
  poster waits for the page instead of giving up). On desktop the mouse can drag a poster row
  sideways; a short press still opens the film.

- Phones open trailers on demand in a full-screen dialog. The YouTube link stays available
  if embedding is blocked. Closing the dialog removes the player.

## Manual check

Open the site, choose a genre, open a movie, save it, reload, open Min liste, open the movie
from there and remove it. Then open a movie, pick one under "Lignende film" and press Back twice:
you land on the card you came from. Repeat with "Stop automatisk bevægelse" on. The unit tests do
not cover browser motion or physical device gestures.

## SEO and indexing

The pages are ready for search engines, but this demo deliberately stays out of them.

- Every movie, series and genre page sets its own title, meta description (the plot, cut at a
  whole word), canonical URL on `wexotv.oscardollas.dk` and Open Graph card with the backdrop,
  so a shared link shows the film. Genre pages from page 2 on get their own title and address.
- Pages are rendered on the server with `lang="da"`, one `<h1>` and plain links between pages.
- `ALLOW_INDEXING` in `lib/site.ts` is `false`, so every response carries
  `noindex, nofollow`: a `<meta name="robots">` tag and an `X-Robots-Tag` header, which also
  covers `/api/search`. There is deliberately no `robots.txt` block, because a crawler must be
  able to load a page to see `noindex`.
- For a real launch: set `ALLOW_INDEXING` to `true` and add `app/sitemap.ts`.

## Deliberate omissions

- No filters, accounts or server-side storage. Search is a quick title lookup, not a catalogue browser.
- No image optimisation on our server: TMDB already serves resized images from its CDN.

## Known limitations

- An unknown movie or genre shows the 404 page, but because pages are streamed the HTTP status is
  200 with `<meta name="robots" content="noindex">` (documented Next.js behaviour for streamed pages).
- The TMDB cache is in memory per server instance; it resets on restart or redeploy.
- Min liste does not sync between browsers or devices.
- `/api/search` has no rate limit of its own; on a public host, add one at the host.

## Brand assets

Committed in the repo. The site also works without them and then shows text and a dark colour field:

- `public/brand/wexotv-wordmark.png` – transparent red wordmark
- `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png` – the W from the wordmark in cream on a
  red circle (a red square for the Apple home-screen icon, which iOS rounds itself)
- `public/images/welcome-hero.webp` – welcome collage of fictional posters, shown only when
  TMDB posters for the welcome section are unavailable
- `public/images/welcome-hero-mobile.webp` – optional portrait crop for phones (not included)

The server checks for these files when it starts, so restart after adding or removing them.

## Deployment

Any host that runs Node.js 22.18+: `npm ci && npm run build && npm start` (port via `PORT`).
Set `TMDB_READ_ACCESS_TOKEN` as a secret environment variable on the host. No Vercel-specific code
is used, so Vercel works too.

## Credits

Data and images from [The Movie Database (TMDB)](https://www.themoviedb.org), shown with TMDB's
approved logo and the required notice in the "Kreditering" section of the footer on every page.
This product uses the TMDB API but is not endorsed or certified by TMDB.
