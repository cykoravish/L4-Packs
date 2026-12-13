# Client feedback: final design round (received 12 Dec 2026, after the full-redesign deploy)

The client's own words are summarised here as a checklist. Tick items off as they ship.
He also said: check editpacks.org pages only to understand **what a page is for**, never copy
their design or layout. Design phase first, then functionality / backend. No rush: "I would
rather have everything well designed and working smoothly". He has another project for Ravish
after L4Packs.

## A. Fixes to existing pages

- [x] **1. Scenepack + combined clip pack page:** the main 16:9 preview is too big (almost the
  whole screen). Make it compact; balance preview vs pack info + download. Same design, better
  proportions.
- [x] **2. Separate clip pack page:** remove the big preview / main thumbnail completely.
  - Clip library moves to the top: **clip library left (main content), pack info + download right**.
  - Full ZIP + selected ZIP, per-clip select + download.
  - Clip click → the existing clip popup, unchanged (he likes the popup + selection system).
  - Users must be able to pick clips right away, no scrolling past a preview.
  - Only for separate clip packs.
- [x] **3. Download gateway page:** sponsor stage too big. Make it compact, but still room for
  sponsor images / videos. Keep the right side (info, countdown, free counter, premium card).
  The whole page should fit a desktop screen without scrolling.

## B. Navbar + footer

- [x] **4. Navbar redesign** (current one "too basic"). Easy access to: home, categories (anime,
  movies, series, games + the rest), creator kit / resources, requests, **L4 Premium**, search,
  **Discord community**, user account menu. Dropdowns are fine to keep it compact. Desktop +
  mobile.
- [x] **11. Footer:** organised, not too big. Links: pack categories, creator kit, creators,
  L4 Premium, support us, advertise, about, contact, terms, privacy, DMCA, Discord + socials.

## C. New pages (design now, wire up in the functionality phase)

- [x] **5. Creators page** + **creator profile**. Card = avatar, username, role, verified badge
  (approved creators), total packs, total downloads. Profile = all packs by that creator.
  No socials, followers, likes or extra stats. Simple and compact.
- [x] **6. L4 Premium page:** free vs premium. No prices yet.
  - Free: browse + search, pack previews, limited downloads, download history, downloads via
    the sponsor gateway (when enabled).
  - Premium: everything in free + unlimited downloads, gateway bypass, direct downloads, no wait.
- [x] **7. Support us page:** contribute packs, contribute resources, share with editors, join
  Discord, promotions + partnerships. No donations / payments.
- [x] **8. Advertise page** (important: sponsorships = main monetisation).
  - Audience + opportunities.
  - Stats section: monthly visitors, monthly page views, monthly downloads, registered users,
    total packs, Discord members. **Must come from real data later, not fake numbers.**
  - Placements: pack page sponsor cards, download gateway, homepage / category placements.
  - Inquiry form: brand / product, website, contact name, email, est. monthly budget, message.
    Wire to business email or admin panel in the functionality phase.
- [x] **9. About page** (what L4Packs is, how it helps editors) + **Contact page** (support,
  business, partnerships; official emails + Discord).
- [x] **10. Legal:** Terms of Service, Privacy Policy, DMCA / Copyright Removal (how to submit a
  removal request + contact). Layout and structure now; the client finalises the text before
  launch.
- [x] **12. Account pages:** profile, download history, my uploads, subscription management,
  account settings. The user menu links to all of them. Admin dashboard + staff permissions are
  discussed separately in the functionality phase.

## D. Functionality decisions (build later, keep in mind now)

- **13. ZIP:** our plan is approved (built while downloading, nothing stored). Before finalising,
  test with real separate clips and big 4K packs, **including ZIPs over 4 GB**. Check:
  - selected ZIP = only the picked clips; full ZIP = all clips;
  - original files and quality unchanged;
  - no excessive memory use on large downloads;
  - no ZIP files stored in R2;
  - failed / interrupted downloads handled properly;
  - watch Cloudflare usage + cost during testing.
- **14. Login + limits:**
  - Guests can browse, search and preview without logging in.
  - **Discord login required to download or upload.**
  - **5 free downloads per day** for now; the limit **and** the reset period are configurable
    in the admin panel.
  - One download request = 1 download, however many clips are in the ZIP.
  - Premium = unlimited + gateway bypass.
  - Gateway on/off and countdown length are configurable in the admin panel.
- He asked us to keep track of **all** earlier functionality requirements too (see CLAUDE.md §3
  "Client's full requirements list" and `docs/pack-system-spec.md`).

## E. Follow-up round (12 Dec evening, after the batch deploy)

"The design looks much better now." He wants the design phase **fully** finished (desktop + mobile
optimised, consistent everywhere) before backend + the Discord server setup. No rush.

- [x] **15. Pack page: source info on the left.** Lots of empty space on the sides (his screenshot:
  `/pack/...` Bruce Wayne, The Batman, at a wide desktop). Add a compact source section on the
  left: source poster, name, release year, category, and a button "view all packs from this
  source". Don't force extra elements where the layout already looks good.
- [x] **16. Site-wide pass:** fix unnecessary empty space / layout issues anywhere; check desktop
  + mobile consistency.
- [x] **17. Our own review:** any important page, design element or user flow he may have
  forgotten → review and complete it. Done 13 Dec: gateway guest / limit states, upload form
  (`/account/uploads/new`), creator application (`/creators/apply`), pack "Report a problem".
- [x] **18. DMCA email = `dmca@l4packs.com`** (rule live 13 Dec; DMCA + Contact pages use it) (separate). Support and business inquiries stay
  separate (support@ vs contact@ already). Needs a new Cloudflare Email Routing rule (Ravish,
  dashboard) → then the DMCA page uses it.
- **Discord:** he will create a **new dedicated L4Packs Discord server** (no invite yet; keep
  `social.discord = null`). Future integration (backend phase, details to discuss then):
  support tickets, pack requests, creator / uploader roles, category-specific uploader roles
  (anime, movies, series, games, resources), new-upload notifications, premium roles. This is why
  Discord is the only login. He shared the editpacks Discord invite for reference only
  (organisation of community / systems), we build our own.
- ⚠️ 13 Dec 07:13 he sent a `discord.gg/HNMhrtmYYk` invite to an unrelated 18+ server
  ("content", 200+ private channels). Not ours, most likely a spam / compromised-account or
  mis-paste. Ignore it, never link it on the site.
