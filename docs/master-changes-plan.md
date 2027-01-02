# Master changes v0.8: checklist and plan (28 Dec 2026)

Client's text: `docs/client-master-changes.md` (§ = its section). He said: work on these now, creative freedom for UI and
motion, mobile equally good, existing functionality must stay, nothing may be missed. Tick an item only after checking it on
desktop and phone. "Now" = what the code / live data showed on 28 Dec.

## Limits to watch

- **Worker size: 2598 KiB gzip of 3072 (free plan)** after Batch 4 (2983 after Batch 1), minify off (it slows the Worker start, see below). Paid plan = 10 MB. Run
  `node scripts/deploy.mjs --check` in every batch, delete replaced components in the same batch.
- Pages must stay cheap to render (10 ms CPU): cached catalog only, no per-visitor rendering on public pages.
- The client is about to upload everything fresh. Upload rules, Intros, statuses and cast data come before the visual work, so
  he doesn't have to redo uploads.
- One deploy per batch. Migrations first, then `npm run deploy`.

## Batch 1: bugs + upload rules + data

**LIVE since 29 Dec** (built and tested locally on 28 Dec, migration `0033_master_changes.sql`). Ticks = checked on desktop and phone in
a local production build. The last two items (§15, §16) closed on 29 Dec after his answers. **0033 also passed on a copy of the live data (29 Dec):**
`node .wrangler/qa/mig/check-0033.mjs` after `npm run db:restore-test` compares every row before / after.

What to know:
- **Trusted creators** (`publish.direct`) go live by themselves, except: duplicate, link or typed length, title not approved yet.
  Settings → "Upload approval" sends everyone to approval. **Bulk** (`upload.bulk`) is a separate switch: existing creators can add only
  one file at a time until it is turned on for them.
- **Music details** come only from inside the file (`lib/audio-tags.ts`), else from the file name. Since 2 Jan also online:
  `lib/song-lookup.ts` (MusicBrainz + Cover Art Archive, no key). iTunes artwork is only for promoting the store. By hand still works.
- **Cast data**: `people`, `source_people`, `person_aliases` (merged profiles don't come back). Not shown on the site until Batch 3.
- **Advertise** (`db/queries/audience.ts`): Cloudflare "visits" are not unique people, so the label is "Visits".
- **Worker start (29 Dec):** the first deploy was refused, "Script startup exceeded CPU time limit" (10021). `minify` made the start slower:
  ~670 ms against ~480 ms locally, so it is off. Once Workers Paid is confirmed, the early import of Next's code in `worker.ts` can go too
  (~340 ms locally), because a request then has more than 10 ms CPU.
- Not checked: "Hide empty categories" switched on (check on live).
- Tests in `.wrangler/qa/` (local only): `rules/` (70 server checks: `node .wrangler/qa/rules/build.mjs && node .wrangler/qa/rules/out.mjs`),
  `tags.test.ts`, `match.test.ts`, `forms.cjs`, `admin.cjs`, `wide-local.cjs` (test users: `b1-seed.cjs`, cleanup `b1-clean.sql`).

- [x] §27 Trending: weekly rank, but pack tickets show lifetime downloads. Now: `trending-board.tsx` passes `p.downloads`. Use `week`
      everywhere, label lifetime counts, define ties and zero weeks (falls back to lifetime without saying so)
- [x] §19 `/packs`, category, source, search, kit and creator lists: search, filters, sort and page in the URL, survive refresh and
      Back, "Clear filters". Now: mostly `useState`, only `?type=` / `?q=` are in the URL
- [x] Observations: `/packs` 4K gives zero results. Now: no 4K pack exists. Show only options that have results
- [x] §19 Typo-tolerant search ("captn america"), accents, spacing, aliases, abbreviations; also in the request box so a typo never
      makes a duplicate request. Now: plain `includes()` in `lib/search.ts`. Discord search too
- [x] Small files in KB, not "0.0 MB" (`lib/clips.ts` size label)
- [x] Units: tracks / folders / tutorials instead of "files" (`/resources`, homepage kit)
- [x] §19 Empty category: Request a pack + browse others; owner option to hide empty categories (direct links keep working)
- [x] §19 Tutorials: topic field + filter, difficulty filter. Now: 22 of 22 are "beginner" (the form keeps the last level after a save)
- [x] §12 Rename genres (music, SFX, pictures, tutorials, overlays); links to resources stay. Now: only "add" exists
- [x] §14 Approval: global toggle + per-creator "publish without approval". Now: owner publishes, everyone else waits
- [x] §31 Upload guidelines box on top of every upload form, per type
- [x] §31 Minimums, UI + server: ScenePack 60 s, Intro 60 s, separate clips 10, combined clips 10 declared. Unknown length (link) = owner
      review. Old packs stay
- [x] §31 Bulk upload permission per creator; queue, progress and result per item; one bad item doesn't lose the others. Now: kit forms
      take 50 files per save, packs one at a time
- [x] §20 Intros: own type (not a clip pack), Raw / Upscaled / Interpolated, one or many videos, each its own card. DB: `packs` CHECK
- [x] §10 Overlays: own kit type, page, genres, permission. Now: "Overlays" is a picture category
- [x] §04 Title status: now New / Working / Remaking, "Completed" is missing
- [x] §11 Link uploads: thumbnail optional, title backdrop as fallback. Uploads: automatic frame (exists), replaceable. Now: required
- [x] §06 Automatic pack title "Character - ScenePack", editable title
- [x] §08 Bulk music: read song, artist and cover from the file first, then look up; manual correction. Now: file name only
- [x] Cast, director, creator, studio data per title (stable ids, owner can correct / merge); backfill for existing titles
- [x] §15 Announcement bar colours (text + background) with live preview. Now: fixed tones
- [x] §15 Emojis in admin + Discord: nothing to do (client, 28 Dec: already done)
- [x] §16 "Abhishek Kumar" → L4XYVS (`lib/business.ts`): Contact, DMCA, Delivery. The real name stays in Terms, Privacy, Refunds (client, 28 Dec:
      only where it is legally required)
- [x] §27 Advertise: real numbers with a period, or "unavailable". Now: null = "Live at launch"

## Batch 2: design system, navigation, home

- [x] §02 Dark + lime, no gradient background; cursor particles; own cursor animation; animated headings, buttons, cards
- [x] §25 Performance Mode toggle (footer + settings), kept across pages and reloads; reduced motion; lighter on touch
- [x] §03 Desktop: centred compact pill: logo, Premium, Home, Creator Kit, Audios, Tools (Coming Soon), Browse, search, account;
      "Approved layout" also lists Requests
- [x] §03 / §21 Phone: bottom navigation Home | Browse | Search | Creator Kit | Account / More, safe area, keyboard; replaces the menu.
      Must not collide with the audio dock, clip bar, pack dock
- [x] §03 Footer: visual category shortcuts, Creator Kit grid, big interactive L4PACKS.COM, Performance Mode
- [x] §01 / §24 Home order: compact hero + one search → library carousel (categories + kit, arrows, swipe) → ranked Trending Titles
      (Top 10 with enough data) → audios → New This Week (titles) → tutorials → SFX folders → category rows → Browse Resources
- [x] §01 / §29 No characters on the homepage (Trending Characters, character wall, spotlight). Admin → Homepage "spotlight" changes too
- [x] §04 Smaller, equal title cards, 2:3, keep the animation, status on hover (visible on touch)
- [x] §19 Skeletons match the layout; entrance effects never hide loaded content

Built 29 Dec (no migration). Notes:
- Effects: `site/effects.tsx` (one canvas + crop-frame cursor + `.live-head` headings), `wave-text.tsx`, `perf-mode.tsx`. All off with Performance
  Mode or reduced motion; particles stand still on touch and stop on slow computers.
- Bars at the bottom sit on `--bottom-nav` (docks, clip bar, audio player). A new fixed bottom bar must use it too.
- Rows with few titles share one line on the homepage; kits without files come after the filled ones.
- Not tested: a real iPhone / Android, and a computer with a slow GPU.

## Batch 3: title page, pack page, people, gateway

- [x] Title page: visible backdrop, compact poster + title, one line of facts, short overview + "More info", cast / director chips +
      strip + "View all", tabs All / ScenePacks / Clip Packs / Intros with counts, related titles last
- [x] §05 / §29 Square character portraits in the selector and group headings, with name, count, selected state
- [x] §05 Larger pack cards, better sort + filters, season; phone filter sheet with Apply / Clear; fix the clipped metadata (§29)
- [x] §06 Quick edit (status, title, description, pack, title details) in dialogs on the page; server checks permission + category +
      approval. The page is static: load the edit buttons in the browser
- [x] Pack page per type: ScenePack preview first; separate clips = grid + sticky panel, phone one sticky bar above the bottom nav;
      combined + Intro without clip controls
- [x] People pages: actor / voice actor / director → titles + packs; roles kept apart; no empty or duplicate pages
- [x] §13 Gateway: sponsor on top, pack details below. Logic unchanged

Built 29 Dec (no migration). Notes:
- Quick edit: `lib/quick-edit.ts` (rules), `db/queries/quick-edit.ts`, `/api/quick-edit`, `site/quick-edit-*.tsx`. The page stays static, the buttons load
  in the browser; the server checks everything again.
- People: `/people/[slug]`, in the sitemap only when the person has published packs.
- No pack has a preview video and the upload form has no field for one: the preview shows the thumbnail. Open question for Ravish.

## Batch 4: Creator Kit and lists

- [x] Hub: heading → 6 category cards → recent / trending highlights with "View all"
- [x] §08 Music: cover cards, search song / artist / creator, style chips, version, tags; 2 columns wide, 1 on phones; trending
- [x] Voice lines: same cards, title + character filter, language + source tag optional
- [x] §09 SFX: square colourful folders with counts → folder page, breadcrumb
- [x] Pictures: type, size and format visible on touch; Overlays gallery with type / format / transparency filter
- [x] Tutorials: software + difficulty + topic
- [x] §19 Search page: tabs All, ScenePacks, Clip Packs, Intros, Music, SFX, Pictures, Overlays…; title posters first; tags
- [x] Category pages, All packs, Fresh, Trending: same filters and facts
- [x] Requests: Most Requested This Month (real votes). Creators: labels, resource tabs
- [ ] Test request #4 on live: delete it in Admin → Requests (Ravish / client)
- [x] Premium, Support, About, Contact, policies: compact pass

Built 29 Dec (no migration). Notes:
- Search covers the Creator Kit too (`searchKit`, sent by `/api/search-index`). List filters live in the URL (`useUrlState`).
- SFX folders are pages: `/sfx/<folder>`; the old `/sfx?folder=x` redirects.
- "Most requested this month" shows only with 3 or more requests that have 2+ votes this month.
- /trending keeps its characters, but they come last (titles → packs → characters).
- Left out: language and mood tags for audio (optional in his text, there is no data for them).

## Batch 5: YouTube Clipper (§30)

- [x] ScenePack + Combined only. Link → title, channel, thumbnail; preview; full length or ranges; red YOUTUBE badge, link
      and credit to the channel (LIVE 30 Dec, migration 0035)
- [x] **Decided (client, 29 Dec 21:06):** link → title, channel, thumbnail. The creator uploads the authorised original file, full or trimmed in the
      browser, original quality. YouTube badge + channel credit. Permissions and approval unchanged. No download from YouTube

How it works (30 Dec):

- Upload form → "Where are the files?" → "YouTube video". The permission checkbox is required, the server checks it too.
- `lib/mp4-cut.ts` cuts MP4 / MOV in the browser without re-encoding and without copying the file, so a 5 GB video cuts at once. Only the cut is
  uploaded. One part is frame exact (edit list). With several parts each one starts at the keyframe before the mark, and the form says so.
- MKV, WebM, fragmented MP4 and files that already have several edits: full video only, with a message.
- Resolution comes from the file and can't be picked by hand. **Our default: under 1080p is refused** (the site has no 720p label).
- The server reads title and channel from YouTube itself (`db/queries/youtube.ts`). They stay saved if the video is deleted later.
- Badge: pack cards, Fresh cards, popup, pack page. Credit line: popup + pack page. The approval page links to the original video.
- Tested in Chrome (local copy of the live data): frames identical to the original, sound within 6 ms, 64-bit file mode, publish, approval,
  edit, 390 + 1440 px, wrong requests refused. Build OK, Worker 2639 of 3072 KiB (`.wrangler/qa/build-shim.mjs` = deploy build on the QA copy). Not tested: a real MOV, a real multi-GB file, Premiere / After Effects / CapCut, Safari.

## Batch 6: QA (§21, §22, §28, §23)

- [x] 320, 360, 390, 430, 768, 1024, 1440; landscape; reduced motion; keyboard; slow network (29 Dec, Chrome)
- [ ] Real iPhone (Safari), real Android, Firefox (Ravish / client)
- [x] Full path: search → title → pack → clips → login → gateway → download; quota, Premium and owner bypass (local copy, 390 + 1280)
- [x] §31 tests: 59 / 60 s, 9 / 10 clips, combined count, short SFX, mixed bulk, account without bulk permission (Batch 1 + 29 Dec)
- [ ] Test data: backup, list for the client, delete only after his OK, reset test analytics
- [x] Policies match the real behaviour: Terms (trusted creators publish directly), Privacy (scrambled IP for downloads, Discord bot data)

29 Dec notes: scripts `.wrangler/qa/matrix.cjs` (every page at every width), `kbd.cjs`, `path6.cjs`, `dl6-test.cjs`. Reduced motion and
Performance Mode leave an empty, still canvas on the page, that is fine. On a slow phone network (1.6 Mbit) the homepage's biggest image shows after
about 4.7 s in the dev server, layout shift 0.001.

## Must not change

Sponsor cards and their places, gateway logic, countdown, quota, Premium / owner bypass, Discord-only login, ZIP + resume,
clip selection, category permissions, tickets, bot.

## Questions for the client

All 4 answered on 28 Dec, see the end of `docs/roadmap-decisions.md`.

## Cloudflare paid plan (client, 28 Dec)

- [ ] Confirm in the dashboard that Workers Paid is active (9 requests still hit a resource limit on 28 Dec, 16:00-17:00 UTC, after he wrote)
- [x] `lib/cloudflare-usage.ts` shows the paid limits (29 Dec)
- [x] One big single file on live: 31 Dec, 2.98 GB in Chrome, 7 min 45 s, right size, 4 parts compared (also past 2 GB), Range / resume OK
- [x] A ZIP over 5 GB on live (1 Jan 2027: 5.64 GB)

Our defaults (tell him, no question): approval = trusted creators publish directly, the global switch turns approval off for all
creators; statuses New, Working on it, Remaking, Completed; Tools stays as "Soon" in the menu; Overlays = image or video files.

## Client's 29 Dec points (built 29 Dec, migration 0034, not deployed yet)

- [x] Search: results only after Enter / click, titles + packs only, character names still match
- [x] Several characters per pack (`pack_characters` = only the extra ones, max 9). Duplicate check looks at the main character
- [x] Preview videos: made in the uploader's browser (silent, 15 s, clips 5 s), R2 `preview/`. Old packs: Admin → All content → "Make previews"
- [x] MB / GB choice for link uploads
- [x] One Discord post per title for new packs (waits 5 min after the last one, max 45)
- [x] Bulk duplicates: "Publish all anyway" in the form, one checkbox in approvals
- [x] Creator's public name (Account → Settings), old credits change too
- Checked 29 Dec: tsc, build, 2609 KiB gzip, Worker start about 500 ms (3 runs), the flows in the browser on a copy of the live data
- [x] On live, 29 Dec 18:51: all 28 old R2 packs and every clip have a preview, checked on the live site. Real pack posts checked too (5 GTA VI packs = 1 post)
  - A preview is only recorded while the Chrome window is visible. Hidden or covered window = it waits (`b1d520e`; before that it saved frozen videos)
  - 11 Mega / Drive packs have none: choose the video in their edit form

## Client's design review (29 Dec evening, LIVE 29 Dec 14:16 UTC, `d1c5752`)

His list: end of `docs/roadmap-decisions.md`.

- [x] Desktop navbar 60px high with 16px space above it. Heights are CSS variables: `--head` (page start), `--stick` (sticky bars, class `.stick-bar`)
- [x] One card motion everywhere: `[data-tilt]` outside, `.poster-frame` (image cards) or `.soft-frame` (text cards) inside
- [x] Homepage audio row = music only, square covers, slider (`MusicRow`)
- [x] Source page: poster + facts on the left, wide pack cards on desktop, phone cards unchanged, sticky filter bar no longer covers content
- [x] Status badges: filled colours + icon, always visible (they were hover only)
- [x] Cast photos: they come straight from TMDB / AniList (`personPhoto`), they were never on our R2
- [x] Season filter also lists episodes (a title with only "S1 EP1 / S1 EP2" had no filter)
- [x] Tutorial topics are guessed from the title when none is set (`guessTopic`). The Level filter needs real levels (all 22 are Beginner)
- [x] File sizes: all 48 live packs checked, nothing wrong found
- [x] No minimum length for intros
- [x] SFX, overlays, pictures, music: a whole folder can be dropped, sub-folders are matched to our folders by name (`FolderMap`, `lib/file-folders.ts`)
- [x] Cloudflare page: extra cost instead of a red alarm, warning only for fresh CPU failures. Live 29 Dec: 0 failures in 20,941 requests
- [x] Big ZIP again on live (single file: 31 Dec, ZIP: 1 Jan)
- [x] YouTube Clipper: his decision (29 Dec, 21:06): yes to our proposal, see Batch 5

## Client's 29 Dec night points (LIVE 30 Dec, no migration)

- [x] Phone source page: one status badge, on the poster, without the icon so it fits (320 to 1440 px checked)
- [x] Phone pack cards: thumbnail + text on top, buttons in one full-width row below, no empty space under the thumbnail
- [x] Any filter (character, search, season, quality, audio) shows each pack once. Without a filter a pack still shows under each of its characters
- [x] Rank + status badge on phones (home Top 10)
- [x] Ours: a title / pack that just got published gave its first visitor an old cached 404. `worker.ts` `site()` now waits up to 3 s for the new
      page. Tested in the local Worker with the build (control request: 404, with the fix: 200). Real missing pages stay 404
- Checked 30 Dec: tsc, build with the 68 live packs, Worker 2628 KiB gzip

## Client's 30 Dec points (LIVE 31 Dec 04:38 UTC, `d06ba08`, migration 0036)

His list: end of `docs/roadmap-decisions.md`. Tested on a copy of the live data, then the public side checked on live.

- [x] Source credit (`origin_*` columns, `admin/origin-field.tsx`, `site/origin-credit.tsx`): platform, creator, optional link, permission tick. Not for Clipper packs
- [x] Storage: checkboxes, select all, count + size in the confirmation. Only files nothing uses; an unfinished upload counts about an hour after its last part
- [x] Genres & folders: delete (owner only), content moves to another one first
- [x] Smaller navbar logo, posters on the homepage library cards, preview quality note
- [x] Admin polish: waiting counts in the sidebar (`waitingCounts`, `/api/admin/waiting`), `ListToolbar`, "waiting for you" on the Overview, denser lists and forms
- [x] SEO: JSON-LD (`site/json-ld.tsx`), better titles + descriptions (`metaText`, `sourceMeta`), `/search` crawlable but noindex, smaller image sizes
- [x] Ids are never used again after a permanent delete (`last_ids`, 0036)
- [x] The bulk sound form froze with 2,500 files: fixed. **Live: staff account "LAXY" uploaded 2,561 SFX on 30 Dec that were never saved.** They are
      in "Files not used by anything". Pick the same files again and save (finished files are not uploaded again) before deleting anything there
- [x] Production build, 31 Dec: 2660 KiB gzip, 27 checks on the local Worker, 82 page checks (390 + 1440), no layout problems, no secrets in the built files
- [x] Phone speed (slow 4G, 4x CPU), live → new: title page LCP 7.0 → 3.2 s, pack page 5.7 → 3.7 s. Homepage not faster (2.4 to 4 s in both, the numbers jump),
      only lighter (images 1080 → 633 KB). `content-visibility` on its sections cuts the longest freeze by about a third but can break the scroll position on "back": not used
- [x] Live: all 102 preview videos load; 32 Mega / Drive packs have none (the uploader adds them in the edit form). No failed Worker runs from 30 Dec 18:00 UTC to 31 Dec 04:08
- [x] Google Search Console (31 Dec): domain property l4packs.com in Ravish's Google account, checked by a DNS TXT record (never delete it), sitemap read by Google
      (Success, 469 pages), indexing asked for the homepage. The client's Gmail still has to be added as owner.
- [x] Cloudflare blocked Googlebot and Bingbot with 403 ("Block AI training crawlers"). Security > Settings > AI Crawler and Agent access policies > Training is
      now "Disallow". **Never set it back to "Block": it removes the site from Google and Bing.** Google's "live test" passes even when Googlebot is blocked.
- [x] Big ZIP on live (single file of 2.98 GB: OK 31 Dec, ZIP of 5.64 GB: OK 1 Jan)

**Security audit, 31 Dec.** All code paths read, then attacked on a local copy with 8 kinds of users (guest, member, 2 creators, suspended, banned, 2 staff).
- 93 admin actions called directly by each: only what that role may do worked, the database stayed the same for everyone else
- Requests from another site, changed or shared download links, other people's uploads, private packs, fake Patreon messages: all refused
- Free limit: 12 downloads at the same moment gave exactly 5. The countdown can't be skipped
- No Mega / Drive link, file name, email or IP hash on 31 public pages or on admin pages of the wrong role. No secrets in git, 0 known package problems
- Fixed: Better Auth's own `update-user` let any member change their name and photo (for example to "L4 Team"). `/api/auth` now answers only the
  paths in `ALLOWED`. No sign of use on live (names + photos of all 19 accounts checked). Also: origin check on 3 upload / view routes, `/\site` links refused
- Accepted: a started download can resume for 12 h even if the pack is hidden meanwhile
- Scripts: `.wrangler/qa/sec/` (`act`, `api`, `auth`, `leak`, `limit`)

## Client's 31 Dec points

LIVE 31 Dec 10:45 UTC, migration `0037_intro_sets.sql` applied (it rebuilds `packs`; tested on a copy of the live data: all old rows identical).

- **Minimums** (`lib/pack-rules.ts`): clip packs 5 clips, every intro 20 seconds, several intros = at least 2. The server checks the same rules
- **Intros:** `packs.format` = NULL (one intro) | `combined` (one video, typed count) | `separate` (files in `pack_clips`, so clip library, single download,
  selected / full ZIP). `clipNoun(p)` gives "clip" or "intro" for every text. Bulk upload does one intro per video or combined ones
- **Profile photos:** Better Auth saved the Discord photo only at the first login. Now every login and the 10-minute member check update it
  (`lib/discord/avatar.ts`), the name stays as it is. Public creator pages show it after the next catalog refresh (up to 6 h)
- Same deploy: lock screen cover photo fix (`1bd269c`)
- Tested on a local copy of the live data: one / separate / combined / bulk uploads, 15 server rule cases, pack and download pages at 1440 + 390,
  ZIP and single intro downloads. Not testable locally: a real Discord login. On live: 471 pages OK, the photo of the creator MN was updated by the member check
- Open: YouTube import from a link (see the client's reply in `docs/roadmap-decisions.md`)

## Client's 1 Jan points (LIVE 1 Jan 10:07 UTC, no migration)

His text: end of `docs/roadmap-decisions.md`. The Clipper stays, no import from a link.

- [x] ScenePack from the YouTube Clipper: at least 20 seconds (`MIN_YOUTUBE_SECONDS`, `belowMinimum({ youtube })`), normal ScenePack 1 minute, clip packs 5 clips.
      A short Clipper pack can't be turned into a normal upload in the edit form (the kept file is checked again then)
- [x] Retest after the security fixes, on a local copy of the live data: login, log out other devices, sign out, upload in parts + continue, approval, private
      video, download + continue from the middle, meter, requests + votes, save, report, public name, quick edit, views. Everything works.
      Refusals checked again too (other sites, other people's uploads, hidden packs, limit, countdown, fake Patreon messages)
- [ ] The same on live after the deploy: Clipper form, a real login
- [x] ZIP over 5 GB + resume on live (1 Jan): 60 clips, 5.64 GB, 18 min at about 50 Mbit/s. Stopped at 2.0 GB and at 4.7 GB, waited 60 s / 90 s, continued both times
      (206, same ETag). All 60 CRCs right, ZIP64, no other breaks. Read inside the page (fetch stream), so nothing was written to disk. The Resume button of Chrome's own
      download list was not pressed in this test
  - For the next test: a hidden title keeps a pack off the site and the public Discord, but the Team server's #upload-confirmations still posts it
    (`postTeamFeeds` doesn't check `sources.published`)
- Scripts: `.wrangler/qa/` `yt38` (server rules, also makes the cookies, run it first), `func38` (normal use), `hid38` (hidden packs), `clip38` (the real form),
  `defrag` (MediaRecorder MP4 → normal MP4: the trimmer refuses fragmented files)

## Note for us

On 4 Dec the owner of editpacks complained about copied structure. This document names editpacks again (bottom navigation,
quick edit, Clipper). Take the function only, with our own layout.

## Client's final review (1 Jan)

LIVE 1 Jan 13:26 UTC (no migration). Only `download-gateway.tsx` changed.

- **Sound:** his sponsor video uses the normal timer, and the sound button only existed for "unlock when the video ends". Now every sponsor video has a
  labelled button ("Turn on sound" / "Sound on") in its corner. It still starts muted, browsers only autoplay muted videos
- **Text:** next to the 779px video only 126px was left for text. Gateway page is 1200px wide now and the text gets about 300px
- Tested on the local copy with his real video: 320 to 2560px no cut word, sound on / off (mouse + phone tap), both unlock types, countdown, link given.
  Script `.wrangler/qa/gate39.cjs`, limit rules 23/23 again
- [x] Live gateway looked at as a guest (1440, 1920, 390px): button there, sound really plays, no cut word. Not done on live: the whole countdown as a member
- Security, run again 1 Jan on the local copy: 93 admin actions x 8 kinds of users (nobody could do more than their role), limit / countdown / Patreon 23/23, auth paths
- `npm run deploy`: the last step only opens every page. It took 10+ minutes one by one and looked stuck, now 4 at a time with a counter
- [ ] 7-day deletion: needs a throwaway Discord account that logs in and presses Account → Settings → Delete account. The cron runs 22:00 UTC

## Client's 1 Jan evening point: characters from TMDB in the upload form

LIVE 2 Jan 04:00 UTC, migration `0038_extra_character_photo.sql` applied (`pack_characters.new_character_image`). 743 of 743 public pages open.

- The character box of every upload and edit form (packs, several videos, voice lines, pictures) shows "Already on L4" and then "From TMDB" (movies, series) or
  "From AniList" (anime, manga) with photos. Picking one keeps the photo. Typing a name by hand still works. Games and real people have no list
- It is saved like a typed new name: a creator's character appears on the site after the approval, the owner's at once
- Duplicates (`lib/character-match.ts`): word order, accents, spaces, a leading "The" and "Tony Stark / Iron Man" count as the same name, in the form and on the
  server. "Levi" next to "Levi Ackerman" stays in the list with "Maybe the same as". Batman = Bruce Wayne can't be detected by name
- Titles without a saved TMDB / AniList id are found by name + year (`findSameTitle`): all 45 old titles on the copy of the live data match
- AniList gives up to 25 characters, TMDB up to 60
- Tested on the local copy: `.wrangler/qa/cast40.cjs` (look, phone, others, flow, edit, bulk, voice)
- [x] Live form looked at (Ramayana, Frieren, The Dark Knight, Hunter x Hunter: lists with photos). Not done on live: a real upload with an imported character
