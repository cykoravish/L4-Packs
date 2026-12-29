# Client: L4Packs Master Changes v0.8 (27 Dec 2026)

> Verbatim copy of `L4Packs_Master_Changes.docx` (Discord, 27 Dec 12:38). Do not edit.
> Our checklist, status and decisions: `docs/master-changes-plan.md`.

L4Packs

# Website redesign & functional improvements
MASTER CHANGE REGISTER  |  Version 0.8  |  27 December 2026
Status: Owner-approved layout direction • Internal draft; developer handover pending.
Source: 19 handwritten owner notes (IMG_3715–IMG_3733), follow-up decisions and sitewide review. Version 0.8 adds creator upload guidelines, minimums and bulk permissions. Preserve approved functionality; proposed changes are not verified as implemented. Developer handover requires final owner approval.

## 01  Homepage structure
- Simple hero/header inspired by scenepacks.com.
- Compact hero with primary search; The Library visual category carousel; Trending Titles; Audios; New This Week (titles); Tutorials (Beginner to Advanced); SFX folders; other category rows (Anime, Movies, Streamers, Actors and others); finish with Browse Resources. Creator Kit highlights belong with the relevant resource sections and library carousel.
- Use creative section layouts. Retain current non-gateway sponsor placements; do not introduce or relocate sponsor cards. The download gateway presentation is clarified separately in Section 13.
- Give Creator Kit resources prominent exposure comparable to ScenePacks and titles. Use large visual category cards in a horizontal homepage carousel with arrows and mobile swipe; include available Creator Kit resources and place Trending Titles below.
- Keep one primary homepage search. Show vertical poster cards for titles/sources only (movies, anime, series, games, etc.); remove Trending Characters and standalone character posters from the homepage.

## 02  Global visual identity and motion
- Dark and lime UI only; replace the current gradient with a clean dark background. Resource artwork may remain colourful.
- Interactive particles that respond to cursor movement; distinct cursor animation.
- Animate main text/headings, including cursor-reactive effects; animate buttons, title cards, pack cards, audio/SFX cards and other interactive elements.
- Apply the same design language across remaining pages. Ravish owns visual execution and motion; provide a persistent Performance Mode and honour reduced-motion preferences (Section 25).

# Navigation & content cards

## 03  Desktop and mobile navigation
Desktop: centered, compact bubble/pill navigation. Include L4Packs logo, Premium, Home, Creator Kit, Audios, Tools (Coming Soon), Browse dropdown, and existing login/profile controls. Mobile: replace sidebar with bottom navigation inspired by editpacks.org. Footer: use visual category shortcuts and a separate Creator Kit shortcut grid (Music, SFX, Pictures, Overlays), with other applicable links, legal and social links. Add oversized L4PACKS.COM branding at the bottom that reacts smoothly to mouse movement. Use L4Packs styling, not a direct copy.

## 04  Title cards and status
Reduce oversized title cards and standardise dimensions while retaining poster format and the existing animation/detail concept. Review card details. On cursor hover, display title status, e.g. Working on it, Remaking or Completed. Final status vocabulary remains open.

## 05  Pack page
- Retain the current basic layout; make the backdrop more visible and increase pack card sizes.
- Improve sorting and filters: All / ScenePacks / Clip Packs / Intros, plus season filtering. Retain existing character selection functionality. Intros are a separate content type, not a Clip Pack subtype.
- Character cards belong on source/pack pages only. Replace tiny circular profile images in the character selector and character group headers with larger square (1:1) character portraits/cards, inspired by scenepacks.com. Keep name, pack count, selection state and mobile usability.
- Optimise sorting, filters, cards and layout for mobile. Backdrop visibility, larger pack cards and mobile usability were repeatedly emphasised.

## 06  Automatic pack titles and quick editing
Generate pack titles using Character Name - Pack Type, rather than generic pack type alone. Examples: Captain America - ScenePack; Loki - Clip Pack. Allow creators and admins to edit status, title and description directly from the Pack Page. Existing category permissions must be respected; approval behaviour follows the configurable approval requirement. Provide direct editing of individual packs and source/title details via permission-gated edit dialogs on the Pack Page; use the supplied EditPacks screenshots as interaction references, not a visual copy.

## 07  Creator Kit
Retain the existing page foundation and improve its design at the developer’s discretion, consistent with the new theme. Increase Creator Kit exposure on the homepage.

# Resource pages & upload workflows

## 08  Audios, music and voice lines
Improve audio, voice line and other SFX/audio card designs using alphaaudios.xyz as inspiration. During bulk music upload, automatically detect song name and artist and obtain cover artwork/poster.

## 09  SFX folders
Use colourful 1:1 square poster-style folder artwork, similar to music covers, for Whooshes and other SFX categories. Developer may choose the visual treatment.

## 10  Tutorials, Pictures and Overlays
Retain and improve Tutorials and Pictures pages. Homepage tutorials should cover Beginner to Advanced. Add a new dedicated Overlays page, organised into genres like Pictures. Exact overlay categories, preview and upload/download details are open. See the confirmed tutorial filters in Section 19.

## 11  Automatic thumbnails
- Direct website storage video upload: automatically generate thumbnail from the video; manual thumbnail is not required.
- External link upload: provide an optional custom thumbnail upload. If none is supplied, use the associated title backdrop.
- Apply to both ScenePacks and Clip Packs as appropriate to the upload method.

## 12  Genre management
Allow editing existing genres for Music, SFX and other applicable resources in the admin panel, including correcting spelling mistakes after creation.

## 13  Download gateway
Redesign only the download gateway page’s presentation, inspired by scenepacks.com: place the sponsor video/ad at the top and the selected pack’s details below it. Retain the existing sponsor logic, countdown/video completion, unlock conditions, quota, bypass and download flow. Existing image/manual countdown mode remains supported; do not reposition normal sponsor cards on other pages.

# Administration & decisions

## 14  Creator approval controls
Add an approval toggle in global admin settings and a creator-specific permission in Creator Permissions. Enable trusted creators to publish without mandatory approval where authorised. Exact precedence between global and individual controls is not yet confirmed. Category access must remain restricted to assigned permissions.

## 15  Settings and cleanup
Add custom announcement bar colour controls in admin settings. Remove unnecessary emojis from the admin panel and Discord.

## 16  Owner branding
Owner’s final requested branding: replace Abhishek Kumar with L4XYVS across website pages. Verify legal disclosure and payment-provider identity obligations before removing any legally required operator information.

## 17  Implementation recommendations — details to confirm
- Keep default motion lightweight; implement the approved Performance Mode, reduced-motion support and touch-friendly alternatives to hover effects.
- Allow thumbnail preview/replacement and backdrop fallback if automatic extraction fails.
- Read embedded music metadata first; investigate recognition services if needed. Allow manual correction, especially for remixes and slowed versions; verify artwork usage rights.
- Preserve existing resource associations when renaming genres.
- Consider announcement bar text/background colour controls and live preview.
- Enforce quick-edit and publishing permissions server-side; confirm approval precedence before implementation.

## 18  Open decisions and verification
Open implementation details: exact card dimensions, title statuses, mobile navigation labels, overlay workflow, music recognition, approval precedence and legal branding. Sitewide placement direction, cast/director discovery and Performance Mode are approved; provider rights, exact fields and technical details require validation. Actual mobile, authenticated and backend testing remain pending.

# Handover & revision history

## Proposed implementation sequence
- Global design system and navigation
- Homepage and reusable card components
- Pack Page, filters, character cards and quick editing
- Creator Kit, audio, SFX, Tutorials, Pictures and Overlays
- Upload automation, creator guidelines and validation, genre editing, permissions and YouTube Clipper feasibility (Sections 30–31)
- Download gateway presentation (Section 13); retain sponsor logic and download flow; final branding, motion, mobile optimisation and regression testing.

## Acceptance review before handover
Compare against completed implementation and remove resolved items only after verification. Test desktop/mobile layouts, navigation, search, filters, thumbnails, uploads (including minimums and bulk permissions), genre edits, permissions, gateway and existing functionality. Follow Sections 21–31. Obtain final owner handover sign-off before assigning work.

## Reference sites
scenepacks.com — cinematic title header, linked cast/director metadata and character/list grouping
editpacks.org — category discovery, mobile bottom navigation, grouped pack details
alphaaudios.xyz — character-first title discovery, artwork-based audio cards and creator filters
Existing L4Packs — preserve approved page foundations, sponsor system and functioning controls

## Revision history
| Version | Date | Change |
| 0.1 | 26 Dec 2026 | Initial consolidation of all 19 handwritten pages. |
| 0.2 | 26 Dec 2026 | Direct pack/title editing; remove Trending Characters; interactive footer; homepage category carousel; footer Creator Kit shortcuts. |
| 0.3 | 26 Dec 2026 | Search results and typo tolerance; sponsor correction; Intros; filter persistence; empty states; tutorial filters; test-data cleanup; loading QA; desktop/mobile placement and reference comparison (proposed). |
| 0.4 | 27 Dec 2026 | Owner-approved sitewide layout, discovery hierarchy, cast/director links, mobile placements, month-ranked requests, footer and Performance Mode. Existing sponsor flow retained. |
| 0.5 | 27 Dec 2026 | Public post-development review: weekly ranking/count consistency, advertising stats readiness and final QA notes. |
| 0.6 | 27 Dec 2026 | Clarified gateway ad-above-details presentation and square source character cards; no character posters on home. |
| 0.7 | 27 Dec 2026 | YouTube Clipper: authorised ScenePack and Combined Clip Pack only, source badge, credit and feasibility gate. |
| 0.8 | 27 Dec 2026 | Creator upload notes, 60s minimum for ScenePacks/Intros, 10-clip minimum for both Clip Pack types, bulk permissions. |

# Confirmed changes • v0.3

## 19  Functional improvements approved on 26 December
- Search redesign: dedicated results page with All, ScenePacks, Clip Packs, Intros, Music, SFX, Pictures, Overlays and applicable resource filters. Show matching titles as poster cards above matching resource results; support title, character and tags. Maintain a quick search interaction only if it does not compete with the primary search.
- Smart matching: tolerate common misspellings, spacing, accents, aliases and abbreviations (e.g. “captn america” should suggest Captain America). Never turn an existing match into a duplicate request merely because of a typo. Include clear no-results and request actions.
- Persist search query, filters, sort and pagination in shareable URLs; keep state after refresh and Back. Provide Clear filters and do not reset selections silently.
- Empty categories: show useful empty-state actions such as Request a Pack and Browse other categories. Give the owner an option to hide empty categories from discovery/navigation while retaining intentional direct links.
- Tutorials: add difficulty and topic filters in addition to software. Example topics: transitions, shakes, colour grading, text animation and tracking. Audit incorrectly defaulted difficulty labels.
- Pre-launch test data: archive or remove approved dummy content; reconcile public stats and reset test-only analytics where appropriate. Preserve real records and take a backup. One live example is the “test” request categorised Anime but linked to a GTA VI clip pack.
- Loading: use skeletons matching final layout; do not keep already-loaded headings or cards invisible while entrance effects run. Animation must not prevent browsing or input.

## 20  Intros — separate content type
The pack page tabs must include ScenePacks | Clip Packs | Intros (and All where useful). Final label is Intros, never Intro Packs. Permitted creators/admin may upload one or many videos in a batch; each video becomes an individual Intro card, not a grouped pack. Each Intro must be at least 60 seconds (Section 31). Retain Raw, Upscaled and Interpolated Upscaled types, category permissions and owner-controlled review. Intros are excluded from YouTube Clipper.

## Latest sponsor and gateway decision
Normal sponsor cards and placements remain unchanged. The owner’s latest clarification approves only the gateway page layout: sponsor video/ad above pack details (Section 13). Keep current gateway logic, countdown and unlock behaviour; no new ad placements.

# Approved layout • discovery & title pages
Owner-approved information hierarchy, not a pixel design or a developer assignment. Ravish owns final visual treatment, responsiveness and motion within L4Packs’ identity. Reference useful interaction patterns without copying designs or assets.

## Homepage and discovery
- Desktop navigation: logo, Home, Browse, Creator Kit/Audios and Requests; place search and account/Premium actions consistently. Keep Tools (Coming Soon) only if still approved. Do not resurrect Store or other excluded modules.
- Home order: compact hero and primary search → visual library carousel → ranked Trending Titles → audio highlights → New This Week titles → Creator Kit/Tutorials/SFX → more category rows → Browse Resources/footer. Use vertical title/source posters, never standalone character posters. Distinguish new titles from new packs.
- Category pages: compact breadcrumb, title and count; category switcher; search, filters, sort and count above the poster grid; pagination and request CTA if empty. A compact featured title carousel is suitable when sufficient content exists, but never delay access to the grid.
- All packs, Fresh, Trending: consistent filters and metadata. Fresh groups by date; Trending uses a real 7-day title ranking (Top 10 where sufficient data exists). Label the displayed count’s time window correctly and keep rankings and counts consistent. Preserve URL filters and clear pack metadata.

## Title/source page (highest priority)
- Use a visible cinema-style backdrop with compact poster and title, then one-line year, genre, category, status and counts. Include a short overview; expand longer summaries in More info. Ratings with provider links are optional and only if verified.
- Below title: cast/director links and a compact cast strip showing person and role where relevant; show only a handful initially with View all. Film/TV: cast, director or series creator. Anime: voice cast/director where licensed and known. Games: studio/developer and performers where applicable; never invent absent credits.
- Next: All, ScenePacks, Clip Packs and Intros tabs with accurate counts; larger square character portrait cards replacing tiny round avatars. Offer an All characters default and per-character pack counts; clear selected state, filtering/sorting and mobile touch targets. Related titles at the end.
- Use larger grouped pack cards with thumbnail, duration, character/part or season, processing, resolution, FPS, size, creator and available preview/save/download actions. Keep current sponsors and permission-gated quick editing in their existing operational flow. Do not put a tall sponsor or promotion between title and main pack content.

# Approved layout • pack & people discovery

## Individual pack pages
- ScenePack: breadcrumb → title/character → metadata summary and preview → Download with quota/size → details and report/share/save → related packs. On the separate gateway page, sponsor ad/video appears above pack details; preserve approved download rules.
- Separate Clip Pack: use the approved thumbnail grid, not a giant hero video; keep Select all and per-clip checkboxes distinct from preview/download icons. On desktop, selected-clip count, total size, full/selected ZIP and metadata remain in a sticky side panel. On mobile, place selection and download summary in one sticky action bar above bottom navigation.
- Combined Clip Pack and Intros: clearly distinguish combined file from selectable clips. Intros remain individual items even after bulk upload. Show source/character and processing metadata; no fake multi-clip controls when there is only one video.
- All pack cards: use readable metadata units (KB for small SFX/files instead of “0.0 MB”; current SFX page exhibits this label). Ensure screen-reader names, full titles on demand, and no accidental download when tapping preview.

## Cast, actors, directors and characters
411 provides linked actor/director pages and separate character grouping. Alpha Audios gives title-first character cards; EditPacks groups packs by character. L4Packs can combine these discovery ideas while preserving its own character cards on source/pack pages only.
- People discovery: title cast/director chips link to a compact person page listing associated titles and available packs. Distinguish actors/voice actors from fictional characters, and directors from uploaders. Separate roles and identities; support aliases without merging unrelated people.
- No new generic character homepage/listing required. Character links can deep-link to the relevant title/source character section. A cross-title character page is an optional future proposal, not a launch dependency; confirm first.
- People metadata must map to stable IDs and allow owner correction/merge. Do not create empty duplicate actor/director pages. Verify provider terms and commercial permissions before importing posters, portraits, cast info or ratings. If fields are missing, show only known metadata.

## Requests and creators
- Requests: lead with Request a pack; check for duplicates, then Queued / Cutting now / Just dropped tabs, votes and direct result links. Add Most Requested This Month when meaningful vote data exists. Mobile uses tabs instead of three columns.
- Creators: minimal directory with search, sort, verified cards, official team highlight and Apply CTA. Profiles prioritise resource tabs and contribution stats over external follower/like counts. Label counts consistently.

# Approved layout • Creator Kit & support

## Creator Kit overview
- Make it a resource hub: small heading → category cards for Music, SFX, Voice Lines, Pictures, Overlays and Tutorials → trending/recent resource highlights with View all links. Avoid repeating the entire catalogue here. Use accurate units such as tracks, folders and tutorials, not “files” everywhere.

## Music and Voice Lines
- Alpha Audios reference: artwork-based cards, search by song/artist/creator, style chips, waveform and individual actions, with optional creator browsing. L4Packs should keep familiar audio controls and add cover artwork, separate artist and uploader credit, track version, tags, duration and clearly labelled size. Use 2-column cards on wide desktops and a single-column list/cards on phones.
- Place search and genre/mood/version filters directly above results. Add trending music, artist/creator discovery and a sorted full list where the catalogue supports them. Compact the creator strip when sparse. Persistent mini-player remains optional; no autoplay or unlicensed media.
- Voice lines: title and character filters, optional language and source tags, descriptive line label, duration and preview. Use the same visual and audio controls; no empty section without next steps.

## SFX folders, Pictures and Overlays
- SFX: first show colourful square folder cards with sound count; clicking a folder shows the relevant searchable tracks with preview and small-file units. Provide a breadcrumb back to folders; do not mix unlabelled folder and track cards.
- Pictures: category/format filters above an aspect-aware grid (masonry if useful). Show type/dimensions on touch. Tap opens preview/lightbox, not a download; show size, format, credit and authorised action.
- Overlays: separate page, same navigation and gallery foundation; filter by type, format and transparency where applicable. Preview only on explicit tap; exact catalogue and upload fields remain for owner approval.

## Tutorials, membership, support and policies
- Tutorials: row of software, difficulty and topic filters; consistent video thumbnail cards with title, app, level, author, duration when known; open the tutorial without forcing playback.
- Premium: concise free vs premium comparison, genuine benefits, exact plan/state and FAQ. Show Launching Soon if closed; no purchase CTA until paid membership verified. Preserve Discord-only sign-in and real quotas; do not copy unrelated tools or plans.
- Support, About, Contact and policies: compact readable sections and clear reporting/support routes. Footer: resource shortcuts, separate Creator Kit grid, legal/social links, interactive L4PACKS.COM branding and Performance Mode; avoid needless promo clutter.

# Responsive requirements & acceptance checks

## 21  Mobile information hierarchy
Mobile viewport testing was unavailable in the review browser. Desktop observations are confirmed; these mobile requirements must be verified independently.
- Mobile bottom navigation direction: Home | Browse | Search | Creator Kit | Account/More. Keep Requests/Premium accessible; final labels and icons are implementation details. Allow for iOS safe area, keyboard and fixed controls.
- Home: compact search and swipeable category rows; two-column poster grids where readable, single-column long cards. No accidental horizontal page overflow.
- Title/pack: compact backdrop, stacked poster and cast chips, active character cards, tabs and filter sheet. Preview, Select and Download must be separate touch targets.
- Audio: full-width cards with play/pause and waveform scrub. Mini-player and bottom navigation must not overlap; no autoplay or hover-only controls.
- Gallery/tutorials: tap preview and easy Close. Requests: stacked/status tabs. Filters: Apply/Clear, keyboard access and persistent selection.

## 22  Test matrix and pass conditions
- Widths: 320, 360, 390, 430, 768, 1024 and 1440 CSS px. Test iOS Safari, Android Chrome, desktop Chrome/Firefox, portrait/landscape, reduced motion, keyboard and slow network.
- Test discovery → search/filters → source → character → selected clip/pack → login/gateway/authorised download. Verify ad above details on desktop/mobile, countdown/unlock, errors, quota accounting and premium/owner bypass; no logic changes.
- Touch targets ~44 px or larger; adequate contrast; no clipped title/CTA, body overflow, overlay collisions, layout jump or oversized blank space. Essential controls work without hover.
- Optimise/lazy-load assets; real skeletons and readable errors. Performance Mode disables nonessential effects; honour reduced motion and avoid heavy cursor effects on touch. Ravish decides visual motion details.

## 23  Launch and review boundaries
- Before handover: verify approved layout, actual mobile testing and metadata rights; recheck Cloudflare 1102, download delay, paid membership/roles, creator Team-server joining and permanent deletion. Public Premium stays off until a successful real payment test.
- Fresh manual uploads are the agreed launch approach; no automatic old-content migration. Back up and obtain approval before deleting dummy data. Do not send to Ravish or change the live site until final handover approval.

# Reference comparison • 26 December
Observed on public pages during review. These are references for information architecture, not instructions to reproduce their visuals or features.

## EditPacks
https://editpacks.org/ and https://editpacks.org/source/grand-theft-auto-vi
- Home: category carousel, title rankings, audio artwork and New This Week. Movies: cinematic featured carousel and grid filters. Trending/search: ranking, type chips and shareable query URL. Resources: filters, featured/recent cards. Adopt useful hierarchy, not commerce, dialogue search, tools or sponsor placement.

## 411 Scenepacks
https://scenepacks.com/scps/captain-america-civil-war-136
https://scenepacks.com/actor/Robert_Downey_Jr. and https://scenepacks.com/director/Joe_Russo
- Cinematic title banner with linked year/genre/director/cast metadata, distinct list/character views and linked actor/director pages listing associated titles. Adopt the data relationships and internal discovery, but keep L4Packs’ source page compact and packs easy to reach. Ratings are optional and require valid provider permissions.

## Alpha Audios
https://alphaaudios.xyz/ | https://alphaaudios.xyz/audios | https://alphaaudios.xyz/scenepacks/movie/loki
- Audio page has compact search, style chips, sort, creator strip and large album-art cards with waveform and separate artist/creator credit. Title page shows backdrop, overview and character cards at once; it exposes versions per character. Adapt only useful structure. Keep the L4Packs "no character cards on homepage" decision.

## Live L4Packs observations
- https://l4packs.com/packs: selecting 4K produces zero results and refresh resets the filter. https://l4packs.com/manga: empty-state copy asks the user to request without an inline Request action.
- https://l4packs.com/request: dummy completed request links to GTA VI clip. https://l4packs.com/tutorials: all 22 listed tutorials show Beginner. Global search misses a common Captain America misspelling.
- https://l4packs.com/sfx: a small sound displays 0.0 MB. https://l4packs.com/resources: resource counts use “files” even for tutorial videos. Source /source/grand-theft-auto-vi and individual /pack/1158 show functional breadcrumbs, selection count, ZIP and creator credit; preserve them.
Review scope: read-only public website inspection. No login, media playback/download, source edits, data changes or developer communication.

# Sitewide decisions • v0.4

## 24  Discovery and interaction rules
- Homepage: use a ranked Top 10 title row when enough real data exists. Do not add stores, unrelated software tools, floating promos or extra search bars. L4XYVS software remains separate; retain the existing sponsor system.
- Category and browse pages: use a featured title only when the catalogue justifies it. Keep category navigation, search, sort, filters and results easy to reach. Avoid a full-screen hero that pushes content below the fold.
- Search: show matching titles first and relevant resource results after them. Keep only supported filters. Do not introduce dialogue/transcript or quote search in this scope.
- Creator Kit: highlight featured and recent resources with suitable software/type filters, but do not duplicate the entire catalogue or add a software store. Music and SFX are distinct discovery experiences, not an indiscriminate combined feed.
- Requests: show existing public queue and clear statuses for signed-out visitors; require login only for actions that need it. Add genuine monthly most-requested rankings when votes are available, and avoid duplicate requests.
- Footer: keep visual shortcuts, legal/support links and interactive branding. Avoid stacking promotional sections or changing existing sponsor placements.

## 25  Performance Mode and responsive motion
- Add a clearly labelled, persistent Performance Mode toggle (footer and/or settings). When enabled, turn off nonessential particles, cursor animations, parallax and decorative transitions; retain functional feedback, loading indicators, and all controls.
- Respect prefers-reduced-motion by default and use cheaper effects on touch or slow devices. Motion must not delay navigation, search, reading or downloading. Avoid hover-only states; retain readable touch alternatives.
- Verify mode persists across page navigation and reload. Test desktop and real iOS/Android devices with mode on/off, slow network, reduced motion and keyboard. No overlapping fixed controls or blank content during animation.
- Ravish retains creative control of UI styling and animation. The approved placement and functional requirements guide his implementation; reference sites are inspiration, not visual templates.

## 26  Approved scope and next handover
Owner approved consolidated layout decisions on 27 December. Ravish reports core launch work is live. Remaining implementation choices and optional features are marked. Compare against completed work, verify desktop/mobile and obtain final owner handover approval. No developer communication or live-site change was made during this review.

# Final public review • v0.5

## 27  New findings for final QA
- Trending: on 27 December the weekly total was 3 downloads, but ranked cards showed counts such as 10 for Lucia Caminos and 3 for Ada Wong. The title chart showed 1 and 0 respectively. Use the same 7-day data to calculate and display rank/count in weekly lists; explicitly label lifetime counts if displayed separately. Confirm tie-breaking and zero-activity behaviour. The All Packs “Most downloaded” sort correctly ordered the current sample by total downloads.
- Advertise page: monthly visitors, page views, downloads, registered users and Discord members still say “Live at launch.” Before opening advertising, verify available measurements and show accurate figures with a defined period; otherwise mark them unavailable. Do not fabricate numbers. This does not change normal sponsor placements or gateway behaviour.
- Public policy copy: Terms, Privacy, Refunds, Digital Delivery and DMCA open successfully. Before launch, ensure legal/operator information, analytics disclosures, creator approval rules and payment access/renewal language reflect the real implementation. Obtain appropriate review; do not remove required operator information simply for branding.

## 28  Regression checks and review limits
Public navigation, exact-name search, category and resource pages, pack metadata and clip selection worked in the desktop review. Selecting both GTA VI sample clips displayed 73.6 MB and a selected ZIP action; no files were downloaded. Public Premium correctly showed Launching Soon. Previously recorded typo-search, empty categories, test request and 0.0 MB SFX label still need their planned changes.
Ravish reports faster download checks, a successful 45-clip/4.5 GB ZIP, resume support, restored database backup, mobile Trending fix and added security. These are developer-reported, not independently verified here. Real phone, authenticated permissions, storage/download flows, forms and paid membership require owner/developer testing with authorised test files. Keep public Premium closed; Workers Paid and real payment are deferred until the card works.

## 29  Owner mobile screenshots — 27 December
IMG_3748 shows the existing mobile Trending Characters portrait grid; remove it from home and display title/source posters instead. IMG_3749 shows small round portraits in the source character selector and group heading; enlarge them into square cards/portraits. Check the clipped pack metadata in the same view against the mobile layout requirements. These are owner-supplied screenshots, not an independent full mobile test.

# YouTube Clipper • v0.7

## 30  Creator/Admin upload tool
Owner-approved scope: integrate an optional YouTube Clipper workflow into existing creator/admin uploads, taking inspiration from EditPacks (owner screenshots IMG_3750 and IMG_3751). It applies ONLY to ScenePacks and Combined Clip Packs. Separate Clip Packs, Intros and Creator Kit resources are excluded. This is not a public downloader.
- Enter a YouTube video or Shorts link; validate it and retrieve permitted metadata such as title, channel, video ID, duration and thumbnail. Show an embedded preview or a preview of the authorised original file. Choose full length or trim start/end; optionally assemble multiple authorised ranges into one combined file.
- Preserve the highest available native resolution, FPS and audio quality of the authorised source file. Show actual detected quality before processing; do not promise 4K when the input is lower resolution or label artificial upscaling as native quality.
- Output: ScenePack or Combined Clip Pack only. Select existing source and character (or create them only through existing authorised workflows), category, season/details, pack title, processing type, description and applicable metadata. Prefill where possible and enable correction.
- Use existing upload permissions, storage, duplicate checks, minimums (Section 31) and review/publish controls. Show processing progress, clear errors and retry/cancel status. After successful processing/review, the pack appears in the normal source and catalogue listings with the same download flow as other authorised packs.
- Display a distinctive red YOUTUBE provenance badge on the pack card and detail page when a valid YouTube source is associated. Link to the original video and credit the original channel separately from the L4Packs uploader. Do not imply YouTube sponsorship or endorsement; follow applicable branding and metadata requirements.

## Feasibility and rights gate
Ravish must verify the ingestion method, processing/storage cost, permissions and applicable YouTube terms before enabling direct import. YouTube API policy restricts downloading or rehosting audiovisual content without written approval. Use creator-owned or otherwise authorised original files supplied to L4Packs unless a permitted import path is established. Do not fetch or host unlicensed videos or music, bypass restrictions, or misrepresent source quality.
Reference: https://developers.google.com/youtube/terms/developer-policies

# Creator upload guidelines • v0.8

## 31  Upload notes, minimums and bulk permissions
Show an Upload Guidelines / Notes box at the top of every Creator/Admin upload form. Its content must reflect the selected resource type and remain visible before file submission. Use short readable requirements, not a large modal; show relevant validation errors inline.
| Upload type | Minimum requirement |
| ScenePack | At least 1 minute (60 seconds) per ScenePack. |
| Intro | At least 1 minute (60 seconds) per individual Intro. |
| Separate Clip Pack | At least 10 valid individual clips in each pack. |
| Combined Clip Pack | At least 10 clips/scenes represented in the combined video; verify declared count during review. |
| SFX, Voice Lines, Music, Pictures, Overlays, Tutorials | No arbitrary duration or count minimum. Require appropriate file type, valid resource metadata and quality/rights checks for that resource. |

## Validation and bulk upload
- Enforce the minimums for new uploads in both the UI and server-side validation. Reject shorter ScenePacks/Intros and separate packs with fewer than 10 valid clips; communicate the exact problem before final submission. Do not infer combined clip count from duration or file count: require a declared count and validate with available clip markers/creator review.
- Apply rules to authorised local uploads, external-file workflows and the approved Clipper scope. When external metadata cannot be verified, hold for owner review rather than silently bypassing the rule. Do not retroactively delete existing content.
- Allow permitted creators to submit multiple eligible items in bulk without an arbitrary business-level item cap; respect practical processing/file-size/storage limits with queued batches and per-item progress. A bulk submission must not merge separate Intro items or accidentally combine independently intended packs.
- Bulk access must remain owner-controlled through creator/category permissions. Keep existing restrictions and approval settings, prevent unapproved users from bulk uploading, and show per-item validation; valid items should not be lost when another item fails. Owner may grant access selectively.
Acceptance: test 59s vs 60s ScenePack/Intro, 9 vs 10 separate clips, a combined clip pack reviewed against its declared count, short SFX, mixed-validity bulk submissions, and an account without bulk permission.