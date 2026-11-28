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
- Hero gotcha: keep decorative glows away from the hero's bottom edge, otherwise `overflow-hidden` clips them into a visible line.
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

1. **Home page (frontend only, mock data)** ✅ APPROVED 28 Nov 2026. v1 was shown on 27 Nov and changes were requested. v2 (vertical cards, full width, editpacks-style Browse) was approved and the client picked the Lime palette. He said "we can move forward with the main development".
   - Navbar (logo, Browse, Categories, Search, Tools "soon", Request)
   - Hero with search bar + glassy, animated background
   - Category tiles (Anime / Movies / Series / Games)
   - Trending / latest sources rows with 2:3 poster cards
   - Latest packs section
   - Tools "coming soon" teaser
   - Footer (Instagram, links)
   - Deploy a preview link for the client
2. Design system: colors, glass card, buttons, poster card, skeleton loaders — reuse everywhere ← NEXT (mostly done; skeleton loaders still pending)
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
- Access to the editpacks uploader interface (screenshots / screen share) for the admin panel reference. → **Client offered (28 Nov):** he is a staff member at editpacks and will walk Ravish through their admin panel. Ask him when Phase D (admin panel) starts.
- Ask these one phase at a time as development reaches them, not all at once (Ravish's call, 28 Nov).

## 8. Timeline & communication

- Work started 25 Nov 2026. Core version estimated at 7–10 days; the rest in phases.
- Share progress with the client regularly; homepage preview first.
