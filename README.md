# Brown Music Review

The website for [Brown Music Review](https://brownmusicreview.com), built with Next.js (App Router) and powered by [Cosmic CMS](https://www.cosmicjs.com/).

## Quick start

You'll need **Node 20+** and **npm**.

```bash
# 1. Clone
git clone https://github.com/fullstackatbrown/project-brown-music-review.git
cd project-brown-music-review

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
# Then open .env.local and fill in real Cosmic credentials.
# Get them from the BMR Cosmic dashboard (Bucket Settings → API Access)
# or ask the project owner.

# 4. Run the dev server
npm run dev
```

Open <http://localhost:3000>.

## Architecture

- **Framework:** Next.js 16 (App Router) + React 19, styled with Tailwind v4.
- **CMS:** Articles live in [Cosmic](https://www.cosmicjs.com/) under two object types:
  - `albumrates` — short-form rated reviews (markdown body)
  - `albumreview` — long-form features (rich-text/HTML body)
- **Data layer:** All Cosmic reads go through `lib/cosmic.ts`, wrapped in `unstable_cache` with a shared `cosmic-content` tag. The `/api/revalidate` route (POST with `?secret=COSMIC_WEBHOOK_SECRET`) busts the cache on demand — wire it as a Cosmic webhook for instant publishing updates in production.
- **Images:** Cover images served from Cosmic's imgix CDN. Articles without a Cosmic-uploaded cover fall back to `public/BMR STICKER.png`.

## Project layout

```
app/                  # Next.js App Router pages
  page.tsx            # Homepage (server component) → HomeClient
  reviews/[slug]/     # Individual article pages
  api/                # Route handlers (revalidate webhook, JSON endpoints)
  components/         # Shared UI used across pages
components/           # Reusable cross-route components
lib/
  cosmic.ts           # All Cosmic SDK reads + content normalization
  types.ts            # TypeScript types for Cosmic objects
public/               # Static assets (logos, BMR sticker fallback)
__tests__/            # Vitest tests
```

## Where the visual layout lives

Almost everything visual is in `.tsx` files under `app/`, styled with Tailwind
utility classes on the elements themselves (e.g. `text-2xl font-bold mb-4`).
Edit the class string on an element to change its size, spacing, or color.

| Want to change… | Edit |
|---|---|
| Homepage sections (hero, featured, "More From BMR") | `app/HomeClient.tsx` — the sizing knobs (`GRID_MAX`, carousel card width, etc.) are at the top of the file |
| A section page (Deep Dive, Narratives, Hot Topics, Opinions) | `app/<section>/<Section>Client.tsx` — all four share the same template |
| The article page | `app/reviews/[slug]/page.tsx` (layout) and `app/components/ArticleBody.tsx` (body typography) |
| Navbar / footer / email signup | `app/components/Navbar.tsx`, `Footer.tsx`, `EmailSignup.tsx` |
| About page copy and staff bios | `app/about/page.tsx` — bios are in the `TEAM` array at the top |
| Fonts and per-section accent colors | `app/globals.css` (`--font-sans`, `--accent-*`) and `app/layout.tsx` (Google font import) |
| Which Cosmic article belongs to which section | `lib/cosmic.ts` → `ARTICLE_CATEGORIES` |

The site uses exactly two typefaces — Helvetica Neue (`font-sans`, body) and
Playfair Display (`font-display`, bold-italic section headers). `__tests__/fonts.test.ts`
fails if a third one sneaks in.

Tailwind size scale cheat-sheet: `text-xs` 12px · `text-sm` 14px · `text-base` 16px ·
`text-lg` 18px · `text-xl` 20px · `text-2xl` 24px · `text-3xl` 30px · `text-4xl` 36px.
Spacing classes (`p-*`, `m-*`, `gap-*`) are in 4px steps (`p-4` = 16px).

## Environment variables

See `.env.example` for the full list. The minimum to boot the app:

| Variable | Required | Description |
|---|---|---|
| `COSMIC_BUCKET_SLUG` | yes | Cosmic bucket identifier |
| `COSMIC_READ_KEY` | yes | Read key from Cosmic bucket settings |
| `COSMIC_WEBHOOK_SECRET` | no | Secret used by `/api/revalidate` to authenticate webhooks |

Without the two required vars, the dev server will throw on the first article fetch.

## Useful commands

```bash
npm run dev       # Dev server with hot reload
npm run build     # Production build
npm run start     # Run the production build locally
npm run lint      # ESLint
npm run typecheck # TypeScript typecheck
npm test          # Run tests (vitest)
npm run audit:cosmic  # Live read-only health check of the Cosmic bucket vs. the code
```

`npm run audit:cosmic` lists every published article, flags missing fields
(writer, cover image, tagline), checks cover URLs resolve, and reports any slug
that is published in Cosmic but missing from `ARTICLE_CATEGORIES` (or vice
versa). Run it after adding articles in Cosmic.

## Deploying

Hosted on Vercel. Pushes to `main` trigger a deploy. Set the `COSMIC_*` env vars in the Vercel project settings (Project → Settings → Environment Variables).
