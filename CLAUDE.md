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

### Design system (decided 27 Nov 2026 — reuse on every page)
- **Feel (Ravish's feedback, 27 Nov): calm and clean, not loud.** Keep sizes small (section titles ~1.9rem max, hero title ~4rem max, compact buttons h-10/h-11), subtle hover (border brighten + ≤3% image zoom, no lift/glow), minimal glows, nothing overlapping. Navbar must be near-opaque when scrolled so content never shows through it. Content width `max-w-6xl`.
- **Name/logo:** "L4PACKS" text wordmark + gradient "L4" tile (`src/components/ui/logo.tsx`) — temporary until client sends a logo.
- **Colors:** near-black violet-tinted base (`ink-950 #060509`), accent **violet → indigo** (`bg-accent-gradient`, `accent-300…700`). Tokens live in `src/app/globals.css` `@theme`.
- **Fonts:** Bricolage Grotesque (display, `font-display`, 800), Geist (body), Geist Mono (labels/stats, `eyebrow` utility = mono uppercase tracked label).
- **Utilities:** `glass`, `glass-strong`, `text-gradient`, `text-ghost` (faint filled display text — do NOT use `-webkit-text-stroke` outlines, the variable font shows overlapping contours), `grain`, `no-scrollbar`, `.shine` (button sweep).
- **Building blocks:** `PosterCard` (2:3), `PackCard` (16:9), `Rail` (horizontal snap row + arrows + progress bar), `SectionHeading`, `Reveal` (scroll fade-up), badges (`StatusBadge`, `TypeBadge`, `QualityChip`), `SearchPalette` (Ctrl/Cmd+K, `/`, or `openSearch(query)` from `lib/utils`).
- **Mock data:** `src/lib/mock-data.ts` (real titles; images from TMDB / AniList / Steam, allowed in `next.config.ts` `remotePatterns`). TMDB credit is in the footer.
- Dev gotcha: after adding a new `@utility` in `globals.css`, restart `next dev` if the class doesn't appear (Tailwind HMR cache).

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

## 4. Tech stack (current setup + proposals)

Already in repo:
- Next.js 16 (App Router, `src/app`), React 19, TypeScript
- Tailwind CSS v4 (via `@tailwindcss/turbopack`)
- `next.config.ts`: `cacheComponents`, `partialPrefetching`, `reactCompiler` enabled

Proposed (confirm with client — goal is **lowest monthly cost without hurting performance**):
| Need | Proposal | Why |
|---|---|---|
| File storage | **Cloudflare R2** (client's choice) | No egress fees — ideal for a download site. 10 GB free, then ~$0.015/GB-month |
| Uploads | Presigned multipart uploads straight from browser → R2 | Large files never pass through our server |
| Downloads | Short-lived presigned R2 URLs (or R2 custom domain + token) | Prevents hotlinking, enables download counts |
| Database | Postgres (Neon or Supabase free tier) + Drizzle ORM | Free to start, scales cheaply |
| Auth | Better Auth (admin/staff login only, unless public accounts are needed) | Self-hosted, free, supports roles |
| Posters/metadata | TMDB API (movies/series), AniList (anime), IGDB/RAWG (games) — or manual upload | Saves admin time; must credit TMDB |
| Hosting | Vercel (Hobby is non-commercial only — if the site runs ads, use Pro or Cloudflare via OpenNext) | Decide based on monetisation |

Rough monthly cost to give the client after setup: near ₹0 at the start (free tiers) + domain; grows mainly with R2 storage.

## 5. Data model (draft)

- **Category**: anime | movie | series | game (admin-editable list)
- **Source**: title, slug, category, poster (2:3), banner, year, description, tags
- **Character**: name, slug, image, belongs to a Source
- **Pack**: title, type (`scenepack` | `clippack`), source, character(s), quality (e.g. 1080p/4K), file size, R2 key, preview image/video, download count, uploaded by, status (draft/published), timestamps
- **Request**: what was requested, requester info, status (open / in progress / done / rejected)
- **User (staff)**: name, email, role, permissions
- **Permission**: granular flags, e.g. `pack.upload.scenepack`, `pack.upload.clippack`, `pack.edit.own`, `pack.edit.any`, `pack.delete`, `source.manage`, `request.manage`, `user.manage`, `admin.full`

## 6. Build order

1. **Home page (frontend only, mock data)** ← CURRENT — UI built 27 Nov 2026, pending Vercel preview + client feedback. Client said: sample homepage only for now; rest of the site after the design is finalised.
   - Navbar (logo, Browse, Categories, Search, Tools "soon", Request)
   - Hero with search bar + glassy, animated background
   - Category tiles (Anime / Movies / Series / Games)
   - Trending / latest sources rows with 2:3 poster cards
   - Latest packs section
   - Tools "coming soon" teaser
   - Footer (Instagram, links)
   - Deploy a preview link for the client
2. Design system: colors, glass card, buttons, poster card, skeleton loaders — reuse everywhere
3. Remaining public pages with mock data (category, source, character, pack, search, request)
4. Backend: DB schema, R2 setup, API / server actions
5. Admin auth + permission system
6. Admin panel: sources, characters, packs, upload flow (study editpacks uploader first), requests, users/permissions, site content
7. Connect public pages to real data, SEO (metadata, sitemap, OG images), performance pass
8. Migrate content from the old site (if needed), deploy to production domain

## 7. Open questions (ask the client)

- Do normal visitors need **accounts** (login, favorites, request history), or is the public site fully anonymous?
- How do **pack requests** work — form on the site, Discord, or both?
- **Existing content**: how many packs on l4xyvs.com, rough total size, and where are files stored now? Do we migrate?
- Are packs stored directly as files (zip / mp4), or as external links (Drive / Mega)?
- **Monetisation**: ads, link shorteners, or none? (Affects hosting choice.)
- Brand assets: logo, preferred colors/fonts, final name (**L4Packs** vs **L4 Scenepack**), domain.
- Access to the editpacks uploader interface (screenshots / screen share) for the admin panel reference.

## 8. Timeline & communication

- Work started 25 Nov 2026. Core version estimated at 7–10 days; the rest in phases.
- Share progress with the client regularly; homepage preview first.
