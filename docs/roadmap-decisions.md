# Client final roadmap decisions (14 Dec 2026, verbatim)

```text
thanks bro i have reviewed both the backend and discord roadmaps and everything looks good to me

here are my final decisions and a few clarifications

1. Discord Auto Join

* yes we can enable automatic server joining during website login with user consent

2. Staff Permissions

* i want customizable permissions for each staff member
* i should be able to decide who can manage content requests reports and support tickets
* final upload approval and sensitive settings should remain under my control
* creators should not have access to staff features unless i specifically grant permission

3. Duplicate ScenePacks

* your suggested duplicate detection system is fine
* i should also be able to manually allow exceptions when needed

4. Discord Roles & Server Structure

* your suggested role and channel structure is fine
* we can finalize the channel names and layout during development
* website upload permissions should remain individually customizable as previously discussed
* automatic public announcements should only be sent when a new source is published
* other announcements can be posted manually
* onboarding and optional notification roles are fine
* AutoMod and spam protection should be included
* private staff logs should be included
* leveling and join to create voice channels are not needed for now

5. Discord Search

* include search functionality for all available resource types including pictures and tutorials
* keep the system flexible enough to support future resource types
* all downloads should go through the website

6. Support Tickets

* only the owner and authorized staff should handle support tickets
* normal creators should not have access to tickets

7. Priority Requests

* yes we can provide priority requests for premium members and server boosters
* premium pricing and payment methods can be finalized later

8. Upload Approvals

* we do not need the trusted creator direct publishing option
* every creator upload must go through my approval before being published

9. Additional Technical Requirements

* please clarify how download limits will work with external Mega and Google Drive links
* track individual pack views and downloads separately from overall website traffic
* include storage limits and incomplete upload cleanup
* include Cloudflare usage and cost monitoring
* preserve old website links during migration wherever possible
* use a separate testing environment before making major changes to the live website
* make sure the Discord bot hosting supports all required features reliably

10. Discord Server Access

i will create the dedicated L4Packs Discord server and provide you with the required permissions for setting up the bot and channels

everything else in both roadmaps looks good to me

please update the roadmaps with these decisions and you can proceed with phase 1

keep sharing progress after every phase so i can review and test everything before we move forward

also if you have any better ideas or technical suggestions during development feel free to discuss them with me

```

---

## Client feedback after testing Phase 1 (15 Dec 2026, Discord)

Phase 1 approved ("you can continue with the next phase"). New points for the upcoming phases:

1. **Creator overview and analytics** (replaces the earlier "no creator analytics"): individual creator overview in
   the owner panel, total uploads + approval status, total views + downloads, daily / monthly / lifetime analytics,
   individual pack performance. Creators can also view their own analytics.
2. **Future creator monetization:** he may pay creators per 1000 valid downloads. No payment system now, but keep the
   database and download tracking ready, with protection against fake and repeated downloads.
3. **Detailed creator permissions:** separate upload permissions for anime, movies, TV series, games and the other
   categories, instead of one combined permission for all scenepacks + clip packs.
4. **Role updates:** slight delay in the profile dropdown after a role change. Also verify session invalidation and
   backend permission enforcement. He tests download restrictions once there is real content.

---

## Client feedback after testing Phase 2 (16 Dec 2026, Discord)

Phase 2 approved: uploads, permissions, approvals, storage and the role update fix all work. "You can proceed with phase 3".

1. Add an option to upload and replace character images when creating or editing characters in sources.
2. Creators can also add new sources and characters, within their permitted categories.
3. Separate clips: creators can also use Mega / Google Drive links instead of uploading to L4
   (replaces the "separate clips only on R2" rule in `pack-system-spec.md`).
4. TMDB: check commercial licensing + pricing. Movies and series are added by hand for now.
5. Check the commercial terms of the other metadata providers too.
6. Ravish's temporary owner access is fine during development, but must be removed before launch.
7. Public pages + real content get checked in Phase 4.

**Razorpay (same day, promised for 17 Dec):** his account has its first setup done, international payments need website
verification. Pages to have ready: privacy policy, terms and conditions, refund and cancellation policy, digital delivery
policy, contact and support, DMCA policy, premium membership and pricing. "Just update the pages that need changes and add
any missing ones." The gateway itself is integrated later, once the site is ready and Razorpay approves.

### What we checked (16 Dec)

- **Razorpay docs (India)** ask for: About us, Contact us, Pricing details, Terms and conditions, Privacy policy, Refunds
  policy, a sample invoice, and test login details if paying needs a login. International cards need a registered business;
  individuals have to use PayPal. Their prohibited-business list was not found, so it is unknown how they treat movie /
  anime footage.
- **TMDB:** commercial use needs an agreement (sales@themoviedb.org). No official price is published; $149 a month is only
  a third-party figure.
- **AniList:** free in commercial services under $150 revenue a month, above that a licence (contact@anilist.co).
- **Steam:** no clear permission found for using store artwork commercially.

### Client's details for the Razorpay pages (16 Dec, Discord)

- Name: "L4Packs (operated by Abhishek Kumar as an individual). Don't present it as a registered company."
- Don't show his phone number or home address. Use support@l4packs.com, contact@l4packs.com and a contact form.
- Premium: only one plan for now, India ₹399, worldwide $5. (He did not say per month; the pages say "a month".)
- Refunds: none after a successful purchase of Premium or digital products. Duplicate payments, failed transactions and paid
  access that isn't delivered are resolved or refunded. Include applicable legal exceptions.
- All policies must be specific to L4Packs.

---

## Client feedback after testing Phase 2 fixes + Phase 3 (17 Dec 2026, Discord)

Tested OK: character creation permissions, creator applications, approvals, rejections, email notifications, audit logs,
separate clips with Mega / Drive links, the 7-day reapplication wait. "You can proceed with the next phase."

1. **AniList image importing:** character import works, but copying the images from AniList fails ("The image couldn't be
   copied from the other site"). Same for posters and backdrops. Manual uploads work. Fix for owners and creators.
2. **TMDB integration:** search + import don't work. Wants a proper search and selection like AniList, characters import too.
3. **Creator analytics:** plan an individual creator overview: total uploads, published / pending / rejected packs, total
   views + downloads, daily / monthly / lifetime statistics. Creators see only their own, the owner sees everyone's.
   Keep the foundation ready for future payments per 1000 valid downloads, with protection against fake and repeated
   downloads. No payment system now.
4. **Premium page:** make **$5/month** the main, prominent price; **₹399/month in India** smaller underneath. Keep one plan.

### What we found (18 Dec)
- 1: the server proxy `/api/admin/image` gets no image from AniList on live (404 there; Steam works). AniList, TMDB, Steam
  and YouTube images all send CORS headers, so the browser now fetches them directly; the proxy is only the fallback.
- 2: the TMDB search + characters UI is already built (same finder as AniList). Only the `TMDB_TOKEN` secret is missing.
- 3: built as the foundation + pages (18 Dec). Valid download = our default rules (see `src/lib/stats-rules.ts`), still to
  be confirmed with the client: own downloads, repeat downloads by the same member, more than 3 accounts on one network per
  upload per day, and suspended / banned accounts don't count. Views start in Phase 4, downloads in Phase 5.
