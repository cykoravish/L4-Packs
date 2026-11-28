# L4Packs — Project Context & Plan

> Read this first in every new session. It holds the client requirements, agreed scope, decisions, and build order.
> **Talk to the developer (Ravish) in Hinglish.** Code, comments and docs stay in English.

## 1. What we're building

A full rebuild (from scratch) of the **L4 Scenepack / L4Packs** website — currently live at https://www.l4xyvs.com/.

The platform gives **video editors** free downloadable **scenepacks** and **clip packs** from:
- Anime
- Hollywood movies
- TV series
- Games

Users browse sources (a movie / anime / series / game), search for characters, and download packs easily.

- **Client:** Vishesh ("L A X Y" on Discord). Instagram: https://www.instagram.com/l4scenepacks/
- **Developer:** Ravish (long-term collaborator; client wants Ravish to handle all future development too).

## 2. Design direction

References (do NOT copy either one exactly — combine the best of both into something unique):
- https://editpacks.org/ — take the **clean layout and overall structure**. The client is an uploader there and can show us their uploader/admin interface as a reference for the upload flow.
- https://www.alphaaudios.xyz/ — take the **glassy design, smooth animations and premium feel**.

Rules:
- Clean **dark theme**, subtle **glass effects** (backdrop blur, soft borders), smooth animations, simple typography, premium modern look.
- Movie/series/anime/game cards use the **original vertical poster aspect ratio (2:3)** with consistent sizing.
- Layout must be clean and easy to navigate.
- **Fully responsive** (mobile + desktop), good performance, fast loading — optimise images, avoid heavy animation libraries where CSS will do.

### Design system (first set 27 Nov 2026, revised 28 Nov after client review — reuse on every page)
- **Client review round 1 (27 Nov):** only vertical 2:3 cards (no horizontal cards), one consistent poster size, use the **full screen width**, categories organised like editpacks (icon "Browse" tiles + one row per category), and a less common palette than black + purple.
- **Feel (Ravish's feedback, 27 Nov): calm and clean, not loud.** Keep sizes small (section titles ~1.5rem, hero title ~4rem max, compact buttons h-9…h-11), subtle hover (border brighten + ≤3% image zoom, no lift/glow), minimal glows, nothing overlapping. Navbar must be near-opaque when scrolled.
- **Layout:** full width. `shell` utility = page container (side padding `--gutter`: 16 → 24 → 40 → 56px, capped at `--shell-max` 2400px). Horizontal rows bleed to the screen edge with `rail-pad`. Do **not** use `max-w-6xl` centered columns.
- **Cards:** every card is 2:3 and uses `w-(--poster-w)` (`clamp(132px, 9vw + 60px, 252px)`) + `POSTER_SIZES` for `next/image`. `PosterCard` = source/title, `PackCard` = character pack (uses `pack.image`, a portrait).
- **Name/logo:** "L4PACKS" text wordmark + gradient "L4" tile (`src/components/ui/logo.tsx`) — temporary until client sends a logo.
- **Colors (final, client picked 28 Nov):** **Lime**: electric chartreuse accent (`accent-400 #c3ef2e`) on neutral graphite (`ink-950 #09090a`). Ember and Gold were rejected and the preview palette switcher was removed. Values are CSS variables in `globals.css` `:root`, mapped to Tailwind via `@theme inline`. Use `accent-*`, `ink-*`, `bg-accent-gradient`, and **`text-on-accent`** for text on accent fills (lime is light, so never `text-white` on accent).
- **Fonts:** Bricolage Grotesque (display, `font-display`, 800), Geist (body), Geist Mono (labels/stats, `eyebrow` utility = mono uppercase tracked label).
- **Utilities:** `shell`, `rail-pad`, `glass`, `glass-strong` (**solid** — for anything floating over content: pills, menus, dropdowns, palette. Ravish flagged see-through panels as unreadable; also a `backdrop-blur` nested inside another blurred element doesn't blur at all), `text-ghost` (faint filled display text — do NOT use `-webkit-text-stroke` outlines, the variable font shows overlapping contours), `grain`, `no-scrollbar`, `.shine` (button sweep).
- **Building blocks:** `PosterCard`, `PackCard`, `Rail` (full-width snap row: heading + optional actions + arrows + "View all"), `SectionHeading` (accent bar + title + mono `meta` count), `Browse` (category + quick-link icon tiles with search — reuse on category pages with the active tile highlighted), `Reveal` (scroll fade-up), badges (`StatusBadge`, `TypeBadge`, `QualityChip`), `SearchPalette` (Ctrl/Cmd+K, `/`, or `openSearch(query)` from `lib/utils`).
- **Homepage order:** Hero → Browse → Top 10 trending → New this week → Latest packs (tabs) → Anime → Movies → Request strip → TV Series → Games → Tools strip → Footer.
- **Page structure** (Phase A, modelled on editpacks):
  - Every public page lives in `src/app/(site)/`, whose layout wraps it in `SiteShell` (navbar, footer, floating request, search palette). The root `app/not-found.tsx` renders `SiteShell` itself.
  - **Category page** `/[category]`: Hero (top 5 of the category) → `Browse` (active tile) → `TitleGrid` (H1 + scoped search, "New this week" row, sort chips, `poster-grid`, Load more).
  - **Source page** `/source/[slug]`: faded backdrop → sticky `TitleAside` (poster + details) → `PackBrowser` (search, Type/Season/Character chips, packs grouped by character with `#c-<slug>` anchors, `PackRow` list) → "More …" row.
  - **Pack page** `/pack/[id]`: same aside (pack details) → title + tags → `PreviewPlayer` → `PackActions` (Download + Copy link) → "More {character}" rows. Download and preview are honest demos until R2 is connected.
  - **Other pages:**
    - `/search?q=`: `SearchResults`, with tabs All / Titles / Characters / Packs.
    - `/request`: `RequestForm` (prefilled from `?q=`) + `RequestBoard` (votes, status filter).
    - `/tools`: coming-soon page.
    - `/trending` and `/new`: both reuse `TitleGrid`.
    - `/packs?type=`: `PackGrid` of 2:3 `PackCard`s.
  - Pack lists use `PackRow`, not cards.
  - Shared search logic is in `src/lib/search.ts`.
  - The URL-reading pages (`/packs`, `/search`, `/request` form) wrap their client parts in `<Suspense>` with a `Skeleton` / `PosterGridSkeleton` fallback.
  - Pack pages prerender only the curated packs + one pack per title. The rest render on first visit, which keeps the build under a minute.
- **Next 16 + Cache Components gotchas:**
  - Dynamic routes need `generateStaticParams` and `notFound()` for unknown params, because `dynamicParams` isn't allowed. An unknown param shows the 404 UI with `noindex`, but returns HTTP 200 because the response is streamed. Revisit in Phase E.
  - Wrap anything that uses `useSearchParams` in `<Suspense>`.
  - Run `npx next typegen` before `tsc` after adding routes (`PageProps<"/route">` types).
- Hero gotcha: keep decorative glows away from the hero's bottom edge, otherwise `overflow-hidden` clips them into a visible line.
- **Mock data:** `src/lib/mock-data.ts` (real titles; images from TMDB / AniList / Steam, allowed in `next.config.ts` `remotePatterns`). TMDB credit is in the footer.
- Dev gotcha: a long-running `next dev` can keep serving stale CSS after `globals.css` changes. New `@utility` classes and even plain classes can go missing. On 28 Nov `poster-grid` was missing, so every grid card rendered full-width and blurry. **Restart `next dev` after editing `globals.css`**, and verify CSS with a production build (`next build && next start`). Prefer plain classes in `@layer components` for multi-rule layout helpers (`poster-grid` is one).

## 3. Scope (agreed for ₹10k, initial build)

Client confirmed ₹10k covers the **complete main website**: frontend, backend, admin panel, upload system, and all essential features — **except Tools**.

### Public site
- Home page
- Browse by category (Anime / Movies / TV Series / Games)
- Source page (one title → its characters and packs)
- Character / pack listing and pack detail page
- Search (sources + characters + packs)
- Download flow (files served from Cloudflare R2)
- Pack requests (users request packs; admin manages them) — see open questions
- **Tools section → "Coming soon" placeholder only**

### Admin panel (private, single owner)
- **No public creators page, no separate creator dashboard.**
- One private admin panel fully controlled by the owner (Vishesh).
- Manage everything: uploads, sources, categories, users, permissions, requests, other site content.
- Owner can manually give helpers access with **granular permissions**, e.g.:
  - upload only scenepacks, or only clip packs
  - can / cannot edit, delete, or manage specific content
- **Nobody gets full admin unless the owner explicitly grants it.**

### Out of scope for now
- Tools (placeholder only)
- Anything not listed above → future phases (paid separately / as agreed)

## 4. Tech stack (decided 28 Nov 2026)

Already in repo:
- Next.js 16 (App Router, `src/app`), React 19, TypeScript
- Tailwind CSS v4 (via `@tailwindcss/turbopack`)
- `next.config.ts`: `cacheComponents`, `partialPrefetching`, `reactCompiler` enabled

Goal: **lowest monthly cost without hurting performance.**
| Need | Decision | Why |
|---|---|---|
| Database | **Neon Postgres** (managed; free tier to start; use the *pooled* connection URL) | Same Postgres as a self-hosted server, but no backups/ops. Supabase free tier pauses after a week idle |
| DB access | **`pg` (node-postgres) + raw parameterized SQL — no ORM** | Ravish's company uses this (SDS HR portal pattern) and he wants to learn Postgres. Explain the SQL as we write it |
| Migrations | Numbered plain `.sql` files + tiny `migrate.ts` runner with a `_migrations` table | Same as the HR portal; one tool, schema visible in git |
| File storage | **Cloudflare R2**: private `files` bucket (pack zips) + public `media` bucket (posters/previews, custom domain) | No egress fees. 10 GB free, then ~$0.015/GB-month |
| Uploads | Presigned **multipart** uploads browser → R2, with Uppy (`@uppy/aws-s3`) in the admin only | 1–7 GB files never pass through our server; resumable, with progress |
| Downloads | `/api/download/[id]` → count +1 → 302 to a ~5-min presigned GET URL | Prevents hotlinking, enables download counts |
| Images | Resize posters with `sharp` at upload (2–3 sizes) → R2 `media`; `next/image` custom loader | Avoids Vercel image-optimisation quotas |
| Auth | **Better Auth** (owner + staff only; Discord and/or email login), using the same `pg` Pool; its tables go into our `.sql` migrations | Free, self-hosted, secure; no hand-rolled JWT code |
| Permissions | Own model: `role` (owner/staff) + `permissions text[]` flags; `can(user, "pack.delete")` checked in every server action | Exactly the granular control the client asked for |
| Search | Postgres full-text + `pg_trgm` (typo-tolerant) | No paid search service |
| Metadata import | TMDB (movies/series), AniList (anime), SteamGridDB (game 2:3 posters) — or manual | Saves admin time; must credit TMDB |
| Caching | Next 16 `'use cache'` + `cacheTag` / `revalidateTag` on admin writes | Public pages stay static-fast |
| Spam/abuse | Cloudflare Turnstile + rate limiting on request form and downloads | Free |
| Hosting | **Vercel** during development; at launch Vercel Pro ($20) or Cloudflare via OpenNext ($5) if the site is monetised (Hobby is non-commercial) | Keep code portable — no Vercel-only APIs |

**Raw SQL rules:**
- Always use `$1, $2` params; never interpolate values into SQL.
- Never use `SELECT *`; list the columns.
- All SQL lives in `src/db/queries/*.ts` (`import "server-only"`), with hand-written row types in `src/db/types.ts`.
- Wrap multi-step writes in `withTransaction()`.
- Use `COUNT(*) OVER()` for paginated totals.

**Layout:** `src/db/{pool.ts, migrate.ts, seed.ts, migrations/, queries/, types.ts}`.

Rough monthly cost after setup: near ₹0 at the start (free tiers) + domain (~₹800–1000/yr). It grows mainly with R2 storage.

## 5. Data model (draft — finalise in Phase B)

- **categories**: anime | movies | series | games (admin-editable list)
- **sources**: title, slug, category, year, description, poster/backdrop keys, tmdb/anilist id, status (new/working/remaking), featured, published
- **characters**: name, slug, image, belongs to a source
- **packs**: type (`scenepack` | `clippack`), source, character, quality (1080p/2K/4K/REMUX), season label ("S1 EP2", "S2", "Chapter 3"; none for films), audio (dub/sub, anime only), duration, clips, size, credit (who cut it), description, R2 file key, preview clip, status (draft/published), uploaded_by, timestamps. These fields come from the editpacks pack rows.
- **pack_downloads**: pack + day + count (daily totals → "Top 10 this week")
- **requests**: what was requested, requester, votes, status (open / in progress / done / rejected), linked pack
- **users / sessions / accounts**: Better Auth tables + `role` (owner/staff) + `permissions text[]`
- **Permission flags**, e.g. `pack.upload.scenepack`, `pack.upload.clippack`, `pack.edit.own`, `pack.edit.any`, `pack.delete`, `source.manage`, `request.manage`, `user.manage`, `admin.full`
- **audit_log**: who did what (owner can see helper activity)
- **homepage**: hero slides and featured order (admin-managed site content)

## 6. Build order

1. **Home page (frontend only, mock data)** ✅ APPROVED 28 Nov 2026. v1 was shown on 27 Nov and changes were requested. v2 (vertical cards, full width, editpacks-style Browse) was approved and the client picked the Lime palette. He said "we can move forward with the main development".
   - Navbar (logo, Browse, Categories, Search, Tools "soon", Request)
   - Hero with search bar + glassy, animated background
   - Category tiles (Anime / Movies / Series / Games)
   - Trending / latest sources rows with 2:3 poster cards
   - Latest packs section
   - Tools "coming soon" teaser
   - Footer (Instagram, links)
   - Deploy a preview link for the client
2. Design system ✅ (done with the homepage; add skeleton loaders as pages need them)

Main development phases (agreed 28 Nov). Ask the client each phase's question only when we get there:
| Phase | Work | Ask the client then |
|---|---|---|
| **A** ✅ 28 Nov | Public pages with mock data: category, source, pack detail, search, request, Tools "coming soon", /trending, /new, /packs, 404. Pending: client review | — (design already approved) |
| **B** ← NEXT | Backend foundation: Neon + `pg` + `.sql` migrations, seed from mock data, R2 buckets, env | Packs as files (zip/mp4) or Drive/Mega links? |
| **C** | Auth + permissions (Better Auth, owner bootstrap, staff invites) | Staff login via Discord or email? Do visitors need accounts? |
| **D** | Admin panel: dashboard, sources (TMDB/AniList import) + characters, pack upload, requests, staff & permissions, homepage content | Editpacks admin walkthrough (client offered) |
| **E** | Wire public pages to the DB: downloads, search, caching, SEO (metadata, sitemap, OG images) | Requests via site form, Discord, or both? |
| **F** | Launch: migrate old content, domain, production deploy | Old content size/location, domain, logo, final name, monetisation |

## 7. Open questions (ask the client)

- Do normal visitors need **accounts** (login, favorites, request history), or is the public site fully anonymous?
- How do **pack requests** work — form on the site, Discord, or both?
- **Existing content**: how many packs on l4xyvs.com, rough total size, and where are files stored now? Do we migrate?
- Are packs stored directly as files (zip / mp4), or as external links (Drive / Mega)?
- **Monetisation**: ads, link shorteners, or none? (Affects hosting choice.)
- Brand assets: logo, preferred colors/fonts, final name (**L4Packs** vs **L4 Scenepack**), domain.
- Access to the editpacks uploader interface (screenshots / screen share) for the admin panel reference. → **Client offered (28 Nov):** he is a staff member at editpacks and will walk Ravish through their admin panel. Ask him when Phase D (admin panel) starts.
- Ask these one phase at a time as development reaches them, not all at once (Ravish's call, 28 Nov).

## 8. Timeline & communication

- Work started 25 Nov 2026. Core version estimated at 7–10 days; the rest in phases.
- Share progress with the client regularly; homepage preview first.
