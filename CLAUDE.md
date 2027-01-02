# L4Packs — Project Context & Plan

> Read this first in every new session. It holds the client requirements, agreed scope, decisions, and build order.
> **Talk to the developer (Ravish) in Hinglish.** Code and docs stay in English. **New code comments are written in Hinglish** (Ravish's request, 28 Nov 2026); runtime strings such as errors and logs stay in English.
>
> **Working mode (Ravish, 28 Nov 2026):**
> - **Backend / database = teaching mode.** Ravish is learning Postgres while we build, so you are his teacher, not only the builder.
>   - Go one small step at a time.
>   - Explain what, why and the benefit, in short Hinglish. He dislikes long text.
>   - He does the hands-on part himself: pgAdmin, writing the `.sql` files, running commands. He sends a screenshot or output, and you wait for it before the next step.
>   - Never write a lot of backend code silently. Explain every file you add or change.
>   - Resume from the **Phase B teaching log** in §6.
> - **UI / frontend work and bug fixes = fast mode.** Build and fix quickly, no teaching needed.
> - **Update, 3 Dec 2026:** during the D1 switch, Ravish said teaching was taking too long ("please do it in fast phase"). Since then **backend work is fast mode too**:
>   - Build it yourself.
>   - Run and verify it yourself.
>   - Then give a short Hinglish summary of what changed and why.
>   - Go back to step-by-step teaching only if he asks for it.

## ▶ RESUME HERE (status 28 Dec 2026): everything up to launch is LIVE; the client sent a big change document → see "▶ NEXT (28 Dec)" at the end of this list

**11 Dec status:**
- The 10 Dec source page work was deployed to `/lab/c/source/*` on 10 Dec. Ravish sent the link.
- The client replied the same day: "really happy with the current design including the source
  page pack layout, sponsor section and preview popup… continue working on the remaining pages
  **without changing the current design**". So the homepage + source page + preview popup are
  final. No more approval rounds: roll the C design out to every remaining page (step 3 below).
- He also sent the full **pack system spec** (scenepack types, clip pack formats, clip selection
  + ZIP, R2 vs Mega/Drive, dynamic upload form, one request = one download, gateway).
  It is in **`docs/pack-system-spec.md`**. Read it before you design the pack page, the clip
  library, the download/gateway flow or the upload page. Build it in the functionality phase.
  Design-side changes now:
  - Scenepacks show **no clip count** (the preview popup currently shows "Clips").
  - Clip packs show their processing (raw / upscaled / interpolated).
  - Separate-clip packs need a clip library (select, single download, selected/full ZIP).
- The client asked for suggestions on the ZIP approach (spec §8). **Ravish will reply only after
  showing new work** (C design on the real site + the clip library demo). Don't push a reply earlier.
- **11 Dec, done (local, committed):** mock `Pack` follows the spec: `clips?` (clip packs only),
  `scenepackType` + `customType`, `processing`, `format` (separate only on R2). Labels live in
  `src/lib/pack-meta.ts` (`packKindLabel`, `packSpecs`, `hasClipLibrary`, …): use them everywhere.
  The lab source rows + preview popup are dynamic (scenepack: Type tile, "Raw footage", no clips;
  clip pack: Clips + Processing tiles, "Pick clips" tag, "Full ZIP" button + clip library hint).
- **11 Dec, step 3 done (committed, NOT deployed yet):** the C design is on the real site.
  - Components moved `src/components/lab/c/` → **`src/components/site/`**; CSS `lab.css` →
    **`src/app/site.css`** (imported by the root layout). `/lab` is deleted; `next.config.ts`
    redirects `/lab/c/source/:slug` → `/source/:slug` and every other `/lab/*` → `/`.
  - `SiteShell` = `CfBackground` + `NavProgress` + **`SiteHeader`** (`site/site-header.tsx`: fixed
    h-14, real Discord `UserMenu`, search button → palette, `MobileMenu`) + `CfFooter` + palette,
    tilt, image-load and morph layers. **New pages start with `pt-14`** (fixed header); old pages
    keep their own `pt-24…32` until they are redesigned.
  - `/` = C homepage, `/source/[slug]` = C source page (all 116 prerendered, `SourceSkeleton`).
  - Deleted: old navbar, footer, floating request button, `SiteBackground`, **splash intro**,
    `Browse` (also removed from `/[category]`, `/resources`, 404), `LatestPacks`, `RequestCta`,
    `ResourcesStrip`, `PackBrowser`, `Reveal`, lab concepts A/B + `ConceptSwitcher`, and their CSS.
  - Still old (next to redesign): `/pack/[id]` (TitleAside, PackRow), `/[category]` (old Hero,
    TitleGrid), `/trending`, `/new`, `/packs`, `/search`, `/request`, resources pages, 404.
  - Every `.img-skeleton` / poster frame needs `suppressHydrationWarning` (ImageLoadLayer sets
    `data-loaded` before hydration).
- **11 Dec, step 4 done (committed, NOT deployed):** new `/pack/[id]` (popup-style hero: 16:9
  `PackPreview` | info panel with chips, `packSpecs` tiles, `PackDownload` + bottom dock; then
  clip library, "All {character} packs", sponsor rail, related titles; `PackSkeleton`).
  - Button text per type: scenepack / combined = "Download video", separate = "Full ZIP",
    Mega / Drive = "Get on Mega/Drive" + a note that it opens after our download page.
  - **`ClipLibrary`** (`site/clip-library.tsx`, CSS `.cfc-*`): clip grid (number, duration,
    size, checkbox, own download), shift-click range, Select all / Deselect all, Full ZIP,
    floating selection bar ("5 clips selected · 88.7 MB", "Counts as 1 download"), `ClipDialog`
    (native dialog, ←/→, Select, Download clip). The dock hides while the bar shows.
  - Mock clips: `src/lib/mock-clips.ts` (`clipsFor(pack)`, sizes add up to the pack size).
    Demo pack: `/pack/p11` (Denji, 81 separate clips).
  - Source rows: title → pack page; the popup has "Full details" + "Open the clip library".
  - Deleted `TitleAside`, `PackActions`, `DetailSkeleton`. `PackRow` stays (search results).
- **11 Dec, step 5 done (committed, NOT deployed):** download page `/download/[id]`
  (`?clips=3,7,8` = picked clips, no param = whole pack / full ZIP), noindex, `DownloadSkeleton`.
  - `DownloadGateway` (`site/download-gateway.tsx`): steps Sponsor → Download, sponsor stage
    (promo placement `download-gateway`), countdown ring (pauses on hidden tab) → "Download now" /
    "Continue to Mega", "Counts as 1 download", free meter (logged in) or Discord login prompt,
    Premium "skip the wait" card ("Soon"). Gateway off → just the centred card.
  - Admin settings mock: `src/lib/mock-download.ts` (`gatewayEnabled`, `countdownSeconds`,
    `freeLimit`, `freePeriod`). The real check must be server-side (spec §6 note).
  - Every Download button (source rows, popup, pack page + dock, clip library) → this page.
  - Open client questions: login required to download? 5 free per day / month / total?
- **11 Dec, category page done (committed, NOT deployed):** `/[category]` = header (icon tile,
  name, stats, faded art of the #1 title) + "Top 5 this week" leaderboard (sm+) + `CategoryNav`
  (`site/category-nav.tsx`, links to all 10) + "Top {characters|roles}" (`CharacterCard`) +
  `TitleLibrary` (`site/title-library.tsx`: sticky toolbar with search, era select (not for
  people), sort, count; `poster-grid`; "Show more"). `ToolbarSelect` moved to `site/toolbar.tsx`.
  Deleted the old `Hero`, `SourceRow` and `featuredSlides()`. `TitleGrid` stays for /trending, /new.
- **11 Dec, search page done (committed, NOT deployed):** `/search` = `SearchView`
  (`site/search-view.tsx`): big `cf-search` box (results update while typing, `?q=` replaced
  after 350 ms), popular chips, sticky tabs All / Characters / Titles / Packs with counts.
  Characters come first as `CharacterCard`s (same name + title deduped: anime + manga), then
  `PosterCard`s, then compact pack rows (→ pack page, Download → `/download/<id>`). Empty query:
  trending characters, `CategoryNav`, trending titles. `SearchSkeleton`. Deleted `PackRow` +
  `SearchResults` (`PackTag` now lives in `audio-row.tsx`). The Ctrl+K palette is still old.
- **12 Dec:** client reported the homepage search dropdown hidden behind the character wall →
  fixed (`cf-hero` section `z-20 overflow-x-clip`, bg layer clips itself). He also asked which
  pages are pending. **Ravish will reply only after the next batch of pages is done.**
- **12 Dec, Creator kit done (committed, NOT deployed):** `/resources` (overview), `/music`,
  `/sfx`, `/voice-lines`, **new `/pictures`** and **new `/tutorials`**.
  - `site/kit.tsx`: `KitHeader` (breadcrumb, icon tile, stats) + `KitNav` tabs + `KitChip` +
    `KitToolbar`. `ToolbarSearch` added to `site/toolbar.tsx`.
  - `site/audio-kit.tsx`: `AudioLine` rows (source-row style, waveform only when the list is wide:
    `@container` on `AudioList`), `MusicBrowser` / `SfxBrowser` / `VoiceBrowser`. Downloads = demo.
  - `site/picture-gallery.tsx`: CSS-columns masonry (16:9 stills + 2:3 wallpapers), popup with
    ←/→. `site/tutorial-grid.tsx`: 16:9 cards, app chips, popup "player" (real: YouTube embed).
  - Mock: `pictures`, `tutorials` in `mock-resources.ts`; `ResourceId` now has 5 kits.
  - Header "Creator kit" → `/resources`; homepage `CreatorKit` + footer link all 5 pages.
  - Deleted `components/resources/*` and `audio/audio-row.tsx` (`audio-store.ts` stays).
- **12 Dec, request page done (committed, NOT deployed):** `/request` (ISR 60 s, D1 `listRequests()`).
  - `RequestComposer` (`site/request-composer.tsx`): step 1 = big "Who do you need?" box with
    live "Already on L4" (character matches → source anchors) + "Already requested" (+1 it);
    Enter → step 2 = title (datalist, sets category), category chips, kind (Either / Scenepack /
    Clip pack), note, Discord ping hint → step 3 = "in the queue" card. `?q=` prefills.
  - `RequestDesk` (`site/request-desk.tsx`): "The queue" = 3 lanes Queued (+1) / Cutting now
    (progress bar) / Just dropped ("Get it" → search). Mobile = tabs, lg = 3 columns.
  - Submit and +1 are browser-only demos until Phase C/E (votes per user). Deleted
    `components/request/*` (old form + vote board).
- **12 Dec, listing pages + 404 + palette done (committed, NOT deployed):** every public page is
  now in the C design.
  - `site/page-header.tsx` `PageHeader` (breadcrumb, icon tile, H1, stats, optional right `aside`).
    `PackTicket` (in `cf.tsx`) = the Fresh drops ticket, reused everywhere (pack pages get
    `prefetch: false`).
  - `/trending` = "This week's chart": "Biggest movers" aside + `TrendingBoard` (sticky category
    chips → top characters / "moments" for people, title chart with rank + move + downloads bar,
    top packs). Moves are mock (slug hash) until Phase E has weekly snapshots.
  - `/new` = "Fresh drops" timeline (`FreshTimeline`): Today / Yesterday / Earlier this week /
    This month, sticky day labels on a line (Today dot pulses), "Show more" per day, type chips +
    category. Header "Fresh" now links here; footer has Fresh + All packs.
  - `/packs` = `PackLibrary` (search, category, sort, type chips synced to `?type=`, quality).
  - 404 (`app/not-found.tsx`): "missing frame" (timecode 00:04:04, timeline gap), hero search,
    trending characters, `CategoryNav`.
  - Ctrl+K palette → `site/search-palette.tsx`: characters first (avatars), titles, packs; empty =
    "Jump to" pages + trending characters; builds nothing while closed.
    `searchCharacterEntries` / `allCharacters` moved to `site/characters.ts`.
  - Deleted: TitleGrid, FilterChip, PackGrid, TrendingTop10, Rail, PackCard, SectionHeading,
    SearchButton, old palette (`components/{browse,packs,home,search}` are gone).
- **12 Dec: everything above is deployed** (Ravish ran `npm run deploy`; checked live).
- **12 Dec, client's final design round → `docs/client-feedback-design-final.md` (checklist).**
  Read it before any design or functionality work. Short version:
  - Fix: smaller preview on scenepack / combined pack pages; separate clip packs = no preview,
    clip library left + info / download right at the top; compact download gateway (fits desktop).
  - New: navbar redesign (dropdowns, Premium, Discord, account menu), footer, Creators + creator
    profile, L4 Premium (no prices), Support us, Advertise (stats from real data later + inquiry
    form), About, Contact, Terms / Privacy / DMCA (layout only), account pages (profile, download
    history, my uploads, subscription, settings).
  - Decided: guests browse / search / preview; **Discord login required to download or upload**;
    **5 free downloads per day**, limit + reset period + gateway on/off + countdown all admin
    settings; 1 request = 1 download; ZIP plan approved, must be tested incl. > 4 GB.
  - Design phase first, then functionality. No rush. editpacks only to learn a page's purpose.
  - Many of these pages are beyond the ₹10k scope list (§3); pricing is Ravish's call, never
    mention money in client drafts unless he asks.
  - **Work order (Ravish, 12 Dec): no client reply until a batch is done.** 1) 3 fixes →
    2) navbar + footer → 3) Premium, Support, Advertise, About, Contact, Legal → 4) Creators +
    profile → 5) account pages. Tick items in the doc as they land.
- **12 Dec, step 1 (3 fixes) done (committed, NOT deployed):**
  - Pack page wrapper `[--shell-max:1320px]`; scenepack / combined = preview (1.55fr) | panel
    (≥360px) side by side, preview ~714px wide at 1440.
  - Separate clip packs: no preview; `ClipLibrary aside={panel}` = clips left, sticky panel right
    (+ `SelectionCard`: picked clip chips + "Download selected ZIP"); floating bar only below lg.
    Phone: panel first, description + tip hidden so clips show sooner.
  - Gateway: `[--shell-max:1240px]`, sponsor media capped at `100svh-300px`; fits 1366×768.
- **12 Dec, step 2 (navbar + footer) done (committed, NOT deployed):**
  - All header / mobile / footer links live in **`site/site-nav.ts`** (`discoverLinks`,
    `companyLinks`, `legalLinks`, `accountLinks`, `social`). Add new pages there.
  - **Discord invite is unknown:** `social.discord = null` → Discord buttons go to
    `/support#discord`. Ask the client for the invite link (just-in-time).
  - Header (lg+): Browse ▾ (`BrowsePanel`: 10 categories + Discover + search / request strip) ·
    Fresh · Creator kit ▾ (`KitPanel`) · Requests | search · Discord · Premium (`.cfm-premium`) ·
    `UserMenu`. `NavDropdown` (`site/nav-menus.tsx`) = hover-intent + click + Esc / outside.
  - Below lg: `MobileMenu` sheet, portaled to body (header backdrop-blur traps `fixed`), rendered
    only while open (`@starting-style` entry), `html:has(.cfm-sheet)` locks scroll.
  - `UserMenu`: "Log in" text always; account menu = free meter (mock) + 5 account links + Sign out.
  - `SiteFooter` (`site/site-footer.tsx`) replaced `CfFooter`. `mock-download` `freePeriod: "day"`.
  - ⚠️ New links point to pages from steps 3–5 (/premium, /support, /advertise, /about,
    /contact, /terms, /privacy, /dmca, /creators, /account/*). **Don't deploy until they exist.**
- **12 Dec, step 3 (info pages) done (committed, NOT deployed):** `/premium`, `/support`,
  `/advertise`, `/about`, `/contact`, `/terms`, `/privacy`, `/dmca` (all static).
  - Blocks in `site/info.tsx`: `InfoSection`, `Faq` (native details), `LegalPage` (sticky
    "On this page" + numbered sections + amber "Draft" note; `.legal-body` list CSS).
    `PageHeader` got an `actions` slot (buttons right under the text).
  - Premium: `DownloadPaths` timeline (Free: click → sponsor Ns → file; Premium: click → file),
    plan cards (no prices, "Price announced at launch"), `CompareTable`, FAQ. Numbers come from
    `downloadSettings`, so admin changes show up here too.
  - Advertise: `audienceStats()` (`lib/site-stats.ts`): untracked numbers are `null` →
    "Live at launch" + their source (client: no fake numbers); placement mini wireframes;
    `AdInquiry` form = demo (later: server action → `ad_inquiries` + email, Turnstile).
  - Support: 5 ways (no donations), `#discord` anchor; Contact: topic cards with `#support`,
    `#business`, `#partnerships`, `#creators`, `#copyright` anchors + `CopyEmail`.
  - Legal text = short placeholder, client finalises before launch. DMCA goes to support@ for
    now (a dmca@ address needs a new Email Routing rule).
  - The Ctrl+K palette also matches these pages by name (`sitePages`).
- **12 Dec, step 4 (creators) done (committed, NOT deployed):** `/creators` + `/creators/[slug]`
  (7 prerendered).
  - `lib/mock-creators.ts` (no imports): "L4 Team" (official) is real, the other 6 names are
    **demo** (made up, not any real uploader). `creatorForPackId()` gives every pack a creator by
    weighted hash, and `mock-data` `credit` now comes from it (the old `pick(r, credits)` call
    stays so the other random values don't shift). Real later: creator = Discord user with
    upload permission; owner gives the verified badge.
  - `site/creator-bits.tsx`: `creatorTotals()` (packs + downloads per credit), `CreatorAvatar`
    (L4 mark / hue gradient + initial; real = Discord avatar), `VerifiedBadge`, `RoleChip`,
    `CreatorCard`, `CreditLink` ("Cut by X ✓" → profile; used on pack page, preview popup,
    source rows).
  - `CreatorDirectory` (search, Everyone / L4 team / Creators / Verified, sort) and
    `CreatorPacks` (profile: search, type chips with counts, sort, Show more). Card = only the
    6 things the client asked for (no socials / followers / likes).
- **12 Dec, step 5 (account pages) done (committed, NOT deployed). Design phase items 1–12 are
  all built; every nav link has a route now, so a deploy is safe.**
  - `/account` (Profile), `/account/downloads`, `/account/uploads`, `/account/subscription`,
    `/account/settings`; `account/layout.tsx` = noindex + `AccountShell`.
  - `site/account-shell.tsx`: session in the browser (pages stay static); logged out → Discord
    login card; logged in → header (avatar, plan, role, member since, free meter, Premium) + nav
    (lg sticky sidebar, phone tabs that scroll the active one to the centre). `useAccount()`,
    `isTeam()` (owner / staff).
  - `site/account-views.tsx`: Profile (3 stats, recent downloads, saved packs), Download history
    (search, type chips, Today / Yesterday / This week / Earlier, "Again" → `/download/<id>`
    with `?clips=`), My uploads (non-team = "apply as a creator" empty state; team = status
    chips Published / In review / Draft, Upload + Edit "Soon"), Subscription (Free meter,
    Premium "Notify me" demo, empty billing), Settings (Discord profile, connected account,
    notification toggles demo, sign out, delete account confirm = disabled until functionality).
  - Mock: `lib/mock-account.ts` (history mixes separate clip packs, saved packs, uploads).
    `UserAvatar`, `SessionUser` exported from `user-menu.tsx`; `accountIcons` in `site-nav.ts`.
  - QA trick: puppeteer `setRequestInterception` → fake `/api/auth/get-session` JSON (role
    owner / user / `null`) to screenshot logged-in pages.

- **13 Dec: client's follow-up round** → section E of `docs/client-feedback-design-final.md`
  (items 15–18: pack page source info, site-wide empty-space / mobile pass, our own review of
  missing pages + flows, `dmca@l4packs.com`). He is making a NEW L4Packs Discord server (no
  invite yet); Discord integration is discussed in the backend phase. The 13 Dec
  `discord.gg/HNMhrtmYYk` link is an unrelated 18+ server: never use it.
- **13 Dec, item 15 done (committed, NOT deployed):** `site/source-card.tsx` `SourceCard`
  (`aside` | `strip`). Pack page at 2xl+ = `--shell-max:1640px`, grid 224px sticky source aside
  | everything else (hero + versions + promo rail); below 2xl a source strip sits above
  "All {character} packs". `PackSkeleton` matches.
- **13 Dec, item 16 (QA pass) done (committed, NOT deployed):** puppeteer screenshots of all
  public + account pages at 1920 / 390 (reduced motion, fake session). No horizontal overflow left.
  Fixes: search side-by-side row for few results (characters | titles | packs); ClipLibrary shows
  24 clips + Show more / Show all; phones: 4 Fresh drops, 4 per day on /new until Show more,
  6 top characters on /trending, compact Creator kit rows, smaller PackTicket thumbs; PosterCard
  hides downloads in cards < 150px (`@container`); /packs 6 cols from 1800px (pages of 24).
  ⚠️ No prettier in this repo (no config → 80-col rewrap). Gotcha: a `truncate` child in a
  1-column grid needs `grid-cols-[minmax(0,1fr)]`, and the overflow check must ignore `body`
  (it has `overflow-x: clip`, which hides page-wide overflow).
- **13 Dec, item 17 (missing flows) done (committed, NOT deployed):**
  - Download gateway states: guest = Discord login button, limit = locked button + refill
    time + highlighted Premium card (`?demo=guest` / `?demo=limit` to preview).
  - `/account/uploads/new` = `UploadForm` (`site/upload-form.tsx`): kind → style → format →
    method → details (only the fields that pack needs, per spec), live preview + "Still to do".
    Shared form pieces in `site/form-bits.tsx`. Non-team users see a "creators only" gate.
  - `/creators/apply` = `CreatorApply` (Discord, what you cut, categories, work links, pace).
  - Pack page panel: `ReportPack` (`site/report-pack.tsx`) dialog; copyright → DMCA page.
  - All demo only (nothing is sent) until the functionality phase.
- **13 Dec, item 18 done:** Email Routing rule `dmca@l4packs.com` → `l4packs.admin@gmail.com`
  (Ravish, dashboard). `emails.dmca` in `site-nav.ts`, used on /dmca and the Contact copyright card.

- **13 Dec: DESIGN PHASE OFFICIALLY COMPLETE (client).** Legal / creator rules / form text get
  finalised later, during development. He sent the admin panel + creator permission spec →
  **`docs/admin-panel-requirements.md`**. Next: send him a **development roadmap** (covers every
  earlier requirement + Discord server integration) and our suggestions (add / improve / remove)
  **before** backend work starts. Shop postponed, no creator analytics.
- **14 Dec:** roadmap sent; client: website part looks good, wants a **separate Discord bot
  roadmap** first. Bot must do: pack search, music / SFX search, requests, creator applications
  (both land in the admin panel), announcements **only for new sources**, creator + premium role
  sync, support tickets, request / application status DMs. Our draft: HTTP-interactions bot on
  Cloudflare (no gateway), slash commands + modals, tickets = private channels + transcripts.
  ⚠️ His Discord status said "i am hacked again": owner access = his Discord login → push 2FA,
  plan re-auth for sensitive admin actions + "log out all sessions".
- **14 Dec: ROADMAP APPROVED → `docs/roadmap.md` (website Phases 1–9 + Discord D1–D6) is the
  plan; his decisions verbatim in `docs/roadmap-decisions.md`.** Researched the editpacks server
  (bots use prefix cmds `ep`/`-s`/`-v`, ticket dropdown, apply button → site, new-source posts,
  priority-requests forum for premium + boosters). Ours: HTTP-interactions slash commands.
  No audio grabber, no leveling / voice, no trusted-creator publishing, tickets staff-only.
  **Next: Phase 1** (roles + per-person permissions, `/admin` shell, users/staff/creator
  permission pages, ban/suspend, audit log, staging env) → share with client to test.
- **14 Dec: client moved to a NEW Discord account (old one was compromised). All done + deployed:**
  - New owner Discord id `1581936504761098322` ("𝚅𝚒𝚜𝚑𝚎𝚜𝚑", aka.laxy) = prod `OWNER_DISCORD_IDS`;
    he logged in and is `owner` in remote D1. Old account `1238346124444831764` → `user`, sessions
    deleted. Never give the old id access again.
  - Developer team "L4Packs" ownership moved to the new account (old one removed); Ravish still a
    member. Same app / client id. **`DISCORD_CLIENT_SECRET` rotated** (prod secret + `.dev.vars`),
    login tested. No bot exists yet: create the bot under this app in Discord phase D1.
  - New L4Packs Discord server made by the new account ("L4Packs Website"; invite
    `discord.gg/Fpgf6smjv`, Ravish joined). Not on the site yet (`social.discord` still null).
  - Remote D1 writes worked from Claude this time (`wrangler d1 execute --remote --file`).
  - Fix: phone showed the site unstyled after a deploy (old cached HTML → old CSS hashes 404).
    `STYLE_GUARD` inline script in `app/layout.tsx` `<head>` reloads once (60 s guard) if
    `--gutter` is missing. Live.
  - **Phase 1 starts 15 Dec (new session).** Client said "go ahead with phase 1".
- **15 Dec: Phase 1 step 1 (permission system) done, LIVE (migration 0009 + deploy by Ravish).**
  - Migration `0009_permissions.sql`: `users` gets the `creator` role, `status`
    (active / suspended / banned), `status_reason`, `suspended_until`; new `audit_log`. It rebuilds
    users + sessions + accounts together (dropping `users` alone would cascade-delete all logins).
  - ⚠️ **Deploy order when a migration is pending: `npm run db:migrate:remote` first, then
    `npm run deploy`** (new code reads new columns).
  - `lib/permissions.ts` (shared rules): `upload.pack/music/sfx/voice-line/picture/tutorial`,
    `content/request/report/ticket/user.manage`; `toAccess`, `can`, `isOwner`, `canModerate`. The role is
    a label, flags decide. Owner-only things have no flag on purpose. (Replaces the flag names in §5.)
  - `lib/guard.ts` (server): `getActor` (fresh from D1, no cookie cache), `requireUser`,
    `requirePermission`, `requireOwner`. **Every admin page / action / route starts with one of these.**
    `getSession()` is for display only (up to 5 min old).
  - `db/queries/users.ts`: `setUserAccess` (owner only), `setUserStatus` (staff with `user.manage` only on
    plain users; creators + staff = owner only). `auditAfterChange()` goes right after the write in
    the same `db.batch`. Banned login → `/account?error=BANNED_USER`.
  - UI: `isTeam` replaced by `canUpload` / `canUploadPacks` (account-shell).
- **15 Dec: Phase 1 step 2 (`/admin` shell + Overview) done (NOT committed, NOT deployed; no migration).**
  - `app/admin/` (own layout, no SiteShell): `layout`, `page` (Overview), `loading`, `error`.
    **Every admin page calls `requireAdmin("owner" | permission | "panel")`** (`lib/guard.ts`): the layout
    does not re-run on client navigation. Guest → `/account?from=admin` → login → back to `/admin`;
    no access → 404.
  - `lib/admin-nav.ts` = the sidebar (client spec §19) + who sees each item. New section: build the
    page, then set `ready: true` (until then it shows "Soon", no link). Creators / staff with upload
    flags get an "Upload" group; the owner doesn't.
  - `components/admin/`: `AdminShell` (lg+ sticky sidebar, below lg a native `<dialog>` drawer,
    `.adm-drawer` in site.css), `admin-bits` (`AdminHeading`, `Panel`, `StatCard`, `RoleTag`).
  - Overview shows real data only (users, team, newest members, audit activity); untracked numbers = "—".
  - "Admin Panel" sits under Profile in `UserMenu` (`canOpenAdmin`). On prod only the client sees it.
  - QA trick: temp `qa-*` users + sessions in local D1, cookie = token + HMAC-SHA256 (BETTER_AUTH_SECRET).
- **15 Dec: Phase 1 step 3 (users, creators, roles) done (NOT committed, NOT deployed; no migration).**
  - `/admin/users` (search, filter chips, 25 per page; `user.manage`), `/admin/users/[id]` (role +
    permission switches, suspend / ban, log out all devices, history), `/admin/creators` and
    `/admin/roles` (owner only). Staff see no emails or history and can only moderate plain members.
  - `app/admin/users/actions.ts` = server actions. Pattern for new ones: `run()` → `requireUser` +
    **`requireFresh`** (login < 30 min old, else "Confirm with Discord" = `FreshNotice`) → query
    function that re-checks the rules. Throw `ActionError` (was `AccessError`) for messages the user
    may see; every other error becomes a generic line.
  - `ConfirmDialog` for every sensitive change. In admin use **`AdminLink`**, not `IntentLink`
    (its full prefetch is cached 5 min = stale roles). `listAudit()` + `ActivityList` show the log.
  - Re-login in the same browser deletes that browser's old session (`auth.ts` session hook).
    Account → Settings has "Log out other devices"; suspended users see a note on `/account`.
  - D1 gotcha: `LIKE` patterns are capped at 50 bytes → search uses `instr(lower(..))`.
  - A blocked child page streams the 404 UI with HTTP 200 (because of `loading.tsx`); no data is sent.
- **15 Dec: Phase 1 step 4 (audit log) done (NOT committed, NOT deployed; no migration).**
  - `/admin/audit` (owner only): grouped by day (IST), search by any name, type chips, `?user=<id>`,
    50 per page. "See all" links from the Overview and each user's History.
  - New logged action: write it with `auditAfterChange()`, then add its sentence in `describe()`
    (`db/queries/audit.ts`), a chip in `types` and, for a new target type, `targetHref`.
  - Shared list pieces for every admin list: `list-controls.tsx` (`FilterChips`, `Pager`,
    `listHref`, `parsePage`, `parseQuery`) + `AdminSearch`.
- **15 Dec: Phase 1 step 5 (staging) built + deployed: https://l4packs-staging.l4packs-admin.workers.dev**
  - Own Worker, D1 (`l4packs-staging`) and 3 R2 buckets (`l4packs-staging-*`) = `env.staging` in
    `wrangler.jsonc`. ⚠️ Bindings / vars are not inherited: add every new one in both places.
  - `npm run deploy:staging`, `db:migrate:staging`, `db:seed:staging` (the seed empties content tables).
    **Flow (Ravish, 15 Dec): until launch the client tests on l4packs.com, don't send him the staging link.**
    Staging = our own optional check (Ravish is owner there). After launch: staging first, then live.
  - "STAGING" label + noindex header come from `NEXT_PUBLIC_STAGING` (set by `scripts/deploy-staging.mjs`).
  - Owners on staging: client + Ravish (live: client only). Free plan limits are shared with live.
  - Own `BETTER_AUTH_SECRET` + `DISCORD_CLIENT_SECRET`, callback URL added in the Discord app. Real Discord
    login tested by Ravish (owner there). If the Discord secret is ever rotated, set it with `--env staging` too.
  - Fix: after a login, `auth.ts` `hooks.after` drops the 5-min cookie copy (a new owner's first login had
    role "user" in it, so "Admin Panel" was missing for 5 min).
  - Steps 2–5 are LIVE (15 Dec, `f381c1b`).
- **15 Dec: client tested Phase 1 and approved it → next is Phase 2.** His 4 new points are at the end of
  `docs/roadmap-decisions.md`. Downloads (Phase 5) must store valid vs repeated downloads per creator;
  creator analytics now wanted (Phase 7). **No client reply until Phase 2 is done** (Ravish): then one
  message that answers these 4 points + Phase 2.
- **15 Dec: his points 3 + 4 done (NOT committed, NOT deployed; no migration).**
  - Pack uploads are per category: `upload.pack.<category id>` (`packPermissions`), kit types =
    `resourcePermissions`. Check with `canUploadPack(access, categoryId)`. Old `upload.pack` rows = every
    category (`parsePermissions`). Show names with `permissionLabels()`. Each one covers scenepacks + clip packs.
    ⚠️ If categories become admin-editable, this fixed list has to follow.
  - Session `cookieCache` is OFF (it showed old roles for 5 min), so the `hooks.after` fix above is gone.
    `UserMenu` refetches the session when it opens.
- **15 Dec: Phase 2 step 1 (sources, characters, categories) done (committed, NOT deployed).**
  - ⚠️ Migration `0010_source_ref.sql` (`sources.external_ref`, unique) is only on **local** D1: run
    `npm run db:migrate:remote` before the live deploy (`db:migrate:staging` for staging).
  - Pages (`content.manage`): `/admin/sources` (search title / character, category chips, Hidden), `/new`,
    `/[slug]` (characters + form + delete), `/categories` (text + order only; ids are fixed because
    permissions and routes use them). Slugs never change. A title with packs can only be hidden.
  - Auto info: AniList in the browser (`lib/anilist.ts`), Steam + TMDB on the server (`lib/lookup.ts`).
    **TMDB needs a `TMDB_TOKEN` secret from the client's own account (not set yet, so untested).** It is free
    for non-commercial use only; Premium + sponsors may need TMDB's permission or a paid plan. Ask the
    client in the Phase 2 reply; until then movies / series / people are filled in by hand.
  - Images: `lib/image-tools.ts` resizes in the browser (320/640/1280 + og.jpg) → `/api/admin/media` →
    R2 `img/<uuid>/`; the DB stores `/media/img/<uuid>`. Outside live they are served by `/media/[...key]`
    (`NEXT_PUBLIC_UPLOADS_URL=/media`; set it from PowerShell, Git Bash rewrites `/media` to a Windows path).
  - New admin actions use `runAction()` (`lib/admin-action.ts`). `ConfirmDialog` has its own `<form>`:
    never render it inside another form (the button silently does nothing).
  - Public pages still read mock data until Phase 4, so edits here don't show on the site yet.
- **15 Dec: Phase 2 step 2 (big file uploads + storage limits) done (committed, NOT deployed).**
  - ⚠️ Migration `0011_uploads.sql` (`uploads`, `upload_parts`, `settings`) is only on **local** D1.
  - **`worker.ts` is now the Worker entry** (`wrangler.jsonc` `main`): it takes `/api/upload/part` itself
    (OpenNext would buffer every part in memory) and runs the daily cron cleanup; the rest goes to OpenNext.
    `next dev` / `next start` use `app/api/upload/part/route.ts`. Both call `lib/upload-core.ts`
    (no next / server-only imports there).
  - Not presigned URLs (replaces the §4 table row): 8 MB parts go browser → Worker → R2 multipart, so no R2
    keys or CORS are needed and it works locally. Login + permission are checked on start (`/api/upload`), each
    part carries a 1-hour signed token for that one file. A finished file can't be overwritten.
  - Resume = choose the same file again (name + size + date). Browser engine `lib/uploader.ts` lives outside
    React (keeps going on other admin pages). UI: `<FileUploads scope kind multiple>` + `useUploads(scope)`;
    a form sends `uploadId`s, then calls `forgetUploads()`. **Step 3 connects it; no page uses it yet.**
  - Clips get a `crc32` (needed for the ZIP). When clips get their own table, add it to `UNUSED` in
    `upload-core.ts`, or their files count as unused and can be deleted.
  - `/admin/storage` (owner): used space, limits (total default 9 GB so R2 stays free, max per type),
    unused files. Warning at 80% here and on the Overview.
  - Tested on the real Worker locally, including a 5 GB file. Not yet tested on real Cloudflare (CPU limits).
  - Worker test: `npx opennextjs-cloudflare build`, then `npx wrangler dev --port 8787 --test-scheduled`.
- **15 Dec: Phase 2 step 3 (pack upload form + duplicate check) done (committed, NOT deployed).**
  - ⚠️ Migration `0012_pack_uploads.sql` is only on **local** D1. It rebuilds `packs` + `pack_downloads` with the
    spec fields and already has what steps 5–6 need: status pending / rejected / hidden, `reject_reason`,
    `deleted_at` (trash). New table `pack_clips` (separate clips: number, size, crc32, length, thumbnail).
  - `/admin/upload/pack` (access `upload.pack` = any pack category). Owner → `published`; everyone else →
    `pending`. The old demo form is deleted, `/account/uploads/new` redirects here.
  - Rules `lib/pack-rules.ts`, save + duplicate SQL `db/queries/packs.ts`, form `components/admin/pack-form.tsx`
    (`form-steps`, `pick-box`). The form lives in a module variable, so it survives visiting another admin page.
  - `lib/video-probe.ts`: the browser reads length, resolution and a frame from the file (thumbnail, clip previews).
    Files it can't open (some MKV / HEVC) → the form asks for the length. Clip thumbs = one size, `/media/clip/<id>.webp`.
  - Duplicate = client's rule, quality doesn't matter; `seasonKey()` makes "S1 EP2" = "s01e02". Same Mega / Drive link
    counts too. Owner ticks "Publish it anyway" (`duplicate_ok`); a creator writes a reason (`duplicate_note`), the owner decides.
    Packs with `uploaded_by` NULL are the seeded demo packs: ignored here and in the Overview counts. Remove them in Phase 4.
  - A creator's new character name waits in `packs.new_character`. **Approving (step 5) must create / match the
    character**, check the duplicate again, and set `published_at`.
- **15 Dec: Phase 2 step 4 (creator kit uploads) done (committed, NOT deployed).**
  - ⚠️ Migration `0013_kit_uploads.sql` is only on **local** D1. It rebuilds `resources` with the same status / approval /
    trash columns as `packs`, adds kind `tutorial` (host `youtube`) and `kit_groups` (genres, SFX folders, tutorial apps;
    `content.manage` can add one inside the form, rename / delete not built yet). `music_kind` + `folder` are now `group_id`.
  - `/admin/upload/{music,sfx,voice-line,picture,tutorial}`: `kit-form.tsx` (4 file kits, up to 50 files per save) and
    `tutorial-form.tsx` (one YouTube link). Rules `lib/kit-rules.ts`, queries `db/queries/kit.ts`. Parts shared with the
    pack form: `db/queries/upload-common.ts`, `title-pick.tsx`, `form-steps.tsx` (`SaveBox`, `DoneCard`). `UploadTabs` switches.
  - The browser reads length + real waveform (`peaks`, 56 numbers 0-100, `lib/audio-probe.ts`) and picture size.
    Titles come from file names ("Artist - Title" for music), pictures are named after the title / character.
  - Files only go to R2 (no Mega / Drive field in the kit form; the table allows it). Audio files are private: the public
    player (Phase 4) needs its own route.
  - Duplicate: same name in the same place, or the exact same file (size + crc32, now sent for every kit file). Same
    owner tick / creator reason as packs. A YouTube video can only be added once.
  - Approving (step 5) must handle `new_character` for `resources` too. `uploadTotals()` counts packs + kit.
- **16 Dec: Phase 2 step 5 (approval queue + My uploads) done (committed, NOT deployed; no migration).**
  - `/admin/approvals` (owner only): waiting / rejected, type chips, search, play audio in the list, approve / reject /
    delete one or many. `/admin/approvals/pack-12` or `/kit-9` = preview (video, clips, audio, picture, YouTube), details,
    duplicates. Rules `lib/review-rules.ts`, queries `db/queries/review.ts`.
  - Approve adds the creator's new character (matches an existing one, any letter case), checks duplicates again and sets
    `published_at`. Bulk approve leaves duplicates behind; the owner opens them and ticks "Publish it anyway".
  - `/admin/uploads` = My uploads (anyone who can upload), `/admin/uploads/<ref>` = edit. A creator edits only their own
    waiting / rejected uploads, saving sends them back for approval. The owner can edit any upload, its status stays.
  - Every review / edit sends the row's `updated_at`: if it changed in the meantime, the action is refused.
  - Replacing pack files deletes the old ones. Kit files can't be replaced (delete + upload again).
  - Private files are previewed through `/api/upload/file?t=…` (signed, 6 hours, Range). Live it runs in `worker.ts`.
  - Delete = trash (`deleted_at`, files stay).
  - Constants exported from a `"use client"` file are not strings in a server page: `primaryBtn` lives in
    `site/button-styles.ts`.
- **16 Dec: Phase 2 steps 1-6 are LIVE (`78f4e0f`, migrations 0010-0014 applied on live; staging still needs them).** Ignore "NOT deployed" / "only on local D1" in the step notes above and below. Tested by Ravish on live (16 Dec): 126 MB + 1.18 GB uploads, resume after refresh, playback with seeking, trash, delete for good (R2 file + thumbnails gone). Upload parts use 1-4 ms CPU, admin pages ~15-50 ms, no 1102 errors.
  - 16 Dec: Ravish is also `owner` on live (set in D1 with an audit log entry, his decision, until launch). Tell the client in the Phase 2 reply; set him back to `user` at launch. All testing happens on live, staging is not used anymore.
  - 16 Dec fixes after that test: the upload forms reopen empty after "saved" unless "Another…" is pressed (fps always resets); `upload-media.tsx` shows a "No sound in this preview" note (Chrome cannot play AC3 / DTS, common in MKV).
- **16 Dec: Phase 2 step 6 (All content + homepage) done (committed, NOT deployed).**
  - D1 gotcha: max 5 `UNION` terms in one query. A new image column must be added to `IMAGE_COLUMNS` in `content.ts`.
  - ⚠️ Migration `0014_featured.sql` (table `featured`) is only on **local** D1.
  - `/admin/content` (`content.manage`): On the site / Hidden / Trash, search, category, sort, type chips, bulk actions;
    `/admin/content/<ref>` = one upload. Waiting / rejected ones stay in Approvals. Queries `db/queries/content.ts`.
  - Staff with `content.manage` can only hide / show and edit the homepage. Edit, delete, trash, restore = owner only
    (client spec §4). Deleting for good also needs a login < 30 min old.
  - Show / restore check duplicates: show asks the owner first, restore brings the copy back as hidden.
  - Delete for good removes rows, clips, R2 files (`uploads` → `deleting` in the same batch) and unused thumbnails.
  - `/admin/content/homepage`: spotlight (up to 8 characters) + library (up to 24 titles first in their category).
    `listFeatured()` is ready for Phase 4; an empty list must fall back to the most downloaded. The old
    `sources.featured` flag is unused.
  - Shared: `row-selection.tsx` (checkbox list + bottom bar), `upload-view.tsx` (detail page), `filter-selects.tsx`.
  - Phase 2 is then complete: one client reply (his 4 points + Phase 2 + the TMDB question).
- **17 Dec: Razorpay pages done, LIVE (form tested on live by Ravish).** Client feedback on Phase 2 + his business details are at the
  end of `docs/roadmap-decisions.md`. After this: his Phase 2 fixes (character photos on "Add title" + upload form, creators add
  titles / characters in their categories, separate clips with Mega / Drive = migration), then Phase 3.
  - Migration `0015_messages.sql` is applied on live.
  - Final text: `/terms`, `/privacy`, `/dmca`, new `/refunds` + `/delivery`. Name, price and date come from `lib/business.ts`.
    Billing period "month" is **our assumption**, the client only said ₹399 / $5.
  - Contact + Advertise forms are real: `sendMessage` (`contact/actions.ts`) → D1 `messages` (5 per hour per IP hash, hidden
    field against bots) → `/admin/messages` (owner) + email through the `EMAIL` binding (`send_email`, only to the client's
    verified Gmail, free).
  - The client's phone and home address must never be public.
- **17 Dec: client's 3 Phase 2 fixes, LIVE (`2b6944c`, migration 0016 applied on live; Ravish tested an owner upload with a new character photo).**
  - Migration `0016_creator_titles.sql` rebuilt `packs` + `pack_downloads` + `pack_clips` (rows are copied).
  - **Photos:** "Add a title" has a Characters panel (by hand or from AniList, up to 30, saved with the title in one batch). A new
    character typed in an upload form can have a photo (`new_character_image` on packs + resources), which moves to the character on approval.
  - **Creators add titles** in their categories (`canAddTitle`; voice line / picture uploaders = every category): `sources.pending` = 1 +
    `created_by`. Every uploader can pick a pending title in the upload forms. Its creator can edit it until it is approved. Approve it on the title
    page, or approve its first upload (that publishes the title too). Creators use the same `/admin/sources` pages ("My titles"), access `title.add`.
    "Waits for approval" is **our default**, the client didn't say it.
  - **Separate clips by Mega / Drive link:** clip count + size typed, length optional, no `pack_clips` rows, so no clip library or ZIP.
  - Local Worker test: stop the old `wrangler dev` tree first (TaskStop leaves it running); several on :8787 make it hang.
- **17 Dec: Phase 3 (creator applications) LIVE (`182980f`, migration 0017 applied on live).**
  - `/creators/apply` is real: one main type per application (client spec §3: packs + categories, or one kit type), links,
    sample, pace, about. Login required, one waiting application per user (unique index), 7 days wait after a reject.
    The page stays static; `getMyApplication()` gives waiting / rejected (with reason) / owner. Creators can apply for more.
  - `/admin/applications` (owner): Waiting / Approved / Rejected + search; `/admin/applications/<id>` = their work, account,
    earlier applications, `ApplicationDecision` (switches start with what they asked for). Approve **adds** permissions
    (Member → Creator, staff keeps its role) and needs a fresh login. Reject needs a reason. Audit `application.approve` /
    `application.reject` (chip "Applications"). Email to the client on a new application; the Overview shows a notice.
  - `from_discord` is ready for the bot (D4). Removing a permission keeps published content (already true).
  - Rules `lib/application-rules.ts`, queries `db/queries/applications.ts`. `PermissionGroup` is exported from `access-editor.tsx`.
  - QA: `next dev -p 3100` + temp `qa-*` users works for server actions (faster than the Worker build).
- **17 Dec: client update drafted** (Phase 2 fixes + Phase 3 + how to test, under 2000 chars for Discord). Ravish sends it.
  The "new creator titles wait for approval" rule is still our default; change it only if the client says so.
- **18 Dec: client's 17 Dec round FIRST (before Phase 4)** → end of `docs/roadmap-decisions.md` (4 points).
  - Done (`361806e`, committed, NOT deployed): remote images (AniList / TMDB / Steam / YouTube) are fetched by the browser
    (CORS), `/api/admin/image` only as fallback (AniList gives the Worker a 404 on live). Premium: $5/month big, ₹399 below.
  - TMDB: UI already built, only the `TMDB_TOKEN` secret is missing. Client message drafted (18 Dec): he sends the
    "API Read Access Token" in DM → `npx wrangler secret put TMDB_TOKEN` + `.dev.vars`, then test search + characters.
  - **Creator analytics done (committed, NOT deployed). ⚠️ Migration `0018_creator_stats.sql` only on local D1.**
    - Tables: `pack_views` / `resource_views` (per day), `valid` column on `pack_downloads` / `resource_downloads`,
      `download_events` (one row per download, kept after the item is deleted = future creator payments, IP hash only).
    - Days are IST (`statsDay()` in `lib/stats-rules.ts`). Pages read only the daily totals (cheap D1 reads).
    - `recordDownload()` / `recordView()` in `db/queries/stats.ts` are ready but **not called yet**: Phase 4 calls
      `recordView` (skip bots + repeat opens), Phase 5 calls `recordDownload` when the file is really given.
    - Valid rules = **our default, client not asked yet** (`IP_LIMIT` etc. in `lib/stats-rules.ts`): own upload, repeat by
      the same member (ever), > 3 accounts per IP hash per item per day, suspended / banned. Tested on local D1.
    - `/admin/creators` (owner) = everyone who uploads with numbers → `/admin/creators/[id]`; `/admin/stats` =
      "My analytics" in the creator's Upload group (always the actor's own id). `StatsChart` = one metric at a time.
- **18 Dec: Phase 4 (website on real data) LIVE (`b6c506f`, migration 0019 applied on live; checked: 3 packs + 3 kit, real 404s, audio). `0019_remove_demo.sql`
  deletes the seeded demo packs + kit (`uploaded_by` NULL), the 10 seed requests, and blanks the 116 seed descriptions
  ("133 packs of …"). Order: `npm run db:migrate:remote` → `npm run deploy`.**
  - Data layer: `src/db/queries/site.ts` `getCatalog()` (one D1 batch, `unstable_cache` tag `catalog`, 1 h) → types +
    helpers in `src/lib/catalog.ts` (`catalogIndex`, `portraitFirst`, `describeSource`). Kit = `getKit()` (types in
    `lib/kit-pages.ts`), clips = `getPackClips()` (`lib/clips.ts`), homepage picks = `getHomeFeatured()`.
    `runAction()` calls `updateTag("catalog")` after every admin action. Pages: ISR `revalidate = 3600`.
  - Client parts get categories from `SiteDataProvider` / `useSiteData()` (`site/site-data.tsx`, set in `SiteShell`).
  - Search = JSON index `/api/search-index` (static, 1 h) + `useSearchIndex()` (fetched once, only when a search opens).
  - A title is on the site only with ≥ 1 published pack (`listed()`); `/source` and `/pack` 404 otherwise.
    `[category]` has `dynamicParams = false` (unknown top-level paths = real 404).
  - Creators: L4 Team (all owners) is always listed; other uploaders = `<name>-<6 chars of id>`, all verified (our default).
  - Kit audio is public to listen: `/api/kit/audio?id=` (`worker.ts` → `handleKitAudio`; published r2 audio only, Range,
    1 day cache). Downloads stay demo until Phase 5.
  - Views: `site/view-beacon.ts` (once per item per day per browser) → `/api/view` → `recordView` (bots + curl skipped).
  - `npm run deploy` now ends with `scripts/refresh-catalog.mjs`: `next build` reads LOCAL D1, so it marks
    `<BUILD_ID>/catalog` as revalidated in live D1 and every page rebuilds from live data on its first visit.
  - SEO: `app/sitemap.ts`, `app/robots.ts` (no /admin, /account, /download, /api, /search).
  - Deleted: `mock-data`, `mock-resources`, `mock-creators`, `mock-clips`, `mock-account`, `db/seed.ts`,
    `scripts/media-sync.ts` and the `db:seed*` / `media:sync` scripts (seeding would wipe real uploads). Still mock:
    `mock-promos` (sponsors, later phase) and `mock-download` (gateway settings, Phase 5). Account history / saved = empty.
  - Local gotcha: `next start` keeps `.next/cache/fetch-cache` across builds (old catalog). Delete it before a QA build.
  - Open with the client: TMDB token, ₹399 / $5 billing period (we assumed month), valid-download rules.
  - Ravish is `owner` on live until launch (set back to `user` then).
  - 18 Dec after deploy: fix "1 clips / 1 titles / 1 files" → `countOf(n, "clip")` in `lib/utils.ts` (`6b4772a`).
    Needs one more `npm run deploy` (no migration) if Ravish hasn't run it yet: check live homepage "Fresh drops".
- **18 Dec: client update sent (Phase 4 live + how to test + valid-download rules question).** The client has
  **3 unanswered messages** (Phase 2/3 update, the TMDB token request, this Phase 4 one); he will reply to all at once.
  Waiting on him: `TMDB_TOKEN`, OK / changes on the valid-download rules (`lib/stats-rules.ts`), feedback on Phase 4.
  When his reply comes, handle his points first (same as the 17 Dec round), then continue Phase 5.
- **19 Dec: client replied to all 3 (18 Dec)** → end of `docs/roadmap-decisions.md` ("Client's replies…"). Summary:
  - Valid-download rules **approved**, but the shared-network (IP) rule must **flag** for review, not reject.
  - AniList image copy still fails. Root cause found (cached non-CORS `<img>` response): add `cache: "no-store"` in
    `remoteBlob()`.
  - TMDB: personal key = commercial-use breach (Premium + sponsors). Waiting on his choice (TMDB sales quote / TVmaze for
    series / manual).
  - Phase 4 fixes: global bottom audio player (kit pages), pictures not limited to still / wallpaper, merge Overview +
    My analytics into "My analytics" (first in the creator panel).
  - **Razorpay on hold → Patreon research only, no code** until he decides. Findings in the doc.
  - Order: AniList fix + IP-flag + 3 Phase 4 fixes → client reply (fixes + TMDB answer + Patreon findings) → Phase 5.
    Phase 5 keeps Premium behind a provider-neutral `isPremium(user)` so Patreon / Razorpay can plug in later.
- **19 Dec: all 5 fixes LIVE (`1bcedeb`, migrations 0020 + 0021 applied on live).** Client reply sent (fixes + TMDB / AniList
  terms + Patreon findings, facts re-checked in `docs/roadmap-decisions.md`). Waiting on him: TMDB choice (TVmaze / by hand), Patreon.
  - AniList: `cache: "no-store"` in `remoteBlob()`.
  - Flagged downloads: `0020` adds `download_events.flagged / reviewed_by / reviewed_at`. ip-limit = valid 0 + flagged 1.
    Repeat + network counts include flagged rows. Owner reviews at `/admin/creators/flagged` (`db/queries/flagged.ts`,
    per upload + network + day, fresh login, audit `download.count` / `download.skip`). There is a notice on the
    Overview and on Creators.
  - Audio dock: `components/audio/audio-store.ts` (queue, pause, prev / next, seek, volume, Media Session; music
    auto-plays the next track) + `audio-dock.tsx` in `SiteShell` (keeps playing across pages). `AudioLine` needs
    `kit` + `queue`. CSS `.cfa-*`: the dock moves up when the pack dock or clip bar shows.
  - Pictures: `0021` rebuilds `kit_groups` (+ `picture`) and `resources` (no `picture_type`; picture needs `group_id`).
    Downloads and views are copied over. Seeded categories: Stills, Wallpapers, PNG renders, Overlays, Textures,
    Backgrounds, Logos. Title optional, GIF + AVIF allowed. Gallery tiles use the real ratio (`KitPicture.ratio`,
    `source` may be null).
  - Creator panel: `/admin` = "My analytics" for non-owner uploaders (first nav item). `/admin/stats` redirects to it.
  - `DEMO_NOTE` (upload done card) now says "It is live on the site now."
- **19 Dec: Phase 5 step 1 (download settings) done (committed, NOT deployed; no migration).**
  - `/admin/gateway` (owner): gateway on/off, countdown 3-60 s, free limit 1-100, refill day / week / month. Saved in D1
    `settings` key 'downloads' (audit `settings.downloads`). Rules + IST period maths: `lib/download-rules.ts`
    (`periodWindow()` gives the start for counting, `resetIn()`, `meterBars()`).
  - Reads: `getDownloadSettingsFresh()` (`db/queries/downloads.ts`, admin + the real check) and the cached
    `getDownloadSettings()` (`db/queries/site.ts`, catalog tag) for Premium, Terms and the download page. Client parts read
    `useSiteData().downloads` (SiteNav). `mock-download.ts` is deleted (step 2).
- **19 Dec: Phase 5 steps 2-5 (real downloads) done (committed, NOT deployed). ⚠️ Migration `0022_downloads.sql` only on
  local D1 → `npm run db:migrate:remote`, then `npm run deploy`.**
  - 0022: `download_events` + `pass_id` (unique), `clip_list`, `free`; tables `saved_packs`, `download_blocks`.
  - Flow: download page → `POST /api/download` `pass` (login, block, free limit checked) → signed pass (2 h) with the
    start time → countdown → `redeem` (refused before the countdown ends; one pass = one counted download via
    `pass_id`, a retry gives the link again without counting) → `recordDownload()` → signed file link (30 min,
    `/api/download/get`) or the Mega / Drive URL. Gateway only when it is on, a sponsor exists and not Premium.
  - `isPremium()` (`db/queries/downloads.ts`) = always false until Patreon / Razorpay is decided.
  - Kit files (music / SFX / voice lines / pictures): login + counted for creators, **no gateway and no free limit
    (our default, client not asked yet)**.
  - ZIP (`lib/download-core.ts`, runs in `worker.ts`): STORE, no compression, exact Content-Length, ZIP64 past 4 GB.
    Every 40 clips run in their own sub-request (`/api/download/part` via `WORKER_SELF_REFERENCE`) because of the
    50 subrequest limit on Workers Free. Tested: 85 clips on local workerd (3 parts) + a 4.4 GB ZIP64 in Node
    (`unzip -t` + .NET OK). **A real > 4 GB test on Cloudflare is still to do** after the deploy.
  - Client: `site/downloads-client.ts` (meter, saved, history, `askDownload`, `useKitDownload`). APIs:
    `/api/download/meter`, `/api/saved`, `/api/account/downloads` (30 days). Account pages + pack heart are real.
  - `/admin/downloads` (owner): totals, every download (counts / repeat / free tags), turn downloads off / on per member
    (reason, audit `download.block` / `download.unblock`). Overview has Downloads + Views cards.
- **19 Dec: Phase 5 LIVE** (Ravish migrated + deployed, client update sent 14:56). **Client tested it: "looks good
  overall", proceed with Phase 6.** His reply (19 Dec 18:52) → end of `docs/roadmap-decisions.md` ("Client's Phase 5 reply").
  - Kit downloads stay free + unlimited for logged-in users (not in the 5), but limit + gateway configurable **per kit type**.
  - Owner = unlimited downloads + skips the gateway by default.
  - Gateway gets **video sponsors** (countdown = video length, unlock when it ends; manual countdown stays as an option).
    Gateway sponsors and site sponsor cards = two separate systems, each managed in the admin panel.
  - **Patreon approved** (Razorpay on hold): Discord stays the only login + "Connect Patreon"; Premium, expiry and Discord
    roles sync automatically. Keep `isPremium()` as the single check.
  - **TMDB = his decision, use it.** `TMDB_TOKEN` set 20 Dec (live secret + `.dev.vars`, token tested: HTTP 200). Still to
    test in the admin "Add title" form (movie + series search, characters). AniList: one title at a time, no bulk import.
  - He tests later: ZIP > 4 GB, link expiry, limit reset, flagged approve / reject.
  - Still mock: sponsors = `mock-promos` (Phase 6).
- **20 Dec: fix batch for his Phase 5 reply DONE (committed, NOT deployed, no migration).** Ravish deploys once per batch
  (memory `batch-deploys`). Live check after the deploy: GIFs on /pictures, owner meter, `/admin/gateway` kit panel.
  - GIFs (`06abc0a`): previews are still WebP, so published GIFs stream the original from `/api/kit/picture?id=`
    (`handleKitPicture`, worker.ts + dev route); gallery lazy-loads it over the still + popup, "GIF" tag. Live GIFs: resources 86, 87.
  - Quota (`d0704fa`): live data (7 events) matched the rules. Fixed: owner = unlimited + no gateway (`Meter.owner/unlimited`,
    UI says "Owner"); free rows are inserted only while under the limit (same INSERT, `recordDownload` `limit` opt, returns
    bool); header / account meter refreshes when shown + on tab focus (was once per page load = stale counts).
  - Kit rules (`2be68d4`): `DownloadSettings.kit[type] = { counted, gateway }` (default off = free, unlimited). Admin panel
    "Creator kit downloads". Counted = uses a free download. Gateway = kit button gets `code: "gateway"` → `/download/kit-<id>`
    (same page + server pass as packs, `startKitPass` / `redeemKit`). Tested locally end to end (temp qa users).
  - TMDB: token works (search movie / tv / person, credits, aggregate_credits, image CORS `*`). Live form test after deploy.
  - Dev gotcha: `next dev` keeps `unstable_cache` in `.next/dev/cache/fetch-cache` (not `.next/cache`): delete it after
    changing D1 rows for a QA run.
- **20 Dec: fix batch LIVE + client update sent.** Then Phase 6 started.
- **20 Dec: Phase 6 steps 1-4 done (committed, NOT deployed). ⚠️ Migrations `0023`, `0024`, `0025` only on local D1 →
  `npm run db:migrate:remote`, then `npm run deploy`.**
  - Step 1 requests (`cae6f6f`): `0023` rebuilds `requests` + `request_votes` (one vote per user). `/api/requests`
    (login to submit / +1, limits in `lib/request-rules.ts`); `RequestComposer` + `RequestDesk` are real.
    `/admin/requests` (`request.manage`): queued / cutting / done / rejected (reason), link a pack, delete.
  - Step 2 reports (`6615f2a`): `0024` table `reports` (kind problem / copyright). `ReportPack` dialog is real (guests
    too, 5 per hour per IP hash, one open report per sender + item). DMCA page has a real notice form
    (`site/copyright-notice.tsx`, `#form`; needs an l4packs.com link, both statements, signature; emailed to the client).
    `/admin/reports` (`report.manage`; copyright notices owner only), `?pack=` history. Audit `report.status` / `.delete`.
  - Step 3 sponsors (`4963992`): `0025` adds `site_promos` (side cards: sponsor / L4 banner, places, dates, lime look),
    `gateway_sponsors` (image or video, unlock = video end or timer 3-60 s, weight, dates), `promo_stats` (views +
    clicks per day), upload kind `sponsor-video` (mp4 / webm, 200 MB, max 120 s, owner). Seeds 3 L4 banners + "L4 house
    ad". `/admin/sponsors` (owner). The server picks the gateway sponsor in the pass (`chooseGateway`); no live sponsor =
    no gateway (packs and kit). Video via `/api/promo/video` (enabled only). Beacon `/api/promo` (bots skipped).
    `mock-promos.ts` deleted.
  - Step 4 settings (`4154f65`, no migration): `/admin/settings` (`content.manage` = announcement; owner = maintenance
    + links). D1 `settings` key 'site' (`lib/site-settings.ts`). Announcement bar under the header (closed per text,
    hidden before paint), maintenance page (download / request / report APIs return 503), Discord / Instagram / YouTube
    / TikTok / X + emails come from settings (removed from `site-nav.ts`). Audit `settings.site`.
  - QA on a production build (temp qa users): every step passed, incl. a video sponsor pass (wait = video length, early
    redeem refused). **Not tested yet: a real sponsor video upload + playback on Cloudflare.** Local QA rows removed.
- **20 Dec: Phase 6 LIVE** (migrations 0023-0025 + deploy by Ravish). Claude checked live in Chrome: all 4 admin pages,
  seeded banners + house ad, pack page rail + Report dialog, DMCA form, banner views recorded. Client update drafted
  in 2 parts (Discord 2000-char limit). Still to test on live: a real video sponsor upload, the gateway as a member.
- **20 Dec: client approved Phase 5 fixes + Phase 6** (everything he tested works) → "proceed with phase 7 and the
  planned Discord integration". He'll do the advanced tests before launch. Reply at the end of `docs/roadmap-decisions.md`.
- **21 Dec: Phase 7 steps 1-4 done (committed, NOT deployed; no migration).** Both secrets below are already set on live.
  - Step 1 `/admin/analytics` (owner): views / downloads / valid per pack + kit, by type, top titles, popular uploads
    (`getSiteStats`, `listItemStats(null, …)`, `listTopTitles`, `listTypeTotals` in `db/queries/stats.ts`).
  - Step 2 website traffic (top of analytics) + step 3 `/admin/usage` "Cloudflare usage": one GraphQL call
    (`db/queries/cloudflare.ts`, 15 min cache), limits in `lib/cloudflare-usage.ts`. Secret **`CF_ANALYTICS_TOKEN`**
    (Ravish's user token, "Account Analytics: Read", L4 account only). Overview warns at 80% / CPU failures > 1%.
  - Daily cron also deletes old OpenNext page-cache builds (`lib/cache-cleanup.ts`): `l4packs-cache` was 9.8 GB, R2 total
    10.51 GB (over the 10 GB free). Takes effect after the next deploy.
  - **Live finding:** 2.9% of requests (725 / 7 days) fail with 1102 (CPU limit). Fix = Workers Paid $5/month.
    **Ravish (21 Dec): don't ask the client before launch** (value first); raise it in the launch checklist.
  - Step 4 backups: nightly D1 export → `l4packs-files` `backups/db/` (`lib/db-backup.ts`, cron in `worker.ts`), 30 days +
    monthly for 12 months, `/admin/backups` (Back up now, download = fresh login, audit `backup.create/.download`),
    Overview warns if > 36 h old. Secret **`CF_D1_TOKEN`** (user token "D1: Edit", L4 account only) + var `D1_DATABASE_ID`.
    **Restore: `docs/backup-restore.md`.** Gotcha: Cloudflare's export is NOT importable as is (`no such table: main.users`),
    `npm run db:restore-test` reorders it → `.wrangler/restore/*.restore.sql`. Local restore test passed 21 Dec.
    D1 Time Travel (7 days) works too. Not tested on real Cloudflare: import into a throwaway remote DB.
  - Phase 7 LIVE 21 Dec (Ravish deployed; live backup made, analytics + usage checked).
  - Launch checklist: client makes 2 ACCOUNT tokens (analytics read, D1 edit) to replace Ravish's user tokens; Workers Paid ask.
  - Tokens: never in chat, docs, memory or commits (same rule as TMDB).
- **21 Dec: Discord D1 built (committed, NOT deployed; no migration).**
  - Bot = the client app "L4Packs" (team, Ravish is a member). Secret **`DISCORD_BOT_TOKEN`** (live + `.dev.vars`), var
    `DISCORD_PUBLIC_KEY`. Public Bot OFF, Guild Install only, Install Link None. Test server "l4pack bot test" (Ravish owner,
    id 1584417645783031871), bot added there. Real server = client adds the bot later (`botInviteUrl`, owner of server).
  - Code `src/lib/discord/*` (no next imports): `api.ts` (REST, waits on rate-limit headers, `BOT_PERMISSIONS`, no Administrator),
    `verify.ts` (Ed25519), `interactions.ts` (`/api/discord/interactions` in worker.ts: /help, /pings, ping buttons),
    `blueprint.ts` (6 roles, 16 channels, names = our suggestion), `setup.ts` (setup, AutoMod x4, ping picker, commands).
    Settings D1 `settings` key discord (`lib/discord/settings.ts`), queries `db/queries/discord.ts`.
  - `/admin/discord` (owner): server picker, set up channels + roles (keeps existing ones), AutoMod, ping picker, commands,
    #staff-log switch (runAction → `forwardStaffLog()` via waitUntil, cursor in settings). Audit `discord.*`.
  - Tested on the test server via local dev: everything created, /help + /pings registered (global), role give/remove works.
    Gotcha: `/users/@me/guilds` rate-limits fast → cached 2 min. Same-position roles: older (lower id) is higher.
  - After deploy: Developer Portal → General Information → Interactions Endpoint URL =
    `https://l4packs.com/api/discord/interactions` (Discord pings it on save), then live /admin/discord → connect test server.
- **21 Dec: Discord D1 LIVE** (Interactions URL saved, live /admin/discord connected to the test server, ping button +
  /help checked in Discord).
- **21 Dec: Discord D2 built (committed, NOT deployed). ⚠️ Migration `0026_discord_sync.sql` only on local D1 →
  `npm run db:migrate:remote`, then `npm run deploy`.** New cron `*/10 * * * *` (prod + staging, 4 of 5 free crons).
  - `0026`: `discord_members` (per user: sync pending / done / failed / away, attempts, next_try, claim, roles, joined_at)
    = the role queue; `discord_announcements` (one row per title: skipped / posting / posted / failed).
  - Rules `lib/discord/roles.ts` (`wantedKeys`: Member = every active account, Staff = owner + staff, Creator = any upload
    flag, "<Category> creator" per pack category, Premium = Phase 8; banned / suspended = none). Only our roles are touched.
  - Engine `lib/discord/sync.ts` (no next imports): `queueSync()` goes into the batch of `setUserAccess`, `setUserStatus`,
    `approveApplication`; `processSyncQueue` (2 calls per member, 15 per run, backoff 10m/1h/6h/24h, 5 tries → failed);
    `afterLogin` (auth.ts `session.create.after` → waitUntil: PUT guild member with the decrypted OAuth token if it has
    `guilds.join`, else role sync); `announceNewTitles` (#new-sources embed + @Drops ping, og.jpg image, 3 per run).
  - Runs: login, every admin action (`discordAfterAction` in runAction, 5 members), the 10-min cron, "Get my roles" button
    (`roles:sync` on the ping picker; deferred reply type 5, worker passes `ctx`). Nightly cron skips Discord (50 call limit).
  - Consent: admin switch "Add members to the server when they log in" → `SiteNav.discordJoin` → `signInWithDiscord` adds
    scope `guilds.join` unless the member unticked "Also join the L4Packs Discord server" (login card, localStorage
    `l4-discord-join`). Account → Settings: same toggle + "Join the server now". Discord shows "Join servers for you".
  - Admin /admin/discord: "Members and roles" (2 switches, counts, failed list, Sync everyone, Retry failed, Category
    creator roles) + "New title posts" (switch; turning it on marks every title already on the site as skipped; recent
    posts + Try again). Audit `discord.switch/.sync/.categories/.announce`.
  - Tested locally against the test server: Ravish got Member + Staff (Drops ping kept), title post with image + ping +
    button (posted once, re-run posted 0), 10 category roles created on the test server, admin page + login tick + OAuth
    scope `identify email guilds.join`. Test post + local QA rows deleted.
  - Not testable locally: a real join (needs a Discord account that is not in the server; Ravish owns the test server)
    and the "Get my roles" button (needs the live endpoint). Test both on live.
  - **D2 LIVE 21 Dec** (0026 applied). Live: ping picker re-posted (Get my roles button works: "Member, Staff"), role sync ON
    (12 linked, Ravish synced, 11 not in the test server), new title posts ON (6 existing titles skipped), 10 category roles
    linked. **Join on login is OFF on purpose** while the bot is on the test server (live members would be asked to join it):
    turn it on once the bot is on the real server. Still untested on live: a real join (needs an account outside the server)
    and the first automatic title post (next new title).
- **21 Dec: Discord D3 built (committed, NOT deployed; no migration).**
  - Commands (`lib/discord/commands.ts` `commandList`): /search, /music, /sfx, /voiceline, /pictures, /tutorials (query with
    autocomplete), /trending, /new, /profile. Answers in `lib/discord/search.ts` (reads D1 directly, no next imports),
    links + buttons in `lib/discord/links.ts`. Autocomplete values: `s:<id>` title, `c:<id>` character, `k:<id>` kit item;
    typed text = exact match, else a list, else "Nothing found" + Request button.
  - Replies are public, /profile is private (flags 64). Kit cards link to `/<kit page>?q=<title>`: the kit pages now read
    `?q=` (`site/use-url-query.ts`).
  - Tested locally through `handleInteraction` with signed requests (11-90 ms each). After deploy: /admin/discord →
    "Update commands", then try them in the test server.
  - **D3 LIVE 21 Dec** (commands registered; /trending, /search with autocomplete, /new, /profile, /music + its ?q= link checked in
    the test server with live data).
- **21 Dec: Discord D4 built (committed, NOT deployed). ⚠️ Migration `0027_discord_dms.sql` only on local D1 →
  `npm run db:migrate:remote`, then `npm run deploy`.**
  - `0027`: `discord_dms` (DM queue: request / application, pending / sent / failed / skipped, backoff like the role queue) +
    `discord_prefs` (per member: `dms` on/off, cached DM channel).
  - Shared website + bot logic moved to no-next modules: `lib/action-error.ts` (`ActionError`, `text`, `invalid`; guard.ts
    re-exports it), `lib/request-core.ts` (`addRequestCore`, `setVoteCore`), `lib/application-core.ts`
    (`submitApplicationCore`, `myApplicationCore`, `applicationMail`). The website queries delegate to them.
  - `/request` (autocomplete: "➕ Request x", characters already on L4, open requests) → modal (who, title, kind, note) →
    public card in the channel with a `+1 (n)` button (same votes as the website, type 7 update). Same request = merged +1.
    Booster (`premium_since`) = priority; Premium priority comes with Phase 8. "Request it" button on empty /search.
  - `/apply` + "Apply as creator" button → modal (type, categories, pace, links, sample) → same `/admin/applications` list
    (`from_discord` 1), same email, same rules (one waiting, 7 days after a reject, owner can't apply).
  - Status DMs (`lib/discord/notify.ts`): queued in the same batch as `setRequestStatus` (requester; voters on "done") and
    approve / reject application. Sent by `runDiscordJobs` (cron, admin actions, 8 / 5 per run). Admin switch "dms" (default
    off), member opt-out = "Stop these DMs" button in each DM or Account → Settings toggle (`/api/account/discord`).
  - `/admin/discord` "Requests and applications": post the request panel in #requests (`requestMessage`), DM switch, 7-day stats.
  - Code: `lib/discord/forms.ts` (modals, cards, votes, apply), interactions.ts routes `req:*`, `app:*`, `dm:off`.
  - Tested locally (signed interactions + local D1): autocomplete, modal, merge, vote toggle, apply rules, email, DM queue
    rules, a real DM to Ravish (still in his DMs), admin + account UI at 1440 / 390. QA rows removed.
  - After deploy: /admin/discord → "Update commands", "Post the request panel", DMs switch on, then test in the test server.
  - **D4 LIVE 21 Dec** (0027 applied; build needed `experimental.cpus: 2`, 7 workers ran out of RAM). Live: commands updated, request
    panel posted in #requests, DMs ON. Tested: panel button → form → public card, +1 toggle, "Become a creator" (owner refused),
    admin "Start cutting" → real DM. Test request deleted (its old card stays in #requests). /apply as a non-owner not tried live.
- **22 Dec: client's 21 Dec reply** (Phase 7 OK, CPU 1102 question, professional Discord server) → end of `docs/roadmap-decisions.md`.
  - CPU finding: failures cluster right after deploys / admin saves (whole catalog re-renders, 200-900 ms each vs 10 ms).
    Optimising cuts them, can't remove them → Workers Paid before launch. Client reply on this not sent yet (ask Ravish: now or with D5).
- **22 Dec: Discord layout 2 + D5 tickets built (committed, NOT deployed). ⚠️ Migration `0028_discord_forum_tickets.sql`
  only on local D1 → `npm run db:migrate:remote`, then `npm run deploy`.**
  - `lib/discord/blueprint.ts` `LAYOUT = 2`: categories Start here / Library / Community / Support / Creators / Staff / Tickets,
    emoji names (`bareName()` matches old ones), #requests = forum (moderated tags: status, kind, category, Priority).
    Setup moves + renames existing channels once (`layout < LAYOUT`); the old text #requests is reported as a leftover.
  - Branded embeds `lib/discord/brand.ts`. Panels `lib/discord/panels.ts` (welcome + pings, rules (owner text), pack / kit
    search, request guide (pinned forum post), support (ticket topics), apply, upload guide), saved in settings `panels`.
  - Requests forum `lib/discord/forum.ts` (`discord_request_posts`): one post per request, +1 on the post, status change =
    tags + note, done / rejected = closed + locked. Synced from `runDiscordJobs` (4 per run).
  - Tickets `lib/discord/tickets.ts` (`tickets` table): topic select → modal → private channel under Tickets, Claim / Close,
    close = JSON transcript in R2 `tickets/<id>.json` + channel deleted + DM. One open per member, 5 a day.
    `/admin/tickets` (`ticket.manage`) + detail with the saved chat. Audit `ticket.close`, `discord.panels`, `discord.rules`.
  - Admin actions tagged discord / tickets only forward the staff log (50-call limit).
  - Tested locally against the test server (setup, panels, forum tags + close, vote, full ticket flow). QA posts deleted.
  - After deploy: /admin/discord → "Move to the new layout" → "Post all panels" → forum + tickets switches on →
    "Update commands". Then delete the old text #requests channel in the test server (Ravish).
- **22 Dec: layout 2 + D5 LIVE** (0028 applied). Live: new layout set up (reused the channels made by the local test), 8 panels posted,
  forum + tickets ON, commands updated. Tested: ticket open → private channel → claim → close → transcript on /admin/tickets.
  Test server cleaned 22 Dec (old #requests, default general + voice, QA log notes + DMs deleted). Live ticket #1 = QA test row.
- **22 Dec: client reply SENT** (CPU = Workers Paid before launch, Discord layout, asked him to add the bot to "L4Packs Website"
  via Admin → Discord → "Add the bot to a server"). Waiting on him.
- **22 Dec: bot LIVE on the client's real server "L4Packs Website"** (id 1581941612244901960). Fix first: the admin server list
  used unstable_cache, which never refreshed on live → 60 s memory cache (`a281489`, deployed). Then: switched server, setup
  (29 items), 8 panels, all 7 switches ON (incl. join on login), 10 category roles, commands, AutoMod (4 rules), Sync everyone.
  Left alone: Discord's default "Text Channels" #general + voice "General" (they have the client's messages; his call).
- **22 Dec: client's Discord revision** (two servers, no public slash commands, staff commands, honeypot, onboarding, no emojis,
  role hierarchy, audio grabber) → end of `docs/roadmap-decisions.md` + `docs/client-discord-revision-plan.txt`. Ravish sent him
  a short reply asking for: the Team server + bot added there, OK for Workers Paid (prefix search needs a gateway), OK on the `-s` approach.
- **23 Dec: revision step 1 built (NOT committed, NOT deployed). ⚠️ Migration `0029_discord_moderation.sql` only on local D1.**
  - `0029`: `users.discord_title` (moderator / creator-manager), `users.creator_plan` (volunteer / paid), table `mod_cases`.
  - Layout 3 (`blueprint.ts`, `LAYOUT = 3`): Anti-spam (trap #dont-type) / Information / Library (pack-search, audio-grabber,
    new-sources, requests forum) / Community / Premium (premium-info, priority-requests forum) / Support / Partners / Activities /
    Staff (#mod-log) / Tickets. No emojis anywhere. Role kinds: manual (Owner, Server Manager, Administrator: never touched by
    the bot), synced (Moderator, Creator Manager, Paid / Volunteer / Audio Creator, L4 Premium, Member), pick (onboarding pings +
    software). Category creator roles, kit search, Creators category, staff chat = old items ("Remove old channels and roles").
  - Setup uses a call `Budget` (42): an upgrade can take 2 clicks ("Continue setup"), progress is saved. Unchanged channels cost 0 calls.
    Moderator permissions + lockdown + channel lock are masked with the bot's own permissions (`botPermissions()` in api.ts),
    otherwise Discord answers 50013.
  - No public slash commands: 20 staff commands (`commands.ts`, `mod.ts`; `default_member_permissions` = Timeout members).
    Website permissions `discord.moderate` / `discord.manage`; actor = linked website user. Confirm buttons for ban, kick,
    lockdown, antiraid, purge ≥ 25, clear all warnings, announce. Cases in `mod_cases`, log in #mod-log.
  - Search = panel buttons → modal (`sr:*` packs, `mu:*` music). Priority requests: `req:form:p:` (boosters; Premium in Phase 8).
  - Protection: 6 AutoMod rules incl. the trap (`.+` regex, all other channels exempt, 12 h timeout), verification Medium.
    Trap exemptions refresh hourly (cron) + on every new ticket. Needs the bot's Timeout permission, else a clear error.
  - Onboarding (Discord native) needs Community (owner turns it on). Members who join themselves get roles from the cron
    (`reconcileMembers`, needs **Server Members Intent** in the Developer Portal) or on any button press.
  - User page (owner): "Discord roles" panel (staff title + creator plan), audit `user.discord`.
  - Tested locally against the test server: setup upgrade, panels, staff commands (health, userinfo, warn guards, slowmode,
    lock / unlock, lockdown / unlockdown, modlogs, syncroles), search, admin + user page (1440 / 390), save action.
    Test server side effects: @everyone lost Add Reactions + Create Public Threads (early lockdown bug, fixed); restore after
    the re-invite. QA panels / mod-log posts are still in the test server.
  - **Deploy order:** `npm run db:migrate:remote` → `npm run deploy` → Developer Portal → Bot → Server Members Intent ON →
    live /admin/discord: "Update the bot's permissions" (client, re-invite) → "Continue setup" (until done) → "Update commands"
    (removes the old public ones) → "Update all panels" → "Set up protection" → client enables Community → "Set up onboarding"
    → "Remove old channels and roles" → "Use the L4 logo".
  - Next: step 2 Team server (multi-guild), step 3 gateway (Durable Object) for `l4` prefix / mention search, step 4 audio `-s`.
- **23 Dec: step 1 LIVE on the client's server "L4Packs Website"** (0029 migrated + deployed by Ravish; code still NOT committed).
  Done by Claude in Ravish's Chrome: Server Members Intent ON (Developer Portal), Continue setup x2 (done), Update commands
  (public commands gone), Update all panels, bot avatar = L4 logo, Remove old channels and roles (Ravish said yes).
  Not done yet: "Set up protection" (bot lacks Timeout permission) and "Set up onboarding" (needs Community).
  1 support ticket was open on live.
- **23 Dec: client message SENT** asking him to: 1) Admin → Discord → "Update the bot's permissions" (re-invite),
  2) give @Owner / @Server Manager / @Administrator their permissions and drag them above L4Packs (bot made them with none),
  3) Enable Community (rules = #rules, updates = #mod-log). Also re-asked: Team server + bot, Workers Paid (prefix search),
  audio grabber `-s` approach.
- **23 Dec: client's reply** (end of `docs/roadmap-decisions.md`): re-invite + role order + Community done, Team server made
  with the bot. **`-s` audio grabber dropped** (step 4 cancelled). New logo, lime. Workers Paid next day (card blocked).
- **24 Dec: review fixes + Batch A built (NOT committed, NOT deployed). ⚠️ Migration `0030_discord_batch_a.sql` only on local D1.**
  - 8 review fixes: setup never moves / renames manual roles or roles above the bot; trap exemptions = categories first;
    admin `save()` keeps the DB `lockdown` (`SAVE_SQL`); failed lockdown clears itself; ban / kick check the role order
    first and delete the DM if Discord refuses; confirm buttons check the case's guild; **Moderator role only for staff
    with `discord.moderate`** (it has native ban / kick); request posts remember their forum (`forum_id`) for tags.
  - Layout 4: `new-scenepacks` (+ role New Scenepacks), `audio-search`, `#new-audios` (+ New Audios ping, switch
    `announceAudio`, `announceNewAudios()` = one post per run, up to 10 tracks), `#suggestions` = forum (`suggestions.ts`,
    Up / Down, 3 a day), `#our-ad` (promo + permanent invite on #about), Voice category (General + Editing).
    Type change text → forum leaves an orphan: `orphanChannels` in settings, "Remove old channels" deletes it.
  - Onboarding: software logos = server emojis from `public/discord/emoji/*.png` (`ensureSoftwareEmojis`), "I don't edit"
    (no role, points to #general), New Audios ping.
  - #apply: Creator + **Moderator application** (`app:mod`, kind `moderator` in `creator_applications`, `answers` JSON,
    pace `daily`). Approve = role Staff + chosen staff permissions + title Moderator.
  - "Remove timeout" user context command (right-click → Apps). Trap panel text says staff can remove it.
  - Bot permissions + Create Invite, Manage / Create Expressions, Move Members (Join to Create later) → **client must
    press "Update the bot's permissions" once more.**
  - **New logo:** `ui/l4-mark.tsx` traced from his PNG (solid lime `L4_LIME`, path split in short lines for the git guard),
    `icon.png`, `apple-icon.png`, `public/og.jpg` (mark swapped), `public/discord/l4-logo.png`. "Use the L4 logo" sets the
    bot avatar **and** the server icon. Old title og.jpg files in R2 keep the old badge (new uploads get the new one).
  - Tested: tsc, eslint, local SQL (lockdown keep, votes, cascade), pure rules. **Not tested against Discord** (setup
    layout 4, emojis, onboarding, suggestions, moderator form): check on live after deploy.
  - Deploy order: `npm run db:migrate:remote` → `npm run deploy` → client: "Update the bot's permissions" → live
    /admin/discord: Continue setup (until done) → Update commands → Update all panels → Set up protection → Set up
    onboarding → Use the L4 logo → Remove old channels and roles → switch on "Post new music automatically".
- **24 Dec: Batch A LIVE** (0030 applied). Claude pressed every /admin/discord step on live; client re-invited the bot.
  Server checked via the bot API: layout 4 complete, 5 software emojis, onboarding logos, #our-ad invite, music posts ON,
  bot avatar + server icon = new logo, old text #suggestions (empty) deleted. Client update sent.
  - Fix (NOT deployed): onboarding PUT needs `emoji_id` / `emoji_name`, not an `emoji` object (Discord dropped the logos
    silently). Live logos were added by a one-off script. Until the next deploy, don't press "Set it up again".
  - Admin page lists the user command as "Remove timeout (right-click a member → Apps)" (NOT deployed).
- **25 Dec: client's 5 Batch A issues fixed + DEPLOYED (04:24 UTC; no D1 migration, NOT committed).** His message: end of
  `docs/roadmap-decisions.md`. His card is still blocked: continue without Workers Paid.
  - Moderator applications have their own DM + audit text (`queueApplicationDm({ moderator })`, `describe()`).
  - Forum guide posts were `locked`, which disables their buttons for members → open + 6 h slowmode (`GUIDE_OPEN`).
    The daily cron (3:00 UTC) keeps them unarchived.
  - #audio-search = readonly (`accessChanged` in blueprint: "Check again" applies it without a layout bump).
  - Music names: `trackFromFile(name, order)`, form choice "Song - Artist" (default) / "Artist - Song" + swap button per row.
  - **Repeat spam guard = the gateway, on Workers Free:** `lib/discord/gateway.ts` (Durable Object `DiscordGateway`, binding
    `DISCORD_GATEWAY`, instance "main", prod only), rules in `spam.ts`, switch `spamGuard` in /admin/discord. Health = D1
    settings key `discord-gateway`. One object awake all day ≈ 10,800 of the free 13,000 GB-s, so **never add a second
    always-on object on the free plan.** Needs "Message Content Intent" in the Developer Portal (off on 25 Dec → error 4014).
    Tested in local workerd with a fake Discord (spam, resume, 4014); a real connection only up to the 4014 answer.
  - ⚠️ Worker size is 2.87 MB gzip, the free limit is 3 MB.
  - Done on live (25 Dec): Message Content Intent ON, panels updated (guide posts open), spam guard ON and connected, music id
    106 fixed, "Check again" pressed (#audio-search locked, checked via the API). Not tested yet with a non-staff account.
- **25 Dec: Join to Create voice LIVE (`c733bdb`, deployed 04:56 UTC; channel made, switch ON).** Same gateway, no Workers Paid.
  - New voice channel "Join to Create" (`voiceCreate`), switch `voiceRooms` ("Voice rooms" panel). Joining it makes "<name>'s room",
    moves the member in, deletes the room when empty. The owner can rename it, set a limit and disconnect people.
  - Rooms are kept in the object's storage; who is where comes from GUILD_CREATE (so a restarted object always logs in fresh).
    Max 25 rooms, one per member, 10 s cooldown. Tested in local workerd with a fake Discord only.
  - Tested on live as a plain member: room made, moved in, room deleted on leaving. Spam guard tested too: 4 same messages in #general → deleted, 10 min timeout, mod case, DM.
    Suggestion, request and music search forms open for a plain member; #audio-search can't be typed in.
- **25 Dec: typed `l4` search LIVE (switch ON, panels updated, tested in #pack-search).** Only in #pack-search (#audio-search is locked).
  - `l4 ada wong`, `L4: ...`, or a bot mention (user or the bot's own role) → public reply under the message (`typedQuery()` in
    `search.ts`, `search()` in `gateway.ts`). Only `l4` → a hint. Anything else is ignored. Spam check runs first.
  - No match for the whole text → `findByWords()`: every word in character + title, any order ("gojo jujutsu", "ada wong scenepack").
  - Prev / Next on a public reply gives a private copy, so nobody changes someone else's result. Member text is escaped (`plain()`).
  - Switch `textSearch` = "Typed search" panel in /admin/discord; it also updates the #pack-search panel text.
  - Tested in local workerd with a fake Discord only. Worker size 2874 KiB gzip (limit 3072).
  - Gotcha: a running Durable Object kept the old code for 5 min after a deploy (Cloudflare default). `wrangler.jsonc` now has
    `code_update_strategy: immediate` (works from the next deploy). `wrangler tail` shows which version the object runs.
- **25 Dec: Phase 8 Premium (Patreon) + D6 + account delete LIVE (`3acabc4`, migration 0031 applied on live).** Ravish's order: small work first, one deploy, Team server after.
  - Rules `lib/premium-rules.ts` (`PREMIUM_SQL`, `hasPremium` = the one check: Patreon tier or given by the owner; settings key
    `premium`). Everything Patreon: `lib/patreon.ts` (no next imports). Routes: `/api/patreon/[step]`.
  - Owner connects his page once (`/admin/premium`): tokens encrypted in settings key `patreon`, tiers read, webhook made by API.
    Member "Connect Patreon" only gives us their Patreon id; their token is thrown away. State always comes from the owner's token.
  - Updates: webhook (HMAC-MD5) + cron once a day per Premium member. No answer for 7 days after the next charge = Premium ends.
    One Patreon = one website account. Cancelled members keep Premium while Patreon still entitles them; declined = off.
  - `/admin/premium` (plan, tiers, prices shown, benefits, open switch, members); user page → "Premium" = give / remove by hand.
  - D6: L4 Premium role + priority requests use the same check; `queuePremiumRoles()` hourly fixes roles after an end date.
  - Account → Settings → Delete account: 7 days, login cancels, nightly cron (`lib/account-delete.ts`). Only plain members.
  - Policies now say Patreon (Razorpay text removed). Fake email toggles + billing panel removed.
  - Secrets needed: `PATREON_CLIENT_ID`, `PATREON_CLIENT_SECRET` (client's Patreon app, API v2, redirect
    `https://l4packs.com/api/patreon/callback`). Until then the site says "Launching soon". **Never tested against the real Patreon.**
- **25 Dec: private Team server LIVE (`b1474dc`, migration 0032 applied, version `165d1efb`).** Setup done on the real server,
  guide messages posted, bot posts ON. **Access is still OFF on purpose:** the client's old hacked Discord account
  (`1238346124444831764`, "Ｌ Ａ Ｘ Ｙ") is staff + moderator since his 24 Dec test, so it would get the Join button. Decide first.
  - Server "L4Packs Team" (id 1585297681868132565), bot is on it with every permission it needs there. Code `lib/discord/team.ts`,
    queries `db/queries/team.ts`, page `/admin/discord/team` (tabs on both Discord pages), settings key `discord-team`.
  - @everyone sees nothing. 9 working roles + 10 category labels (labels open no channel) come only from the website
    (`teamKeys()`), 3 management roles by hand. 5 categories, 16 channels. Setup takes 2 clicks (42 calls per click).
  - Same queue as the public server (`applyBoth`: team first, separate from public errors). Access lost = roles gone; the
    "Also remove people" switch (off) kicks too. The cron compares the member list every 10 min (`reconcileTeam`).
  - Join = button in Account → Settings or the creator panel (`TeamJoinCard`) → consent saved for 15 min → Discord login.
  - Bot posts (`posts` switch): #applications, #upload-confirmations, #activity-logs, #bot-logs.
  - Our defaults (client not asked): owners get "Staff" there; logs + applications = management only; pay channels = Paid
    Creators + management; kick off.
  - Tested with a fake Discord (62 checks) + channel permissions read back from the real server. Not tested: a real join.
  - Client still has to: "Update the bot's permissions" on the Team server page (the bot has Create Invite only through
    @everyone, joins need it) and drag @Owner / @Server Manager / @Administrator above L4Packs.
  - `wrangler.jsonc` now has `code_update_strategy: immediate` for the gateway object.
  - Default #general + voice General deleted 25 Dec (Ravish said yes). Left: access ON → test a real join.
- **26 Dec: client replied** (end of `docs/roadmap-decisions.md`). Everything he tested works. Old account keeps its access. Bot
  permissions + role order on the team server are correct (checked via the bot API). His one issue (no roles on the team
  server) = the access switch was still OFF. His test account `visheshtext` (staff + 10 categories) is in that server without roles.
- **26 Dec: Error 1102 fix, part 1 LIVE (`8883c4a`, deployed 09:04 UTC), part 2 LIVE (`dfd1cfa`, 09:38 UTC), part 3 LIVE (`74a0800`, 09:56 UTC), part 4 LIVE (`58973e6`, 10:58 UTC; no migrations). Checked 11:07 UTC: all 43 links 200 twice, login link + 404 OK, 0 failures.**
  - Cause: every admin action (even a search per keystroke in the upload form) expired the whole site cache, so visitors waited
    for 200-900 ms renders. Failures come in bursts; the failed requests are cut at exactly 10 ms CPU (Workers Free).
  - `runAction` has `touches`: "site" (default) | "site-now" (maintenance) | "admin" | "read". **"site" = old page is served once,
    the new one is built behind it** (`revalidateTag(tag, "max")`), so a change shows on the second visit of a page.
  - Tags + age: `lib/site-cache.ts`. Pages refresh every 6 h without changes (was 1 h). Deploys use their own tag "build".
  - `lib/session-fast.ts` (worker.ts) answers `/api/auth/get-session` without Next; any doubt goes to Better Auth. Change user / session
    fields in `auth.ts` → change them there too.
  - Card prefetch: max 6 per page. `npm run deploy` ends by opening every public page once (1-2 min), so visitors don't pay for it.
  - Tested in the local Worker with real server actions. This lowers 1102, only Workers Paid removes it.
  - **Part 2, the 50 subrequest limit:** live logs showed "Too many subrequests" on every page render (~77 calls for /movies), and pages
    answered 500 once the CPU budget was used up. Header, footer, page and 404 each loaded the same 5 cache entries.
    - All public settings are one entry now: `db/queries/site-config.ts` (`getSiteConfig`). **New public setting = add it there, no new
      `unstable_cache`.** Every cached query is also wrapped in React `cache()` (once per render). /movies: ~77 → ~5 calls.
    - `open-next.config.ts`: `shouldLazilyUpdateOnCacheHit: false` (a cached page = 1 call, was 3).
    - Check 500s too, not only 503s: Cloudflare analytics by path, or `npx wrangler tail l4packs --format json`.
  - ⚠️ Worker size limit 3072 KiB gzip (importing `site-config.ts` in `lib/site-api.ts` once added 200 KB): check `npx wrangler deploy --dry-run` before adding code or packages.
  - **Part 3, pages stuck on 500:** after part 2, 14 of 40 pages answered 500 until the isolate was recycled ("This promise was created by a
    request that has since ended"). Next joins requests for the same page (`Batcher` in next/dist/lib/batcher.js): a render cut by the CPU
    limit never finishes, and every later request in that isolate waited for it.
    - `scripts/patch-worker.mjs` removes that wait from the built Worker (runs inside `npm run deploy`, 7 places). It stops the deploy if a
      Next update changes the code.
    - Same mistake in our code, fixed: `getAuth()` (Better Auth's setup is a promise, so logins could hang) and `discord/verify.ts`.
      **Never keep an unfinished promise in a module variable on Workers: keep the finished value.**
  - **Part 4, pages are built on the laptop from LIVE data:** after part 3, 19 of 43 links still gave 503. Every deploy expired all pages, so the
    live Worker had to render them (200+ ms CPU, 10 allowed). Now `npm run deploy` = `scripts/deploy.mjs`:
    - `L4_LIVE_BUILD` → `getDb()` reads live D1 during the build (`wrangler.build.jsonc`, read only). Titles, creators and the newest 400 packs
      are prerendered too. The script stops before the deploy if a live pack has no page. The end step only checks the pages.
    - `node scripts/deploy.mjs --check` = build + checks + size, no deploy. **Never run `opennextjs-cloudflare deploy` alone.**
    - `worker.ts` imports Next's server code at Worker start (startup limit 1 s, ~0.46 s locally), so no request pays for it.
    - `/request` refreshes every 30 min (was 1 min) or after a website request / vote / admin change. Discord votes can show later.
    - Still true on Workers Free: after an admin change the live Worker has to render the new page and may be cut. The old page stays until
      it works. A new deploy also brings everything up to date.
- **▶ NEXT (28 Dec): the client's "Master Changes" v0.8** (27 Dec, 31 sections: redesign, Intros, Overlays, people pages, quick edit, upload
  rules, YouTube Clipper). His text: `docs/client-master-changes.md`. **Work from the checklist `docs/master-changes-plan.md`** (6 batches,
  what exists today, questions for him, our defaults). He asked twice that nothing gets missed and nothing breaks.
  - **29 Dec: his answers + screenshots are in (end of `docs/roadmap-decisions.md`).** He bought the Cloudflare plan and is **already uploading real
    packs on live**: every migration from now on is first tested on a copy of the live data (`npm run db:restore-test`, then
    `node .wrangler/qa/mig/check-0033.mjs`). Not confirmed yet that Workers Paid is active.
  - **Batch 1 (bugs, upload rules, Intros, Overlays, cast data) is LIVE (29 Dec 05:44 UTC, 0033 applied; 79 public pages OK, all 38 packs there).** The deploy build reads
    the live database, so a migration always comes first. A real upload with the new forms is not tested on live yet. Still to do:
    Admin → Sources → Cast & crew → "Fill missing details", bulk upload switched on for creators who need it, topics + levels on the 22 tutorials.
    Details: Batch 1 in the plan.
  - **Batches 2-4 are LIVE (29 Dec 09:20 UTC, commit `8323c0f`; 81 public pages 200 twice, login link + 404 OK).** Next: the Clipper decision, preview videos,
    real phone tests, Batch 6 leftovers.
  - **Client's 29 Dec points are LIVE (29 Dec 10:49 UTC, `4957f1c`, 0034 applied).** "Make previews" is done (29 Dec, all R2 packs; needs a visible Chrome window). List: the plan, "Client's 29 Dec points".
    - Extra characters: `pack_characters`, public `Pack.cast`, `castName()`. Previews: `lib/preview-maker.ts`, `/api/admin/preview`. Pack posts: `announceNewPacks`.
      Public name: `users.display_name`, `db/queries/display-name.ts`.
    - ⚠️ **29 Dec mistake: the QA dev server ran on a copy of the live DB with the real bot token and posted test packs, music and requests on the client's
      real Discord server.** Now the bot can't write from localhost (`localBlocked` in `lib/discord/api.ts`; test server only: `DISCORD_LOCAL_OK=1`).
      After every fresh copy of the live DB, also delete the settings `discord`, `discord-team` and `patreon` from the copy.
    - Dev server only: a brand-new pack page can 404 once (old catalog). Production waits for fresh data.
  - **Client's design review (29 Dec evening) is LIVE (29 Dec 14:16 UTC, `d1c5752`; 153 pages 200 twice).** Next deploy: rank / status badge gap on phones. List: the plan, "Client's design review".
    - Page start = `--head`, sticky bars = `--stick` + `.stick-bar` (globals.css / site.css). Never a fixed `top-16`.
    - New card = `data-tilt` outside + `.poster-frame` or `.soft-frame` inside. Photos of people always through `personPhoto()`.
  - **30 Dec: client's 3 small points + a 404 fix are built. LIVE 30 Dec 04:41 UTC (`3117cb0`, 0035 applied; 163 pages 200 twice, 0 failures)** (list: the plan, "Client's 29 Dec night points"). He approved the design and the
    YouTube Clipper (original file + trim in the browser). **The Clipper is built too**.
    - ⚠️ Migration `0035_youtube.sql` first (tested on a copy of the live data), then one deploy for both. `deploy.mjs --check` also needs 0035 on live.
    - Pack form method "youtube": `youtube-link.tsx`, `video-trim.tsx`, `lib/mp4-cut.ts` (no re-encode, no package). Details: Batch 5 in the plan.
    - Tested 30 Dec: 180 random cuts byte-exact, 5.3 GB file, QuickTime file, same output in Chrome / Firefox / WebKit. **Firefox ignores the exact start** (plays from the
      keyframe before it, 0.4 s extra in the test). Not tested: a real upload on live, a camera MOV, Safari playback, Premiere / After Effects / CapCut.
  - **31 Dec: the client's 30 Dec list + security audit are LIVE (31 Dec 04:38 UTC, `d06ba08`, 0036 applied;
    469 pages 200, no failed requests).** List, results and what is left (a ZIP > 5 GB on live): the plan, "Client's 30 Dec points".
    - Google Search Console is set up (31 Dec, Ravish's Google account, DNS TXT record: keep it). Cloudflare's AI "Training" policy must stay on "Disallow":
      "Block" also blocks Googlebot and Bingbot (403).
    - Better Auth: only the paths in `ALLOWED` (`app/api/auth/[...all]/route.ts`) answer. New `authClient` call = add its path there.
    - New admin list page: `ListToolbar`. New thing that waits for a person: `waitingCounts` (`db/queries/admin.ts`).
  - **31 Dec: the client's reply (5-clip minimum, intros from 20 s as one / separate / combined, profile photo fix) is LIVE (10:45 UTC, 0037 applied; 471 pages OK).**
    Details: the plan, "Client's 31 Dec points". The YouTube link import waits for his answer:
    downloading from YouTube is against its terms, we suggest a Google Drive / Dropbox link import instead.
  - **1 Jan: client's reply** (end of `docs/roadmap-decisions.md`): no link import for the Clipper, Clipper minimum 20 seconds (LIVE 1 Jan 10:07 UTC, no migration),
    retest after the security fixes (done locally), ZIP over 5 GB + resume on live (passed: 5.64 GB). Details: the plan, "Client's 1 Jan points".
  - **2 Jan: characters from TMDB / AniList in the upload forms are LIVE (04:00 UTC, 0038 applied).** A small fix in `character-match.ts` waits for the next deploy.
    Code: `db/queries/cast.ts`, `lib/character-match.ts`, `CharacterPick`. Details: the plan, "Client's 1 Jan evening point".
  - **Batch 2 (new look, navigation, homepage), no migration.** Centred pill header, phone bottom nav
    (`site/bottom-nav.tsx`, height in `--bottom-nav`; every fixed bottom bar must sit on it), particles + cursor (`site/effects.tsx`),
    Performance Mode (`html[data-perf]`, `useMotion()`), home = titles only, no characters (`site/home.tsx`), admin "spotlight" removed.
    Home page file is now `(site)/(home)/page.tsx`.
  - **Batch 3 (title page, pack page, people, quick edit, gateway) and Batch 4 (Creator Kit, lists, search, requests, creators) are built
    (29 Dec, no migration).** Details and open points: the plan.
    - Quick edit on public pages: `lib/quick-edit.ts` + `db/queries/quick-edit.ts` + `/api/quick-edit`; the page stays static, buttons load in the browser.
    - People: `/people/[slug]`. SFX folders: `/sfx/<folder>`. Search index also has the Creator Kit (`searchKit`).
    - List filters live in the URL: `useUrlState`. Tab rows on phones: `<CenterActive>`. Shared cards: `library-card`, `audio-card`, `pack-filters`.
    - `scripts/patch-worker.mjs` `shareChunks()` removes duplicate code from the Worker (3358 → about 2600 KiB).
  - Local QA with real packs: `bash .wrangler/qa/dev.sh` (port 3100, `dev.sh stop` ends it;
    a copy of the live DB, private). Never point the dev server at the live DB: pages write views.
  - Two tight limits, check both in every batch: Worker size (2598 of 3072 KiB on the free plan after Batch 4) and Worker start (~480 ms locally,
    `npx wrangler check startup`). **Never turn `minify` on:** ~670 ms, and Cloudflare refused the deploy with 10021 (29 Dec).
  - Don't run a local build together with `wrangler d1 --local` or browser tests: the build fails or everything hangs (8 GB laptop).
  - 1102 after the last fix (27 Dec 05:00 UTC to 28 Dec): 3 of 977 requests, no page errors, but hardly any admin use in that time.
  - The real Patreon payment test still waits.
- **26–27 Dec: launch list** (what is left of it: real payment, video sponsor upload, 7-day deletion, account tokens).
  1. **26 Dec 18:29 IST: the client connected his Patreon page.** Checked in live D1: page `patreon.com/L4xyVS`, tier "L4 Premium" ($5) selected,
     tokens + webhook saved, no error, "Premium is open" off.
  2. **Patreon works with the real service (26 Dec, tested by the client without a payment).** Free members have a tier too ("Free", id 26727844),
     so it counted as Premium in the live settings from 20:57 to 21:27 IST, then the settings were put back (compared, identical).
     - OK: webhook on join and leave, Premium on / off by itself, Discord L4 Premium role given and removed, download without the gateway,
       disconnect + connect again.
     - Fix live since 19:38 (`15fc989`): connect also searches the page's member list (Patreon can leave the membership out).
       `/admin/premium` shows the last message from Patreon (`hookLast`). The first two connects found no membership; most likely he was not a
       member with that account yet, not proven.
     - Client noticed "a slight delay" with the download and the role removal (the role comes with the 10 min cron). Download delay not looked at.
     - **Open: a real $5 payment + a real cancel** (his card is blocked). "Premium is open" stays off until then or until he decides.
  - From 27 Dec: compare 1102 / 500 numbers (/admin/usage or Cloudflare analytics). Not tested on live: how long an admin change takes to show.
  3. Launch (Phase 9). The client said on 26 Dec "continue with the remaining launch work". Order:
     a. Download delay: **fixed, LIVE 27 Dec 03:28 UTC (`4277783`, no migration).** D1 runs in Singapore, one call is ~50 ms from Delhi (more from
        far colos), and pass / redeem made 6-9 calls one after another. Now `load()` in `db/queries/downloads.ts` reads everything in one
        `db.batch`. **New read for the download decision = add it to that batch, no extra await.** Before, on live (Delhi, logged in, median):
        pass 530 ms, meter 362 ms, session 113 ms. After: pass 279 ms, meter 278 ms, session 108 ms. A removed clip is no longer counted as a download.
     b. **ZIP > 4 GB: broke on live after 1.9 GB, fixed, LIVE 27 Dec 04:38 UTC, tested: 45 clips / 4.5 GB in 12 min, every CRC OK.** A part with 40 clips was cut by the free plan's CPU limit
        (14 ms). `lib/download-core.ts` now: small parts (`planParts`: 8 clips / 500 MB, max 28 parts because of the 32 Worker runs limit), the ZIP is
        always byte-identical (stamp = pack `created_at`) with a strong ETag + Range, so a broken download continues. Links start within 30 min,
        a resume works for 12 h. **Chrome does not resume by itself, the user presses Resume** (hint on the download page).
        The whole ZIP used at most 9.6 ms CPU in one run (limit 10), so ZIPs well over 5 GB can still break on the free plan. The test pack (1163) was deleted for good on 27 Dec.
        Single file of 2.98 GB: OK on live 31 Dec (Chrome, 7 min 45 s, parts compared). If a bigger one is ever cut: presigned R2 links (needs an R2 API key).
     c. Error 1102 is not gone on Workers Free: heavy admin pages (/admin/discord, /admin/discord/team, /admin) fail now and then, more after a burst.
        Only Workers Paid removes it. The 504s on `.cache` / `.fetch` paths in `min.mjs` are internal cache misses, not pages.
     c2. Same batch (27 Dec, LIVE): security headers in `next.config.ts`, pack meta description fallback (`describePack`), sponsor video cover
        image (raw `/media/img/..` = 404, use `mediaSrc()` outside next/image), phone overflow on /trending. **Grids: always write a base
        `grid-cols-1`**, otherwise a long title widens the page on phones.
     c3. Tests passed 27 Dec: guest security 23/23, SEO, DB restore, all admin + account pages, 25 public pages at 390 + 1440 (`wide.cjs`).
     d. Old site content: **no migration** (client, 26 Dec 23:01): "start completely fresh and upload everything again".
     e. One client message only when all launch work is done (Ravish). His final review, video sponsor upload, the real 7-day account deletion, Workers Paid when his card works, 2 account tokens, Ravish back to `user`.
  - Team server, the join button and account delete + cancel: tested OK by the client on 26 Dec. His old account stays staff.
  - Build note: `next.config.ts` has `experimental.cpus: 2` (8 GB laptop OOM). If OOM again: close apps, or set 1.
  - Helper scripts (local only, gitignored) in `.wrangler/qa/`: `live.mjs` (opens all public pages twice + 404 + login), `min.mjs <ISO since>`
    (Cloudflare results per minute), `pat.mjs` (Patreon requests, edit the date), `on.sql` / `off.sql` (free tier counts as Premium on live for a
    test, and back; ask Ravish first), `patreon-test.ts` (our Patreon code against a fake Patreon, own D1 folder; bundle with esbuild).
  - Never put the TMDB token in a doc, memory or commit.

**History (status 5 Dec 2026):** editpacks complaint → full frontend REDESIGN

**What happened (4 Dec):**
- The client showed l4packs.com to "Op", the owner of editpacks.org.
- Op said it is "a vibe coded version of our website with your colors… a copy of our site, even
  using our packs". He named these things:
  - the "bubble" Browse section;
  - the source page scenepack layout: aside poster + filter chips + pack rows with
    Preview / Download (he circled the pack list in a screenshot);
  - the request process ("same as ours");
  - the Tools section ("copies of our exact tools");
  - his own uploader name "Op" in our pack credits.
- Op is fine with L4Packs existing **as long as the changes are made**. The client apologised and
  promised a unique design. The client still uploads for editpacks; they are on good terms.

**Client's instructions (4 Dec):**
- Redesign the overall frontend: homepage, Browse, scenepack layouts, request system, and every
  other page that looks like editpacks.
- **Keep:** branding colours (Lime + graphite), the logo and the core functionality.
- **Change:** layouts, components and overall UX must have their own identity.
- **Remove for now:** Shop, Tools and Pictures sections (Pictures reversed on 5 Dec, see below).
- **Remove** all placeholder packs / content taken from editpacks.
- Backend work may continue, but **the redesign comes first, before the official launch**.

**Client's reply (5 Dec, Discord, after Ravish's update):**
- OK with the extra time: "focus on making the website unique and premium".
- Send him the **homepage + pack page designs before** building the rest.
- **Admin access must be restricted to his Discord user id.** Already true: prod
  `OWNER_DISCORD_IDS` = his id only, and staff get nothing unless the owner grants it.
  Keep it that way in Phase C/D (every admin route/action checks owner or a granted flag).
- **Change of plan: keep Pictures** and redesign it (it was removed on 5 Dec). The old code is
  in git before `9ad3538` (`/pictures`, `PictureGrid`, mock `pictures`); the D1 `picture` rows
  were deleted, and the `resources` CHECK still allows `picture`. Rebuild it in the new design.
- **New: Tutorials page.** He adds YouTube tutorial links from the admin panel; the site shows
  them with thumbnail + title. Plan: a `tutorials` table (url/video id, title, thumbnail,
  sort, published), title + thumbnail fetched from YouTube oEmbed on save
  (thumbnail `i.ytimg.com/vi/<id>/hqdefault.jpg`, no API key needed). Not in the ₹10k scope list.

**Rollout (Ravish, 5 Dec):** no "coming soon" / maintenance page. The site stays live and the
redesign ships page by page, with a live deploy after each step.

**Rule from now on:** editpacks is **no longer a reference** for layout, structure, flows,
components or wording. Don't copy any other site's structure either. References are for feel only.

**Things in the current code that came from editpacks (all must change):**
- `Browse` tiles with poster fans + pills; the mega menu's categories/resources layout.
- `TitleAside` + `PackBrowser` + `PackRow` (source / pack page structure and row fields).
- `TitleGrid` (H1 + scoped search + sort chips + grid + Load more).
- `RequestForm` + `RequestBoard` (form + vote board).
- Splash (word + bar, it was modelled on editpacks' splash).
- ~~Mock credits `"Op"` and the other invented names~~ (fixed 5 Dec, see below).
- ~~Tools page + `ToolsTeaser`; Pictures page~~ (removed 5 Dec).

**Hotfix done and LIVE (5 Dec, deployed together with the Discord swap):**
- All credits are now "L4 Team" (`credits` in both mock files; remote + local D1 `UPDATE … credit`).
- Tools removed: `/tools` page, `ToolsTeaser`, `tools` mock list, navbar/mega menu/mobile/footer/
  Browse/resource-tab links. Pictures removed: `/pictures`, `PictureGrid`, `pictures` mock data,
  its `resources` entry, seed rows, and the `kind = 'picture'` rows in D1. Resources = Music, SFX,
  Voice lines (3 cards per row). Browse row 2 = 3 resources + 5 shortcuts in 4 columns.
- The `resources` table CHECK still allows `picture`; leave it until the client decides.

**Discord app = the client's, LIVE (5 Dec):** see Phase C below. Ravish's old testing app was
deleted on 5 Dec. Committed + pushed as `9ad3538` (hotfix + Phase C login).

**Client update sent (5 Dec, Ravish):** told him the redesign is a big job (close to rebuilding
the frontend), listed the hotfix + Discord work, asked him to log in once on l4packs.com (his
first login makes him owner), and said Ravish will share the new homepage + pack page designs
for approval first, then roll out page by page. No extra price was mentioned.

### Next plan (5 Dec)
1. ~~**Client's first login**~~ ✅ verified 6 Dec: "Ｌ Ａ Ｘ Ｙ" logged in on 5 Dec and has
   `role = 'owner'` in remote D1 (the owner bootstrap hook works on prod). Remote reads (`wrangler d1 execute DB --remote --command "SELECT …"`) work for Claude; remote
   writes/migrations are blocked by the auto-mode classifier, so Ravish runs those.
2. **6 Dec: 3 concepts built (deployed 6 Dec, live at l4packs.com/lab, noindex; not committed)** as hidden routes `/lab/a` (Editing
   Suite), `/lab/b` (Cinematic), `/lab/c` (Character First). `src/app/lab/` has its own layout
   (noindex, no SiteShell, `ConceptSwitcher` pill) + `lab.css`; components in `src/components/lab/`.
   **7 Dec: client picked C (Character First).** He asked for a more polished, premium hero
   and to **keep the old poster-card animations** (tilt/parallax/edge/glare/info panel).
   Done locally (not deployed yet): new `CfHero` (`src/components/lab/c/cf-hero.tsx`, CSS `.cfh-*`):
   headline + search + stats on the left, a "Spotlight" card stack (cycles every 6 s, front card
   uses `posterFrameClass` + `data-tilt`) with an ambient blur of the active character. The
   marquee wall now sits below the hero. Trending characters use the PackCard motion, the Library
   uses the real `PosterCard`; `TiltLayer` was added to the lab layout.
   **Pack page (C style) built 7 Dec:** `/lab/c/pack/[id]` ("character dossier": breadcrumb, small
   tilt portrait, chips, huge character name, 4 spec tiles, Download / Copy link / Save, 16:9
   `PackPreview`, "Pick a version" chips (the same character's other packs), Good-to-know facts,
   other characters as tiles (portrait or lime monogram), related `PosterCard`s, request strip).
   `PackDownload` shows a bottom glass dock once the hero buttons scroll away; the dock is portaled
   to `body` because the `.cfh-in` transform animation traps `position: fixed`. ConceptSwitcher
   hides on `/lab/c/pack/*`. Lab C homepage links (spotlight, trending, wall, Fresh drops) open
   these pack pages; `characterEntries()` moved to `src/components/lab/c/characters.ts`.
   **8 Dec client feedback:** homepage approved; the C pack page felt "messy". He wants the **old
   source page layout** (poster + info left, packs right) with: no card container per pack, a
   compact list with subtle dividers, packs grouped under character headings with photo + name
   (like "411"), a compact search/filter bar, all details visible (quality, **fps**, duration,
   size, downloads, credit), thumbnail + Preview (popup) + Download per row, our own styling.
   (Note: this is the structure Op complained about; the client chose it himself, Ravish said go.)
   **Built + deployed 8 Dec (lab code still not committed):** `/lab/c/source/[slug]` + `SourcePacks`
   (`src/components/lab/c/source-packs.tsx`, CSS `.cfs-*`): sticky toolbar on lg (search, type
   segmented, season + sort selects, character avatar chips = filter), groups with avatar headings
   (portrait or monogram), `.cfs-cols` grid rows with column heads on xl, preview in a native
   `<dialog>`, demo Download states, `#c-<slug>` / `#p-<id>` deep links (`:target` flash).
   Mock `Pack.fps` added (games 60, else 24/30/60). `PosterCard` got an optional `href`.
   Lab C links now go to this source page; `/lab/c/pack/[id]` still exists but nothing links to it.
   ConceptSwitcher hides on all `/lab/c/*` subpages.
   **8 Dec client feedback on the source page (Discord; he pinged "???" on 9 Dec, still unanswered
   on 10 Dec):** "overall layout is good", refine:
   - Pack list more compact; less spacing between the pack details.
   - Leave a **right-side column for sponsor cards + promo banners**, managed and toggled from the
     admin panel (Phase D; build the slot now with mock cards).
   - Preview popup: more polished, consistent with the site.
   - Backgrounds + motion on every page: smooth transitions, subtle animations, appealing
     backgrounds, clean and premium, **without hurting performance**.
   - Mobile screenshot: he circled the filter toolbar (search, type chips, season select,
     character chips). It takes too much space on mobile → make it compact.
   - "Once you're done with the pack page, redesign the remaining pages, then the next phase."
     So: no more approval rounds per page; finish the source page, then roll out the rest.
   **Built 10 Dec (deployed 10 Dec, not committed):**
   - Layout: xl+ = poster | packs | **sponsor rail** (232/256px, 2xl 272/296); below xl the
     promos show as a side-scroll strip under the list. Rail sticky only if viewport ≥ 820px tall.
   - `src/lib/mock-promos.ts` (`Promo`: kind sponsor/banner, placement, label, title, text, cta,
     href, image/video, `enabled`, sort; `promosFor()`) → future `promos` table + admin toggles.
     `PromoRail` (`src/components/lab/c/promo-rail.tsx`, CSS `.cfr-*`).
   - Rows ~56px (were ~84): units in values ("60 fps", "3.8 GB"), no column heads, tags on line 2.
     The list is a **container query** (`@container`): columns from 48rem wide, else one meta line.
     Toolbar too: full controls from 720px container width, else search + "Filters" sheet
     (bottom sheet on phones, centred popup on sm+).
   - `PreviewDialog` (`preview-dialog.tsx`): player-style frame (Ken Burns, pulse play, fake
     controls), prev/next + ←/→ through the filtered list, 6 spec tiles, Download, Copy link.
     Open/close via `@starting-style` + `allow-discrete`; `html:has(.cfs-modal[open])` locks scroll.
     Shared helpers in `pack-bits.tsx` (avoids a circular import).
   - `src/app/lab/c/layout.tsx`: `CfBackground` (`.cfbg*`: drifting glows, 2 slow light beams,
     dot grid, grain; transform-only) + `NavProgress` + `PageTransition`. `CfHeader` has
     `viewTransitionName: site-header`. C pages no longer set their own solid background.
   - The client's circled screenshot (old live mobile): controls + chips were hard-clipped at the
     box edge ("Newes…") in two side-scroll rows. Fix: one row (search + Filters) and `.cfs-chips`
     with scroll-driven fade edges (`@property --cfs-fl/--cfs-fr`, `animation-timeline: scroll()`).
   - Tailwind gotcha: base `mb-0` beat `sm:m-auto` on the dialog; use `m-auto max-sm:mb-0` instead.
   **Redesign direction:** 2–3 homepage concepts (quick mockups, own identity; one idea is an
   "editing suite" theme: timecodes, timeline, 16:9 clip tiles). Ravish picks one → client
   approves the homepage + pack/source page designs before the rest is built.
3. **Build the redesign page by page, deploying after each:** shared pieces first (cards, navbar,
   section headers, splash) → homepage → source page → pack page → category pages (and a new
   Browse) → request flow → resources pages (incl. a redesigned Pictures) → Tutorials → search. Tick off the list above as each one goes.
4. **Backend alongside, after the redesign is moving:** Phase C rest (`can(user, flag)`, staff
   permissions, request votes per user), then Phase D (admin panel).
5. **Housekeeping:** delete Vercel `l4-packs` + Neon `l4packs`. Ask the client (when downloads are
   built): are the 5 free downloads per day, per month, or in total?

## Infra & deploy status (from 3 Dec 2026, still valid)

**LIVE on Cloudflare (3 Dec): https://l4packs.com** (the workers.dev URL https://l4packs.l4packs-admin.workers.dev still works too)
- **Domain `l4packs.com` (3 Dec):**
  - The client bought it on GoDaddy (the registrar stays GoDaddy) and added it to Cloudflare as a zone (Free plan, active).
  - `wrangler.jsonc` `routes` has `l4packs.com` + `www.l4packs.com` as Worker **custom domains**. They were attached with `npx wrangler triggers deploy`, which applies only the routes and needs no rebuild.
  - GoDaddy's parking A records (@) and the `www` CNAME were deleted first, because they caused error 100117 ("externally managed DNS records").
  - DNS still holds `_domainconnect` (GoDaddy) and `_dmarc` TXT. Keep both.
  - **Redirect Rule** "Redirect from WWW to root" (301, preserves the query string) and **Always Use HTTPS** are on. HSTS is off, and ACM is not activated (it is paid).
  - Ravish set all of this up in the dashboard, step by step.
  - The wrangler OAuth token can't read the zone's DNS or rules. That needs Ravish in the dashboard.
- **Email Routing (3 Dec, free):** `support@`, `contact@` and (13 Dec) `dmca@l4packs.com` forward to `l4packs.admin@gmail.com`. The client verified that address. Cloudflare added the MX, SPF and DKIM records (they are locked). Catch-all stays disabled (Drop). Sending from these addresses is not set up yet.
- Right after the switch, the client's browser showed `ERR_QUIC_PROTOCOL_ERROR`, because 1.1.1.1 still cached GoDaddy's old A records (3.33.130.190, 15.197.148.33). It clears itself once the TTL expires. To clear it sooner, use the purge tool at one.one.one.one/purge-cache or flush the DNS.
- **Still to do with the domain:** the Discord login callback on `https://l4packs.com` (Phase C).
- The client gave Ravish **Super Administrator** and activated R2.
- **The client's rule: ask him before activating any paid service.** That includes Workers Paid, Cloudflare Images, a paid domain, and anything else that costs money.
- The account is on **Workers Free**. R2 is pay-as-you-go, at $0 so far (free tier: 10 GB).
- workers.dev subdomain: `l4packs-admin`. It was already set; we had wanted `l4scenepacks`. It can be renamed in the dashboard for free, but existing links then break.
- Deploy: **manual only, by Ravish's choice (3 Dec): no GitHub → Workers Builds auto-deploy.** He runs `npm run deploy` locally. This builds, uploads the prerendered pages to the R2 cache, creates the `revalidations` table, and deploys.
- R2 buckets:
  - `l4packs-cache`: OpenNext incremental cache.
  - `l4packs-files` (binding `FILES`): private, for pack/resource files.
  - `l4packs-media` (binding `MEDIA`): posters and previews. Public access (r2.dev or a custom domain) is not set up yet.
- `open-next.config.ts` = `withRegionalCache(r2IncrementalCache, long-lived)` + `d1NextTagCache` (binding `NEXT_TAG_CACHE_D1` → the same `l4packs` DB) + `memoryQueue` (`WORKER_SELF_REFERENCE`). ISR and `revalidateTag` now work on Cloudflare.
  - On-demand pages such as `/pack/*` are rendered once and then served from the cache.
- **CPU (measured with `wrangler tail`, 3 Dec):**
  - Cached pages use ~25–60 ms CPU.
  - A first render or an ISR refresh uses 270–900 ms.
  - This is well over the free plan's nominal 10 ms, yet every request returned `ok`, with no 1102 errors.
  - If 1102 errors appear under real traffic, Workers Paid ($5) is the fix, but **ask the client first**.
- Demo Worker `old-limit-7df5` never existed on the account, so there was nothing to delete.
- Ravish **paused the Vercel project** (3 Dec). Still to do:
  - ~~Send the client the new link.~~ (done)
  - Delete or disconnect Vercel `l4-packs` and Neon `l4packs`.
  - Pushed to GitHub on 5 Dec while the Vercel project was paused. If Vercel still builds and
    sends "build failed" mails, ignore them or delete the project.
- Gotcha: leftover `wrangler dev` / `workerd.exe` processes (orphaned, they survive a VS Code restart) lock `.open-next` and make the build fail with `EPERM rmSync .open-next`. Ravish has to kill them; the auto-mode classifier blocks Claude from doing it.

**4 Dec: client asked (Discord) for link previews, faster navigation, a loading intro and skeletons. Built before Phase C; see "Loading, speed and link previews" in §2.**

**Phase C in progress: Discord login is LIVE on l4packs.com (5 Dec)** (`better-auth` 1.7.29 on D1).
- Discord app: the **client's** app "L4Packs", owned by his Developer Portal team "L4Packs".
  Ravish is a team member (accepted 5 Dec; joining needed 2FA on his Discord account).
  - Client ID `1578311832077205594` (in `wrangler.jsonc` vars). Ravish's old personal testing app
    (`1578273836703416443`, also named "L4Packs") was deleted on 5 Dec.
  - Redirects: `http://localhost:3000/api/auth/callback/discord` + `https://l4packs.com/...` (same path).
  - Login only works on those two origins (not workers.dev, not `npm run preview` :8787).
- `OWNER_DISCORD_IDS`: prod (`wrangler.jsonc`) = client only: NEW account `1581936504761098322` since 14 Dec (old `1238346124444831764` was compromised, demoted); local
  `.dev.vars` = Ravish + client. On prod Ravish is a normal user until the owner grants more.
- Remote D1 has migration 0008 (Ravish ran it, 5 Dec). Prod secrets set: BETTER_AUTH_SECRET,
  DISCORD_CLIENT_SECRET. **Gotcha:** in Git Bash, `node … | wrangler secret put` uploads an EMPTY
  secret (`node` is a `winpty` alias, prints "stdout is not a tty"), which made every /api/auth call
  500 ("default secret"). Use `openssl rand -base64 32 | npx wrangler secret put …` instead.
- The auto-mode classifier blocks Claude from remote D1 migrations; Ravish runs those himself.
- **Secrets live in `.dev.vars`, never `.env*`:** OpenNext compiles `.env*` files into the Worker bundle.
  - `.dev.vars` (gitignored) has BETTER_AUTH_URL/SECRET, DISCORD_CLIENT_ID/SECRET, OWNER_DISCORD_IDS.
  - `.env.local` no longer exists. Prod: `npx wrangler secret put BETTER_AUTH_SECRET` (a new value)
    and `DISCORD_CLIENT_SECRET`; `BETTER_AUTH_URL` / `DISCORD_CLIENT_ID` / `OWNER_DISCORD_IDS` are vars.
- Files:
  - `0008_auth.sql`: `users` (+ `role` user/staff/owner, `permissions` JSON), `sessions`, `accounts`,
    `verifications`. TEXT ids, ISO TEXT times (`parseDbTime` handles both formats).
  - `src/lib/auth.ts`: `getAuth()` (built from the Cloudflare env, once per isolate), snake_case field
    mapping, cookie cache 5 min, encrypted Discord tokens, owner bootstrap hook, `getSession()`.
  - `/api/auth/[...all]` route; `src/lib/auth-client.ts`; navbar `UserMenu` (session fetched in the
    browser so pages stay static).
- Ravish (Discord id `542347788248154112`) is `owner` in the **local** DB only.
- **Still to do:** client's first login on l4packs.com (→ owner), staff permissions,
  `can(user, flag)` helper, request votes per user. Open client question: 5 free downloads per day/month/total?
- Dev gotcha: Ravish's Chrome had an old service worker (`sw.js`, another project) on localhost:3000 that
  froze hydration. Unregistered on 4 Dec. If the UI ever looks stuck in dev, check DevTools → Application.

Other notes:
- **Git guard:** `~/.git-guard/check-injection.mjs` (Ravish's supply-chain guard, it runs before npm) was edited on 3 Dec with his permission.
  - `cloudflare-env.d.ts`, `worker-configuration.d.ts`, `.open-next/` and `.wrangler/` now skip the long-line check only; the real malware checks still run.
  - `cloudflare-env.d.ts` is also gitignored and is regenerated by `npm run cf-typegen` (runs as `predev` / `prebuild`).
  - **4 Dec (Ravish asked for it to be less strict):** the 1000-char long-line check now runs only on code/config extensions (`LENGTH_CHECKED`: js/ts/json/css/html/php/sh/py/yaml…). Markdown / text / CSV are skipped, because a long CLAUDE.md line had stopped `npm run dev`. Backup: `check-injection.mjs.bak-2026-12-04`. Still keep CLAUDE.md lines short (style rule).
- **Working mode is now fast mode for everything**, see the top note.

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

> **Superseded 4 Dec:** editpacks is no longer a reference at all (see the ⚠️ section at the top).
> The notes below describe the old design, which is being redesigned.

References (do NOT copy either one exactly — combine the best of both into something unique):
- ~~https://editpacks.org/ — clean layout and overall structure~~ (dropped 4 Dec).
- https://www.alphaaudios.xyz/ — take the **glassy design, smooth animations and premium feel**.

Rules:
- Clean **dark theme**, subtle **glass effects** (backdrop blur, soft borders), smooth animations, simple typography, premium modern look.
- Movie/series/anime/game cards use the **original vertical poster aspect ratio (2:3)** with consistent sizing.
- Layout must be clean and easy to navigate.
- **Fully responsive** (mobile + desktop), good performance, fast loading — optimise images, avoid heavy animation libraries where CSS will do.

### Design system (first set 27 Nov 2026, revised 28 Nov after client review — reuse on every page)
- **Client review round 1 (27 Nov):** only vertical 2:3 cards (no horizontal cards), one consistent poster size, use the **full screen width**, categories organised like editpacks (icon "Browse" tiles + one row per category), and a less common palette than black + purple.
- **Client review round 2 (28 Nov, after Phase A):**
  - More categories in Browse, like editpacks.
  - Music, SFX and the other resource pages.
  - A smaller, more compact navbar, while the page stays full width.
  - Livelier poster cards: smooth hover, subtle transitions, premium but not overdone.
  - Packs are uploaded as **R2 files (mp4/zip) primarily, plus an option to add Mega / Google Drive links**.
- **Client review round 3 (1 Dec):**
  - Smooth motion and animations on every page.
  - Better poster-card hover.
  - Browse redesigned in our own style ("looks almost identical to editpacks").
  - A site background.
  - The official logo.
  - All of these were built on 1 Dec; see Card motion, Browse, Motion and Logo below.
- **Feel (Ravish's feedback, 27 Nov): calm and clean, not loud.**
  - Keep sizes small: section titles ~1.5rem, hero title ~4rem max, compact buttons h-9…h-11.
  - Minimal glows, nothing overlapping.
  - The navbar must be near-opaque when scrolled.
  - The 28 Nov client feedback relaxed the hover rule, see **Card motion**.
- **Card motion (round 3, 1 Dec):** `PosterCard` and `PackCard` share `posterFrameClass()`. The motion CSS is in `globals.css` and is **unlayered on purpose**: Tailwind's `ring` is a box-shadow, and the utilities layer would otherwise beat the hover shadow.
  - On hover the frame lifts 6px and tilts toward the pointer (`<TiltLayer />` writes `--rx/--ry/--mx/--my` on the hovered `[data-tilt]` card).
  - `.poster-img` zooms to 1.1 and shifts against the pointer (parallax).
  - `.poster-edge` is a 1px lime border light that follows the pointer (mask trick).
  - `.poster-glare` adds a soft glare.
  - `.poster-shade` + `.poster-info`: an info panel slides up with staggered rows.
    - PosterCard shows the category chip, title (year), character names and "N packs →".
    - PackCard shows the character, source, and season/audio/duration/size.
  - `.poster-badge` hides on hover.
  - All hover rules sit inside `@media (hover: hover) and (pointer: fine)`. The 3D transform only applies while hovering, so idle cards stay crisp.
- **Motion (round 3):**
  - **Page transitions:** `<PageTransition>` in `SiteShell` wraps every page in React `<ViewTransition key={pathname}>` (classes `page-out` / `page-in`). The navbar has `viewTransitionName: site-header`, so it stays put.
  - **Poster morph:** cards carry `data-morph="poster-<slug>"` / `"pack-<id>"`. `<MorphLayer />` (a global capture click listener) gives *only the clicked* card's `.poster-frame` that name plus `view-transition-class: morph`. `TitleAside` has the same name via its `morph` prop.
    - Never set the name statically on cards: the same title appears in several rows, and duplicate names abort the transition.
    - The pack page aside now shows `pack.image`, so the morph is the same image.
  - **Rails:** `data-cards` sits on the Rail root. The cards stagger in, and the heading's `.heading-bar` grows.
  - **Grids and lists:** `.poster-grid` children and `.scroll-reveal` lists use CSS scroll-driven `animation-timeline: view()` (no JS). Browsers without support show them instantly.
  - **Other motion:**
    - `fade-up` now includes a blur.
    - The navbar has one sliding pill (`DesktopLinks`) that follows hover and returns to the active link.
    - The mega menu opens with scale + blur.
    - FilterChip has a press scale.
  - Reduced motion turns all of this off.
- **Site background (round 3):** `<SiteBackground />` is a fixed `z-index:-1` layer (`.site-bg`):
  - three slowly drifting radial glows (lime, teal, olive; transform-only animation)
  - a top-masked dot grid
  - grain
  - `body` has **no background** (only `html` does), otherwise the layer is hidden. Full-bleed headers (the hero, source/pack backdrops) must **mask-fade to transparent** at the bottom, not end on solid `ink-950`, or a visible seam appears.
- **Loading, speed and link previews (4 Dec, client request on Discord):**
  - **Measured first (live, desktop):** the homepage loaded ~9 MB of images (AniList 550 KB PNGs fetched 2–3× because of `?w=`, TMDB `original` backdrops) and fired 38 RSC prefetches on load. Ravish's ISP reaches Cloudflare in **Marseille (MRS)**, not India, adding ~150–300 ms per request. That can't be changed on the free plan, so cut requests and bytes instead.
  - **`IntentLink`** (`src/components/ui/intent-link.tsx`): every file imports `IntentLink as Link`. Use it for new links too.
    - It sets `prefetch={intent}`, which flips to `true` (a **full** prefetch) on pointerenter / touchstart / focus.
    - **`prefetchOnView`** (PosterCard, PackCard only; Ravish picked it on 4 Dec) also prefetches a card that stays ≥60% visible for 1 s after window `load`, via one shared IntersectionObserver. Cards that only scroll past are not prefetched.
    - Why: viewport prefetch fired ~38 requests per homepage view (Workers free quota: 100k/day). Hover-only gave ~2–2.5 s clicks live, because one request over the MRS route takes ~0.7 s.
    - Not on PackRow: those pack pages are mostly not prerendered, so prefetching them costs Worker CPU.
    - Don't use `router.prefetch(href)`: with `loading.tsx` it only fetches the skeleton, so the click still waits for content.
    - Result: homepage load fires 0 prefetches (was 38) and 12 scripts (was 23).
    - Click → content is still ~1.1–1.3 s in headless Chrome, before and after. That time is client CPU (two ~250–475 ms long tasks: React rendering the new page + the view transition), a possible later optimisation.
  - **`<NavProgress />`**: a 2px lime top bar on internal link clicks (shows after 120 ms, completes on pathname change). State lives on the DOM (`data-state`), no re-render.
  - **`loading.tsx`**: `(site)/loading.tsx` (poster grid), `[category]` (`CategorySkeleton`), `source/[slug]` and `pack/[id]` (`DetailSkeleton`), all in `ui/skeleton.tsx`.
  - **`.img-skeleton`**: a shimmer behind poster / thumbnail images (PosterCard, PackCard, PackRow, TitleAside, search). `<ImageLoadLayer />` sets `data-loaded` on load to stop it. Images never wait for JS.
  - **Splash** (`components/layout/splash.tsx`, CSS `.splash*`): the L4 outline draws, fills, "PACKS" reveals, a lime bar fills, gone by ~1.25 s. Pure CSS, `pointer-events: none`, the page loads underneath. **Once per session (Ravish's call):** `<SplashGate />` in `<head>` adds `html.no-splash` from `sessionStorage` before paint (`<html suppressHydrationWarning>`). Hidden for reduced motion. Modelled on editpacks' splash (word + bar, ~1.4 s), in our own style.
  - **Link previews:** `src/lib/seo.ts`. Every page uses `pageMeta({ title, description, path, image? })`, because Next shallow-merges metadata and a page-level `openGraph` would drop the layout's image. Root layout sets `metadataBase` (`https://l4packs.com`) but **no canonical / og:url** (they would be inherited by every page). Default image: `public/og.jpg` (1200×630 banner, 86 KB; generated once with puppeteer from an HTML template, not in the repo). Source / pack pages use `ogImage()`: R2 `og.jpg` when media is live, else TMDB w780 (WhatsApp skips images over ~300 KB). The shop (later) should use the same helper.
  - `next.config.ts`: `deviceSizes [640, 828, 1080, 1280, 1920]`, `imageSizes [96, 160, 256, 384]` (the old srcsets were ~250 KB of homepage HTML).
- **Layout:** full width. `shell` utility = page container (side padding `--gutter`: 16 → 24 → 40 → 56px, capped at `--shell-max` 2400px). Horizontal rows bleed to the screen edge with `rail-pad`. Do **not** use `max-w-6xl` centered columns.
- **Cards:** every card is 2:3 and uses `w-(--poster-w)` (`clamp(132px, 9vw + 60px, 252px)`) + `POSTER_SIZES` for `next/image`. `PosterCard` = source/title, `PackCard` = character pack (uses `pack.image`, a portrait).
- **Name/logo (1 Dec):** the client's official L4 mark (lime→green outline) + "L4PACKS" wordmark (`src/components/ui/logo.tsx`).
  - The mark is now an **SVG** (`src/components/ui/l4-mark.tsx`, `L4Mark` + `L4_MARK_PATH`), traced on 4 Dec from `src/assets/l4-mark.png` (~97% match). The gradient id comes from `useId()` because the mark appears several times on a page. The PNG (82 KB) stays only as the source asset.
  - `src/app/icon.png` is the favicon. `src/app/apple-icon.png` is the mark on a graphite tile. `favicon.ico` was removed.
  - If the client ever sends an official SVG, swap `L4_MARK_PATH`.
- **Colors (final, client picked 28 Nov):** **Lime**: electric chartreuse accent (`accent-400 #c3ef2e`) on neutral graphite (`ink-950 #09090a`). Ember and Gold were rejected and the preview palette switcher was removed. Values are CSS variables in `globals.css` `:root`, mapped to Tailwind via `@theme inline`. Use `accent-*`, `ink-*`, `bg-accent-gradient`, and **`text-on-accent`** for text on accent fills (lime is light, so never `text-white` on accent).
- **Fonts:** Bricolage Grotesque (display, `font-display`, 800), Geist (body), Geist Mono (labels/stats, `eyebrow` utility = mono uppercase tracked label).
  - **Self-hosted since 1 Dec** with `next/font/local`, as latin variable woff2 files in `src/app/fonts/`.
  - Before that, `next/font/google` silently fell back to Arial-like fonts whenever `next dev` started without reaching Google; it only logged to `.next/dev/logs`.
  - If the fonts ever look wrong, check that log first.
- **Navbar backdrop gotcha:** an element with `view-transition-name` becomes a backdrop root, so a `backdrop-blur` *inside* it can't see the page. That is why the `site-header` name sits on the `<nav>` itself, not on `<header>`.
- **Top 10 ranks (1 Dec, Ravish's call):** no big ghost numbers behind the cards (tried twice, didn't look good). The Top 10 is a normal Rail, and `PosterCard rank={n}` draws a small dark notch on the card's top-left ("#1"; top 3 in lime, the rest white). The status badge moves to the top-right when `rank` is set.
- **Utilities:** `shell`, `rail-pad`, `glass`, `glass-strong` (**solid** — for anything floating over content: pills, menus, dropdowns, palette. Ravish flagged see-through panels as unreadable; also a `backdrop-blur` nested inside another blurred element doesn't blur at all), `text-ghost` (faint filled display text — do NOT use `-webkit-text-stroke` outlines, the variable font shows overlapping contours), `grain`, `no-scrollbar`, `.shine` (button sweep).
- **Navbar (28 Nov):** a compact floating pill, `h-12`, capped at `max-w-[1120px]` and centred; the page stays full width.
  - Links: Home · Browse ▾ · Trending · Latest · Resources (Tools removed 5 Dec).
  - Browse ▾ opens a solid mega menu with Categories (2 columns) on the left and Resources on the right.
- **Building blocks:** `PosterCard`, `PackCard`, `Rail` (full-width snap row: heading + optional actions + arrows + "View all"), `SectionHeading` (accent bar + title + mono `meta` count), `Browse` (round 3 redesign: row 1 has the 10 category tiles, each with a fan of its 3 most-downloaded posters (`.fan` / `.fan-card` with `--i` / `--d`) that opens on hover or when active; row 2 has the 4 resources, Tools and 5 shortcuts as pills, and the audio pills have an `.eq-mini` equalizer that animates on hover. Phones scroll each row sideways; from md up both rows are 5-column grids, and categories go to 10 columns at 2xl. The `active` prop highlights a tile on category pages), `Reveal` (scroll fade-up), badges (`StatusBadge`, `TypeBadge`, `QualityChip`), `SearchPalette` (Ctrl/Cmd+K, `/`, or `openSearch(query)` from `lib/utils`).
- **Homepage order:** Hero → Browse → Top 10 trending → New this week → Latest packs (tabs) → Anime → Movies → Request strip → TV Series → Games → Audio & resources strip → Manga → Sports → Streamers → K-Pop → Actors & celebrities → Footer (Tools strip removed 5 Dec).
- **Categories (10, 28 Nov):** anime, movie, series, game, manga, sports, streamer, kpop, actor, celebrity.
  - Each `Category` has a `groupLabel` ("Characters", or "Roles" / "Moments" for real people).
  - `people`: no release year on cards; the source page shows "Active since".
  - `ambient`: manga and people have no wide art, so the hero, source page and pack page use a blurred poster plus a large faded portrait instead of a backdrop.
  - People images are TMDB profile photos (fetched in Ravish's Chrome on themoviedb.org). Manga images are AniList covers and banners.
- **Page structure** (Phase A, modelled on editpacks):
  - Every public page lives in `src/app/(site)/`, whose layout wraps it in `SiteShell` (navbar, footer, floating request, search palette). The root `app/not-found.tsx` renders `SiteShell` itself.
  - **Category page** `/[category]`: Hero (top 5 of the category) → `Browse` (active tile) → `TitleGrid` (H1 + scoped search, "New this week" row, sort chips, `poster-grid`, Load more).
  - **Source page** `/source/[slug]`: faded backdrop → sticky `TitleAside` (poster + details) → `PackBrowser` (search, Type/Season/Character chips, packs grouped by character with `#c-<slug>` anchors, `PackRow` list) → "More …" row.
  - **Pack page** `/pack/[id]`: same aside (pack details) → title + tags → `PreviewPlayer` → `PackActions` (Download + Copy link) → "More {character}" rows. Download and preview are honest demos until R2 is connected.
  - **Other pages:**
    - `/search?q=`: `SearchResults`, with tabs All / Titles / Characters / Packs.
    - `/request`: `RequestForm` (prefilled from `?q=`) + `RequestBoard` (votes, status filter).
    - `/tools`: coming-soon page.
    - **Resources (28 Nov):**
      - Pages: `/resources` (hub), `/music`, `/sfx`, `/voice-lines`, `/pictures`. Each uses `ResourceHeader` (H1 + tabs between the resource pages).
      - Mock data is in `src/lib/mock-resources.ts`.
      - Audio lists use `AudioRow`: a waveform fills while it "plays", only one row plays at a time (`audio-store.ts`), and Download confirms. All of this is an honest demo with no real audio yet.
      - SFX is grouped into folders. Voice lines are grouped by title. Pictures is a square grid; the 16:9 stills need large `sizes`, otherwise they render blurry.
    - `/trending` and `/new`: both reuse `TitleGrid`.
    - `/packs?type=`: `PackGrid` of 2:3 `PackCard`s.
  - Pack lists use `PackRow`, not cards.
  - Shared search logic is in `src/lib/search.ts`.
  - The URL-reading pages (`/packs`, `/search`, `/request` form) wrap their client parts in `<Suspense>` with a `Skeleton` / `PosterGridSkeleton` fallback.
  - Pack pages prerender only the 12 curated packs. The rest render on first visit. With 120 titles the build takes ~2–4 min, slower while a `next dev` is also running.
- **Next 16 gotchas** (Cache Components is **off** since 3 Dec, because of Cloudflare; see §4. Do not use `'use cache'`, `cacheLife` or `cacheTag`):
  - Dynamic routes use `generateStaticParams` and `notFound()`. Unknown params now return a real HTTP 404.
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

### Client's full requirements list (2–3 Dec 2026, Discord) — scope NOT yet agreed
The client created a separate Cloudflare account for L4Packs and invited Ravish (Workers, D1, R2 permissions). He then sent a long list and asked us to keep all of it in mind while building the backend. Which items go now and which later is still to be discussed. Most of these are **beyond the ₹10k scope** and need separate pricing.
- **Login:** Discord-only login and registration for everyone, so visitors get accounts. Later: link to his Discord server and auto-assign premium roles from active subscriptions.
- **Subscriptions:**
  - Free users get 5 downloads. Per day, month or lifetime is still to be asked.
  - Premium gets unlimited downloads and skips the gateway.
  - Plans, prices and discount codes are editable in the admin.
- **Download gateway:**
  - Download goes through a separate gateway page with sponsor video/image and a countdown.
  - The admin can turn it on or off.
  - Links are protected and the limit can't be bypassed.
- **Shop:** project files, presets and bundles. Payments from India and abroad. Users can access what they bought.
- **Sponsors:** cards like editpacks with custom image, video, link and placement. Impressions and clicks are tracked, and each sponsor can be turned on or off.
- **User profile:** download history, favourites, remaining free downloads, subscription status, purchases.
- **Scenepack management:** TMDB import, R2 uploads, Mega/Drive links, multiple quality options, duplicate prevention, editing existing packs.
- **Admin:**
  - The owner keeps full control, with custom staff and uploader permissions.
  - Manages users, subscriptions, sponsors, shop, download limits, categories, requests, banners and featured content.
  - Analytics: traffic, downloads, revenue and subscriptions.
  - No public creator dashboard.
- **Other:** automatic DB backups, bot/spam protection, SEO + Google Analytics, migration from the old site, Cloudflare usage/cost monitoring, and later automatic Discord announcements for new uploads.
- He wants everything manageable from the admin without code changes.
- Reference: the editpacks Discord. He is on their staff and can share more.

### Out of scope for now
- Tools (placeholder only)
- Anything not listed above → future phases (paid separately / as agreed)

## 4. Tech stack (decided 28 Nov 2026)

Already in repo:
- Next.js 16 (App Router, `src/app`), React 19, TypeScript
- Tailwind CSS v4 (via `@tailwindcss/turbopack`)
- `next.config.ts`: `reactCompiler`, a custom image loader, and `initOpenNextCloudflareForDev()` (it gives `next dev` and `next build` the local D1). Cache Components is **off**, see below.

> **Stack changed (2–3 Dec 2026, client confirmed): everything on Cloudflare.** Hosting is **Cloudflare Workers** (OpenNext), the database is **Cloudflare D1** (SQLite, *not* Postgres), and files are **R2**. The client owns the Cloudflare account ("L4packs.admin@gmail.com's Account", id `18c669a9f0c3796db6d5c5e26f1cbfa9`) and Ravish is a member. `wrangler login` was granted to that account only. Neon, `pg` and Vercel are no longer used; the Neon `l4packs` project and the Vercel `l4-packs` project can be deleted once the Cloudflare deploy works.
> - **Cache Components is off (3 Dec).** On workerd every page hung with a 500 ("Worker's code had hung"; opennextjs-cloudflare PR #1318).
>   - Caching uses the previous model: `unstable_cache(fn, key, { tags, revalidate })` around DB queries, plus `export const revalidate = N` (ISR) on pages.
>   - Unknown slugs now return a real 404.
>   - Worker size is 6.3 MB raw, 1.3 MB gzip, under the free plan's 3 MB limit.
> - **OpenNext files:**
>   - `wrangler.jsonc`: worker `l4packs`, `nodejs_compat`, and these bindings:
>     - ASSETS.
>     - D1 `DB` (database `l4packs`, id `f9b3e9ce-c60e-4347-a6b7-58121f70530a`, region APAC, `migrations_dir: src/db/migrations-d1`), plus `NEXT_TAG_CACHE_D1` (same DB).
>     - R2 `NEXT_INC_CACHE_R2_BUCKET` / `FILES` / `MEDIA`.
>     - Service `WORKER_SELF_REFERENCE`.
>   - `open-next.config.ts` (since 3 Dec, after R2):
>     - **R2 incremental cache** wrapped in the regional cache, + D1 tag cache + memory queue + `enableCacheInterception`.
>     - Before R2 it was the read-only static assets cache.
>     - The cache is only populated by `opennextjs-cloudflare preview` / `deploy`, **not** by a bare `wrangler dev`, which gives `x-nextjs-cache: MISS`.
  - Scripts: `npm run preview` (local Worker on :8787) and `npm run deploy` (build + deploy to Cloudflare).
>   - `cloudflare-env.d.ts`: env types from `npx wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts`. Rerun it after editing `wrangler.jsonc`.
>   - Wrangler also loads `.env.local` into the local worker, so the old `DATABASE_URL` can be deleted from it.
> - **Images (3 Dec):** `next/image` uses a **custom loader** (`src/lib/image-loader.ts`), with no server-side resizing and no Cloudflare Images binding.
>   - With the binding, the local preview took 1.7–4.8 s per image. Cloudflare Images is also billed: 5k transformations a month free, then $0.50 per 1k.
>   - TMDB URLs are rewritten to the nearest TMDB size (w92…w1280); other hosts are served as they are.
>   - **4 Dec: own images on R2.** Homepage images went from ~9 MB / 62 requests to **1.24 MB / 43**.
>     - `npm run media:sync [-- --upload]` (`scripts/media-sync.ts`) downloads every mock image (191 unique) into `.wrangler/media/`.
>     - It makes WebP 320/640/1280 plus a 1200×630 `og.jpg` (L4 mark badge; portraits get a blurred-bg layout).
>     - It uploads to `l4packs-media` with wrangler (4 parallel, with retry).
>     - Keys come from `mediaKey()` in `src/lib/media.ts` (`tmdb/<file>`, `anilist/<file>`, `steam/<appid>-<file>`), so there is no URL map in the client bundle.
>     - `media.l4packs.com` is the bucket custom domain (Ravish connected it in the dashboard on 4 Dec, min TLS 1.2; the r2.dev URL stays off). All 764 files are uploaded and the edge caches them (MISS → HIT).
>     - `MEDIA_URL` defaults to that domain. Set `NEXT_PUBLIC_MEDIA_URL=` (empty) to fall back to TMDB sizes / the original URLs. The root layout calls `preconnect(MEDIA_URL)`.
>     - Fallback rules: AniList/Steam ignore `?w=`, so the loader returns their URL unchanged (no duplicate downloads). TMDB is capped at w1280.
>     - Phase D uploads should produce the same sizes.
> - **Windows:** the OpenNext build needs Windows **Developer Mode** on (symlink `EPERM` otherwise). It is on.
> - **Account permissions (3 Dec):** Ravish's member role has D1 + Workers but **no R2** ("No Access"), and it **cannot create the account's workers.dev subdomain**.
>   - Both `wrangler deploy` and the dashboard failed silently.
>   - The client has to grant Super Administrator, or set the subdomain and activate R2 himself. R2 activation needs a card even on the free tier.
> - **Search** will use SQLite FTS5 instead of `pg_trgm`, so there is no typo tolerance. D1 limits on Workers Paid are 10 GB per DB; the free plan allows 5M reads and 100k writes a day.

Goal: **lowest monthly cost without hurting performance.**
| Need | Decision | Why |
|---|---|---|
| Hosting | **Cloudflare Workers** via `@opennextjs/cloudflare`. Workers Paid ($5/mo) when needed: the free plan has a 3 MB bundle limit and 10 ms of CPU per request | Client wants everything on Cloudflare; cheapest |
| Database | **Cloudflare D1** (SQLite), binding `env.DB` | Included in the Workers plan; fast from a Worker (no network hop to another provider) |
| DB access | **Raw parameterized SQL through the D1 API, no ORM**: `db.prepare(sql).bind(...).all<Row>()` / `.first()` / `.run()` | Same "know your SQL" approach Ravish learned with `pg` |
| Migrations | Wrangler's built-in D1 migrations: numbered `.sql` files in `src/db/migrations-d1/`, tracked in its `d1_migrations` table | One tool, schema visible in git |
| File storage | **Cloudflare R2**: private `files` bucket (pack zips) + public `media` bucket (posters/previews, custom domain) | No egress fees. 10 GB free, then ~$0.015/GB-month |
| Uploads | Presigned **multipart** uploads browser → R2, with Uppy (`@uppy/aws-s3`) in the admin only | 1–7 GB files never pass through our server; resumable, with progress |
| Downloads | `/api/download/[id]` → count +1 → 302 to a ~5-min presigned GET URL | Prevents hotlinking, enables download counts |
| Images | Custom `next/image` loader; sharp at upload (2–3 sizes) → R2 `media` | No runtime image transformation cost |
| Auth | **Better Auth** with **Discord login** (client, 3 Dec: Discord-only for everyone), on D1 | Free, self-hosted, secure |
| Permissions | Own model: `role` (owner/staff) + permission flags stored as JSON text; `can(user, "pack.delete")` checked in every server action | Exactly the granular control the client asked for |
| Search | SQLite **FTS5** | No paid search service |
| Metadata import | TMDB (movies/series), AniList (anime), SteamGridDB (game 2:3 posters) — or manual | Saves admin time; must credit TMDB |
| Caching | `unstable_cache` + tags, `revalidateTag` on admin writes, ISR `revalidate` on pages | Public pages stay static-fast; works on Cloudflare |
| Spam/abuse | Cloudflare Turnstile + rate limiting on request form and downloads | Free |

**Raw SQL rules (D1 / SQLite):**
- Always use `?1, ?2` params with `.bind()`; never interpolate values into SQL. The seed generator is the only exception: it writes literals from our own mock data.
- Never use `SELECT *`; list the columns.
- All SQL lives in `src/db/queries/*.ts` (`import "server-only"`). Get the DB with `await getDb()` from `src/db/d1.ts`. Hand-written row types go in `src/db/types.ts`.
- Multi-step writes go in `db.batch([...])`. D1 has no `BEGIN`/`COMMIT`; a batch is one transaction.
- Use `COUNT(*) OVER()` for paginated totals (SQLite supports window functions).
- **SQLite types:**
  - Every table is `STRICT`.
  - Ids are `INTEGER PRIMARY KEY` and come back as JS **numbers**.
  - Booleans are `INTEGER` 0/1 with a CHECK.
  - Times are `TEXT` in UTC (`CURRENT_TIMESTAMP` → `"2026-12-03 02:59:14"`); convert with `parseDbTime()` from `types.ts`. Days are `TEXT` `YYYY-MM-DD`.
  - Slug checks use `slug <> '' AND slug NOT GLOB '*[^a-z0-9-]*'`.
  - Arrays are JSON in `TEXT`.

**Layout:** `src/db/{d1.ts, seed.ts, migrations-d1/, queries/, types.ts}`. Scripts:
- `npm run db:migrate` / `db:migrate:remote` apply the migrations locally / on Cloudflare.
- `npm run db:seed` / `db:seed:remote`: `seed.ts` writes `.wrangler/seed.sql` (deletes all content, then batched INSERTs with explicit ids), and wrangler executes it.
- Ad-hoc SQL: `npx wrangler d1 execute DB --local --command "…"`. The local DB lives in `.wrangler/state/`.
- `npm run preview` builds and serves the real Worker locally on :8787. `next dev` also reads the local D1.
- The old Postgres files (`pool.ts`, `migrate.ts`, `check.ts`, `migrations/001–008`) were deleted on 3 Dec; they are in git history (commit `9a56531`).

Rough monthly cost: $5 (Workers Paid, once needed) + R2 storage beyond 10 GB + domain (~₹800–1000/yr).

## 5. Data model (draft — finalise in Phase B)

- **categories**: anime | movies | series | games | manga | sports | streamers | kpop | actors | celebrities (admin-editable list; plus `group_label`, `people`, `ambient` flags)
- **sources**: title, slug, category, year, description, poster/backdrop keys, tmdb/anilist id, status (new/working/remaking), featured, published
- **characters**: name, slug, image, belongs to a source
- **packs**: type (`scenepack` | `clippack`), source, character, quality (1080p/2K/4K/REMUX), season label ("S1 EP2", "S2", "Chapter 3"; none for films), audio (dub/sub, anime only), duration, clips, size, credit (who cut it), description, **host** (`r2` | `mega` | `drive`) + R2 file key **or** external URL (client, 28 Nov: R2 uploads first, Mega/Drive links as an option), preview clip, status (draft/published), uploaded_by, timestamps. These fields come from the editpacks pack rows.
- **resources** (28 Nov): audio files (music with a genre kind, SFX with a folder, voice lines linked to a source + character) and pictures. They have the same storage options as packs.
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
| **A** ✅ 28 Nov | Public pages with mock data: category, source, pack detail, search, request, Tools "coming soon", /trending, /new, /packs, 404. **Being redesigned from 5 Dec** (editpacks complaint) | — |
| **B** ✅ 1 Dec, redone on **D1** 3 Dec; R2 pending | Backend foundation. First version: Postgres + `pg` (1 Dec). Rebuilt on Cloudflare D1 on 3 Dec: migrations 0001–0007, seed, `/request` wired, Worker deploy setup. Still pending: R2 and the first deploy (both wait on the client's permissions) | ✅ Answered 28 Nov: R2 files + optional Mega/Drive links |
| **R** 🔄 5 Dec | **Frontend redesign** (top priority, see RESUME HERE): own identity, page by page, live deploys | Client approves homepage + pack page designs first |
| **C** 🔄 5 Dec (login LIVE) | Auth + permissions: Better Auth with **Discord login for everyone** (client, 3 Dec), owner bootstrap, staff permissions | Answered 3 Dec: Discord-only, and visitors get accounts. Still open: are the 5 free downloads per day, per month, or in total? |
| **D** | Admin panel: dashboard, sources (TMDB/AniList import) + characters, pack upload, requests, staff & permissions, homepage content | Editpacks admin walkthrough (client offered) |
| **E** | Wire public pages to the DB: downloads, search, caching, SEO (metadata, sitemap, OG images) | Requests via site form, Discord, or both? |
| **F** | Launch: migrate old content, domain, production deploy | Old content size/location, domain, logo, final name, monetisation |

### D1 switch log (3 Dec 2026)
- Ravish typed `0001_categories.sql` himself (the SQLite version of 001 + 008, `STRICT`, GLOB slug check), applied it locally, and inserted the first row. Concepts taught: SQLite types, `STRICT`, UTC `TEXT` time, `--local` vs `--remote`, `d1_migrations`.
- Claude did the rest in fast mode:
  - Migrations `0002`–`0007`.
  - The new `seed.ts` (it generates the SQL file).
  - `src/db/d1.ts` and `/request` reading from D1.
  - Removed `pg`.
- Local D1 seeded: 10 categories, 116 sources, 446 characters, 1156 packs, 8092 pack_downloads, 10 requests, 106 resources.
- `/request` was verified in both `next dev` and the Worker preview.
- **Remote D1 migrated and seeded (3 Dec)**, with Ravish's go-ahead. The counts match local. The remote seed took ~13 s and wrote ~31k rows (the free plan allows 100k writes a day), so don't re-run `db:seed:remote` casually.

### Phase B teaching log (historical: Postgres; superseded by D1 above)

**Setup**
- **Database:** local PostgreSQL 18.3. In pgAdmin it is the server "PostgreSQL 18" (`localhost:5432`, user `postgres`), and our database is `l4packs`. Ravish created it in pgAdmin and we read the generated `CREATE DATABASE` SQL together.
- ⚠️ The pgAdmin server **"sds-qr"** is his company's **remote** server (it holds the HR portal DB). Never touch it.
- **`.env.local`:** Ravish typed `DATABASE_URL` himself. Never read or print the password. Check only the format.

**Steps done**
1. Installed `pg`, `@types/pg` and `tsx` (dev).
2. Added `src/db/pool.ts`:
   - `pool` (cached on `globalThis` in dev)
   - `query()`
   - `withTransaction()`
3. Added `src/db/check.ts`. It passes.
4. Added `src/db/migrate.ts`:
   - It keeps a `_migrations` table.
   - Each pending file runs inside a transaction.
   - Ran it: nothing was pending yet, and `_migrations` exists.

**Step 10 ✅ done (30 Nov):** `001_categories.sql` migrated. His first try used `{ }` instead of `( )`; the transaction rolled it back, and we taught that.

**Step 10b ✅:** re-run said "Nothing to run". On 30 Nov we also showed him the full DB design overview: tables, FKs, ON DELETE RESTRICT for packs, the host CHECK, and the build order.

**Step 11a/b ✅:** inserted the `anime` row (after fixing double quotes → single quotes) and SELECTed it. We also explained pgAdmin's Execute query vs Execute script, and why timestamptz shows +05:30.

**Step 11c ✅:** he hit the PK, CHECK and NOT NULL errors. He said he understood the UNIQUE slug one. We taught SQL state codes 23505, 23514 and 23502 (for friendly admin errors later).

**Step 11d ✅:** UPDATE + RETURNING worked. He first quoted the RETURNING columns as `'id'` and got literals back, which taught the quote rule. He also did the BEGIN / UPDATE / ROLLBACK demo.

**Step 12 ✅ (30 Nov):** `002_sources.sql` migrated. We explained that `ON DELETE RESTRICT` blocks deleting the parent, and compared it with CASCADE and SET NULL.

**Step 12b ✅:** FK practice done. Naruto is source id 1. He hit the FK errors 23503 and the RESTRICT error.

**Step 13 ✅ (30 Nov):** `003_characters.sql` migrated, and the file is correct.

**Step 13b ✅ (1 Dec):** we re-explained that `ON DELETE` is the trigger and `CASCADE` / `RESTRICT` is the action, and taught JOIN from scratch with tiny tables. He then said "go ahead", so we assumed the practice queries were done.

**Step 14 ✅ (1 Dec):** `004_packs.sql` migrated, and the file is correct.

**Step 14b ✅ (1 Dec):** the host CHECK test, the 3-table JOIN and the LEFT JOIN vs JOIN comparison are all done. The test packs are in the DB: one R2 pack for Itachi and one Mega pack with no character.

**Step 15 ✅ (1 Dec):** `005_pack_downloads.sql` migrated, and the file is correct.

**Step 15b ✅ (1 Dec):** UPSERT, identity gaps and the GROUP BY / SUM top-this-week query are done.

**Step 16 onward: Claude finished Phase B's schema and seed on 1 Dec, at Ravish's request ("phase B tum complete krr do").** These files were written by Claude, not typed by Ravish, so walk him through any of them if he asks.
- `006_requests.sql`
  - `ON DELETE SET NULL` on `category_id` and `pack_id`.
  - `votes` is a plain counter. Vote dedupe (a `request_votes` table) is decided in Phase C/E, together with the visitor-accounts question.
- `007_resources.sql`
  - One `resources` table with `kind` = music / sfx / voice-line / picture.
  - Kind-specific columns: `artist`, `music_kind`, `folder`, `source_id`, `character_id`.
  - A `resources_kind_fields` CHECK and the same host CHECK as packs.
  - Plus a `resource_downloads` table (daily rows).
- `008_category_flags.sql`: an `ALTER TABLE` that adds `group_label`, `people` and `ambient`.
- `src/db/seed.ts` (`npm run db:seed`)
  - It TRUNCATEs every content table with `RESTART IDENTITY CASCADE`, then inserts all the mock data in one transaction.
  - It refuses to run unless `DATABASE_URL` points at localhost, or `--force` is passed.
  - Mapping:
    - Mock pack downloads are split across 7 daily rows using `generate_series`.
    - R2 packs get `file_key = packs/<mockId>.zip`.
    - Mega / Drive packs get fake links.
    - `ago` is converted into a timestamp.
  - Result: 10 categories, 116 sources, 446 characters, 1156 packs, 10 requests, 106 resources. Seeding takes ~3 s.
  - Ravish's practice rows (Naruto etc.) were wiped by the seed.
- `src/db/types.ts`: `RequestStatus` and `RequestRow`. Note: pg returns `bigint` ids as **strings**.
- `src/db/queries/requests.ts`
  - `listRequests()` uses `'use cache'` + `cacheTag("requests")` + `cacheLife("minutes")`, with a LEFT JOIN to categories.
  - `ago` is computed inside the cached function, because Cache Components forbids `Date.now()` during render.
- **`/request` reads from the DB** (the first wired page). `DbRequestBoard`, an async server component inside `<Suspense>`, passes the rows to the client `RequestBoard` (now prop-driven, with a `rejected` status).
- Installed `server-only`.
- ⚠️ **Any build now needs `DATABASE_URL`.** A Vercel preview deploy will fail until Neon is set up and the env var is added there. Don't push to the preview without that.
- **Still open in Phase B:** R2 buckets and env vars. These need Ravish's or the client's Cloudflare account, so ask who owns and pays for it.
- **1 Dec, later:** Ravish dropped every table by hand in pgAdmin (to learn the FK drop order and `information_schema.tables`), then re-ran migrate + seed. Phase B is committed but **not pushed**.
- **Neon setup (1 Dec):**
  - Neon project `l4packs` is on AWS `us-east-1`, with Postgres only. The other project in that Neon org, `local-circles`, isn't ours, so don't touch it.
  - `.env.neon` holds the **direct** URL with `sslmode=verify-full`. Never print it. Scripts use `npx tsx --env-file=.env.neon src/db/<script>.ts`.
  - The **pooled** URL is for Vercel.
  - We taught pooled vs direct (serverless vs VPS), and why there are two env files (safe default).
  - Migrate (8 files) and seed (`--force`) both ran on Neon. The seed takes ~10 min from India because of ~3500 round trips. Batching it is an optional later improvement.
  - N5 ✅: he checked the tables in the Neon console.
  - N6 ✅: Vercel project `l4-packs` (Hobby) has `DATABASE_URL` set as a Secret for Production + Preview, using the pooled URL with `verify-full`.
  - N7 + N8 + N9 ✅ (1 Dec): the push built Ready in 28 s. https://l4-packs.vercel.app/request shows the request board from Neon. **The remote DB is live.**
  - Still open: R2 (needs the Cloudflare account owner). Phase C (auth) can start meanwhile.
- **Mock URLs vs DB ids:** the mock pack ids (`jujutsu-kaisen-1a`) are not in the DB. Pack URLs become `/pack/<numeric id>` when the pages are wired in Phase E.

**Original Step 15 brief (for reference):** he writes `005_pack_downloads.sql`.
- New concepts:
  - The `date` type.
  - A composite `PRIMARY KEY (pack_id, day)`.
  - One row per pack per day, instead of a row per download or a counter on `packs`.
  - CASCADE for stats.
- Next is 15b: the UPSERT practice `INSERT … ON CONFLICT (pack_id, day) DO UPDATE SET downloads = pack_downloads.downloads + 1`, then a GROUP BY / SUM "top this week" query.

**Original Step 14 brief (for reference):** he writes `004_packs.sql`.
- New concepts:
  - `bigint` for `size_bytes` (7 GB is more than integer's max of 2.1B).
  - Store raw values (`duration_seconds`) and format them in the UI.
  - A multi-column CHECK (`packs_host_target`): r2 → `file_key`, mega/drive → `external_url`.
  - `IS NULL` / `IS NOT NULL`.
  - A composite index `(status, published_at DESC)`.
- `uploaded_by` is added later with ALTER in Phase C, once the users table exists.

**Original Step 13 brief (for reference):** he writes `003_characters.sql`.
- New concepts: `ON DELETE CASCADE`, the FK type must match (`bigint`), and the composite `UNIQUE (source_id, slug)`. That unique constraint's index also serves the FK, so no extra index is needed.

**Original Step 12 brief (for reference):** he writes `002_sources.sql`.
- New concepts: identity id, `REFERENCES` + `ON DELETE RESTRICT`, `boolean`, `CHECK (x IN …)` (passes on NULL), and an index on the FK column.
- `characters` comes next as `003`.
- Later, `categories` needs `group_label`, `people` and `ambient`. Add them with an `ALTER TABLE` migration, which teaches ALTER.

**Original Step 10 brief (for reference)**
- Ravish creates `src/db/migrations/001_categories.sql` himself.
- The SQL was already given to him. It has these columns, and it deliberately stores no counts, because counts are derived:
  - `id text PRIMARY KEY` (values `anime`, `movie`, `series`, `game`)
  - `slug text NOT NULL UNIQUE`, with `CONSTRAINT categories_slug_format CHECK (slug ~ '^[a-z0-9-]+$')`
  - `label`
  - `plural`
  - `description text NOT NULL DEFAULT ''`
  - `sort_order integer NOT NULL DEFAULT 0`
  - `created_at timestamptz NOT NULL DEFAULT now()`
- He runs `npm run db:migrate` and sends the output.
- Then he refreshes Tables in pgAdmin and checks `categories` and the 1 row in `_migrations`.

**Next steps**
1. INSERT / SELECT / UPDATE practice in the pgAdmin Query Tool, including deliberately hitting a CHECK error and a UNIQUE error.
2. `sources` + `characters`, to teach foreign keys and `ON DELETE`.
3. `packs`. Store `host` plus either an R2 file key or an external Mega / Drive URL; the client wants both.
4. `requests` + `pack_downloads`.
5. Seed from mock data.
6. `src/db/queries/` + `types.ts`.
7. Wire one public page to the DB.

**Concepts already taught**
- Server vs database vs schema vs table
- Host, port and user; connection string
- Pool; `$1` params (SQL injection)
- Transactions (`BEGIN` / `COMMIT` / `ROLLBACK`, the `fn(client)` callback)
- Migrations: the `_migrations` record lives *inside* the DB, so a fresh DB re-runs every file
- `text`, `integer`, `timestamptz`
- `PRIMARY KEY`, `NOT NULL`, `UNIQUE`, `DEFAULT`, `CHECK`

## 7. Open questions (ask the client)

- Do normal visitors need **accounts** (login, favorites, request history), or is the public site fully anonymous?
- How do **pack requests** work — form on the site, Discord, or both?
- ~~**Existing content**~~ → **Answered 26 Dec:** no migration, the client uploads everything again.
- ~~Are packs stored as files or as links?~~ → **Answered 28 Nov:** both. R2 direct uploads (mp4/zip) first, with an option to add Mega / Google Drive links.
- **Monetisation**: ads, link shorteners, or none? (Affects hosting choice.)
- Brand assets: logo, preferred colors/fonts, final name (**L4Packs** vs **L4 Scenepack**), domain.
- Access to the editpacks uploader interface (screenshots / screen share) for the admin panel reference. → **Client offered (28 Nov):** he is a staff member at editpacks and will walk Ravish through their admin panel. Ask him when Phase D (admin panel) starts.
- Ask these one phase at a time as development reaches them, not all at once (Ravish's call, 28 Nov).

## 8. Timeline & communication

- Work started 25 Nov 2026. Core version estimated at 7–10 days; the rest in phases.
- Share progress with the client regularly; homepage preview first.
