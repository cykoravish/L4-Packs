# L4Packs - Final roadmap (website + Discord)

Approved by the client on 14 Dec 2026. Built from his earlier requirements, `docs/pack-system-spec.md`,
`docs/admin-panel-requirements.md`, our backend + Discord roadmaps, and his final decisions
(`L4Packs_Final_Roadmap_Decisions.txt`, 14 Dec). This is also the text sent to the client.

---

L4PACKS - FINAL ROADMAP (WEBSITE + DISCORD)
Updated with your final decisions.


YOUR FINAL DECISIONS (locked in)

1. Discord auto-join: yes, during website login, with the user's consent (Discord shows a permission screen).
2. Staff permissions: set separately for each staff member. You decide who can manage content, requests, reports and support tickets. Final upload approval and sensitive settings stay yours only. Creators get no staff features unless you grant them.
3. Duplicate scenepacks: same source + character + scenepack type + season / episode = duplicate. You can manually allow an exception.
4. Discord structure: suggested roles + channels are fine, names finalised during development. Upload permissions stay individually customisable. Automatic public announcement only for a new source, everything else posted manually. Onboarding, optional ping roles, AutoMod + spam protection and private staff logs included. No leveling, no join-to-create voice for now.
5. Discord search: every resource type (packs, music, SFX, voice lines, pictures, tutorials), flexible for new types later. All downloads go through the website.
6. Support tickets: only you and authorised staff. Creators have no ticket access.
7. Priority requests: yes, for Premium members and server boosters.
8. Upload approvals: no trusted-creator direct publishing. Every creator upload needs your approval.


WEBSITE ROADMAP

Phase 1 - Foundation & security
- Admin Panel at l4packs.com/admin, "Admin Panel" below Profile in the account menu.
- Roles: Owner, Staff, Creator, User.
- Per-person permissions you can turn on / off at any time:
  - Upload: Packs (scenepacks + clip packs), Music, SFX, Voice Lines, Pictures, Tutorials, new types later.
  - Staff: content, requests, reports, support tickets, users (each separately).
- Owner-only: final upload approval, sensitive settings, owner permissions. Staff can never give themselves access.
- Every action is checked on the server.
- Suspend / ban, audit log, confirmation before destructive actions.
- Separate testing environment (its own database + storage), so big changes are tested there before the live site.

Phase 2 - Content management
- Sources, characters, categories (auto info + posters from TMDB / AniList, or manual).
- Upload forms per the pack spec (scenepacks, combined / separate clip packs, processing, R2 or Mega / Drive), resource uploads for every kit type.
- Big uploads with progress + resume.
- Storage limits: maximum file size per type, and a warning when total storage gets close to the limit you set.
- Incomplete upload cleanup: unfinished uploads are removed automatically after a few days.
- Duplicate check, with a manual "allow anyway" for you.
- Approval queue: approve, reject with reason, delete. Creators edit their own pending uploads. No direct publishing.
- All content: search, filters, edit, hide, feature, delete, bulk actions, trash + restore. Homepage featured content.

Phase 3 - Creators
- Simple application form (one main contribution type), from the website or Discord.
- You approve / reject and choose the exact permissions, more can be added later.
- My Uploads with Pending / Approved / Rejected.
- Removing a permission keeps already published content.

Phase 4 - Website on real data
- All pages show real packs, sources, characters, counts and search.
- Fast caching, SEO (titles, link previews, sitemap).

Phase 5 - Downloads
- Gateway on / off, countdown, sponsor from the admin panel.
- Free limit + reset period from the admin panel (default 5 per day). Premium = unlimited + no gateway.
- Single clip, selected ZIP, full ZIP (built while downloading, original quality, nothing extra stored). Tested with big 4K packs and ZIPs over 4 GB.
- Mega / Drive packs follow the same rules (see the answers below).
- Download history for users, download overview + restrictions for you.

Phase 6 - Requests, reports, sponsors & settings
- Requests with statuses and 1 vote per user (website + Discord shared). Priority requests for Premium + boosters.
- Reports: broken link, wrong content, copyright / DMCA, with history.
- Sponsor cards + banners: placements, links, on / off, impressions + clicks.
- Advertise form to the admin panel + business email.
- Settings: announcements, maintenance mode, social links, contact info (sensitive ones owner-only).

Phase 7 - Overview, analytics, storage, backups & monitoring
- Overview: users, uploads, downloads, views, pending approvals + quick links.
- Analytics: views and downloads per pack (lifetime + last 7 days), popular packs. Overall website traffic is shown separately.
- Storage: usage vs your limits, unused files. Files used by published content can never be deleted.
- Cloudflare usage + cost monitoring: requests, database and storage use against the free / paid limits, with a warning before anything would cost money.
- Automatic database backups + a tested restore process.

Phase 8 - Premium (when price + payment method are decided)
- Plans, pricing, benefits, premium users, subscription status, Discord premium role, priority requests.

Phase 9 - Launch
- Move the old site's content, keep old links working with redirects wherever possible, final testing, final legal texts, go live.


DISCORD ROADMAP

Same database as the website: Discord requests, applications and tickets appear in the admin panel. Our own L4Packs bot, controlled from the admin panel. Slash commands, buttons, dropdowns and pop-up forms.

D1 - Bot + server setup
- Bot added to the new L4Packs server, Discord section in the admin panel (channels, roles, features on / off).
- Channels + roles as suggested (names finalised together), onboarding questions, optional ping roles, AutoMod + spam protection, private staff log channel.

D2 - Roles, auto-join, announcements
- Auto-join on website login (with consent).
- Automatic roles from the website: Creator + category uploader roles, Staff, Member, Premium. Failed updates are retried automatically, and you can retry from the admin panel.
- Automatic announcement only when a new source is published (poster, title, category, button to the source page). Other announcements are posted manually.

D3 - Search
- /search for packs, plus /music, /sfx, /voiceline, /pictures, /tutorials (new resource types plug in later without rebuilding).
- Suggestions while typing, results with details, buttons to the website. All downloads go through the website.
- Extras: /trending, /new, /profile (free downloads left, premium status, only visible to the member).

D4 - Requests, applications, notifications
- /request pop-up form, shows existing packs + requests first, vote button (shared with the website). Priority requests for Premium + boosters.
- "Apply as Creator" button + /apply, into the same admin panel list as website applications.
- DMs when a request or application changes status (members can turn them off).

D5 - Support tickets
- Ticket panel with a topic dropdown, private ticket for the member + authorised staff only.
- Claim / close, full transcript saved in the admin panel, limit on open tickets per member.

D6 - Premium in Discord
- Premium role sync and priority requests, together with website Premium.

When each Discord part is built:
- Website Phase 1 -> D1
- Website Phase 2-3 -> D2
- Website Phase 4-6 -> D3, D4, D5
- Website Phase 8 (Premium) -> D6


ANSWERS TO YOUR TECHNICAL QUESTIONS

1. Download limits with Mega / Google Drive links
- Mega / Drive packs use exactly the same download button and download page as R2 packs: login, free limit, gateway and premium are checked first, and it counts as 1 download.
- The real Mega / Drive link is never shown on the website. Only after the checks pass does our server send the user to it.
- One honest limit: once someone has opened a Mega / Drive link, they could copy and share it, because those files live on Mega / Google's servers, not ours. We can't lock that. Packs stored on R2 are fully protected (the download link expires after a few minutes). So for important packs, R2 is the safer choice.

2. Pack views and downloads vs website traffic
- Every pack and resource gets its own view and download counts per day, stored in our database (lifetime + last 7 days, popular packs).
- Overall website traffic (visitors, page views) is tracked separately with Cloudflare's free Web Analytics.

3. Storage limits + incomplete upload cleanup
- You set a maximum file size per type and a total storage limit in the admin panel. Uploads over the limit are blocked, and you get a warning when storage gets close.
- If an upload is never finished (closed tab, lost connection), the partial file is deleted automatically after a few days. Files not used by any pack are listed so you can clean them up.

4. Cloudflare usage + cost monitoring
- An admin page shows Workers requests, database reads / writes and R2 storage / operations, compared with the free plan limits, with a warning before anything would cost money.
- For this I'll need a read-only Cloudflare API token from your account. I'll send you the exact steps when we get there.

5. Old website links
- Before launch I'll list all the old site's link formats and add permanent redirects to the matching new pages, so old links and Google results keep working. For this I'll need access to the old site (and its domain) when we reach the launch phase.

6. Testing environment
- A separate copy of the site with its own database and storage (e.g. a test address), so big changes are tested there before going live. Free on Cloudflare.
- For Discord, a small private test server, so the real server is never used for testing.

7. Discord bot hosting
- Our bot runs on Cloudflare as part of the website system. Slash commands, buttons, forms, dropdowns, tickets, roles, auto-join, DMs and announcements all work this way, with nothing extra to keep online.
- Onboarding, AutoMod and ping roles are built-in Discord features, so they are reliable by default.
- I'll load-test the bot in the test environment. If usage ever needs Cloudflare's paid plan ($5/month), I'll ask you first.


NEXT

Starting Phase 1 now: roles + per-person permissions, the admin panel base with the "Admin Panel" link in the account menu, users + staff + creator permission pages, ban / suspend, audit log, and the testing environment. I'll share it with you to test when it's done.
