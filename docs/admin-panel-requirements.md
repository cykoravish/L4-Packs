# Admin panel + creator permission requirements (client, 13 Dec 2026)

Sent on Discord on 13 Dec 2026, together with: "design phase complete", "move forward with the
backend + plan the dedicated L4Packs Discord server", "share your development roadmap first so
nothing gets missed", "suggest what to add / improve / remove; finalise everything before
backend starts". Verbatim below.

```text
L4PACKS — ADMIN PANEL & CREATOR PERMISSION REQUIREMENTS

bro here is how i want the complete admin panel and creator permission system to work

1. SINGLE ADMIN PANEL
- Add an Admin Panel option below Profile in the account dropdown.
- The panel should be accessible at https://l4packs.com/admin.
- Only authorized users should have access.
- No separate creator dashboard. Owners, staff and creators use the same panel with different permissions.

2. CREATOR UPLOAD PERMISSIONS
I want to control what each creator is allowed to upload. Permissions should be independently configurable for:
- ScenePacks & Clip Packs (one combined permission)
- Music
- SFX
- Voice Lines
- Pictures
- Tutorials
- Other resource types added in the future

A creator with Packs permission can upload both ScenePacks and Clip Packs across all available categories, including anime, movies, series and games. They cannot upload music, SFX or other resources unless separately authorized. I should be able to grant or revoke multiple permissions at any time.

3. CREATOR APPLICATIONS
- Keep the application form simple, with a single primary contribution type per application.
- All applications should appear in my admin panel.
- I can approve or reject applications and select the actual upload permissions granted.
- I can grant additional permissions later without requiring a new account.

4. UPLOAD APPROVAL SYSTEM
- All creator uploads require my approval before publication. Creators cannot publish directly.
- I can review, approve, reject or delete submissions and provide rejection reasons.
- Creators can edit their own pending submissions.
- Changes to published content and deletion remain under my control.
- Prevent duplicate ScenePacks according to the agreed content rules.

5. CREATOR PANEL INTERFACE
Keep it simple and clean: permitted upload sections, My Uploads, and pending, approved and rejected submission statuses. No advanced creator analytics or unnecessary dashboard features.

6. USERS, STAFF & PERMISSIONS
- Full owner control over creator and staff permissions, including suspension and bans.
- Staff access should be limited to explicitly authorized management functions. Final publishing approval remains owner-only.
- Revoking upload permission must not automatically remove previously published content.
- Enforce permissions on the backend for every protected action, not just by hiding interface elements.
- Staff must never be able to modify owner permissions or grant themselves unauthorized access.

7. DISCORD INTEGRATION
- Connect the dedicated L4Packs Discord server to the website.
- Automatically add or remove corresponding creator roles when website permissions change.
- The website remains the primary source of permissions.
- Provide controls for role and channel configuration and new upload notifications.
- Handle failed synchronization safely and allow retries.

8. OWNER OVERVIEW
Show total users, uploads, downloads, views and pending approvals, with quick access to important management sections.

9. CONTENT MANAGEMENT
- Manage all packs and resources: add, edit, hide, delete and feature content.
- Manage sources, characters, categories and related metadata.
- Control featured content on the homepage.
- Support search, filters and appropriate bulk actions.
- Provide trash and restore for recoverable content deletions.

10. REQUESTS & REPORTS
- Review and manage user pack requests and their statuses.
- Handle broken links, incorrect content and copyright/DMCA reports.
- Allow authorized management actions while preserving relevant report history.

11. DOWNLOAD MANAGEMENT
- Configure the free download limit and reset timing (current proposed default: 5 per day).
- View download history and manage download restrictions.
- Count a single download request as one download even when multiple clips are selected.
- Support the agreed single-clip, selected-clips and full-pack download flows where files are available individually.

12. PREMIUM MANAGEMENT
- Manage subscription plans, pricing, benefits and premium users.
- Configure unlimited downloads and gateway bypass for premium users as planned.
- Track subscription status and synchronize relevant Discord roles.
- Final pricing and payment implementation are still to be decided.

13. SPONSORS & ADVERTISEMENTS
- Manage sponsor cards, banners, destination links and placements.
- Enable or disable individual promotions.
- Track sponsor impressions and clicks where applicable.

14. DOWNLOAD GATEWAY
- Enable or disable the gateway from the admin panel.
- Configure countdown duration and sponsor links.
- Enforce download eligibility and premium bypass on the backend.

15. WEBSITE ANALYTICS
- Show lifetime and last 7 days views and downloads.
- Show popular packs and overall website performance.
- Keep analytics focused on useful owner-level information.

16. STORAGE MANAGEMENT
- Monitor Cloudflare R2 storage usage and uploaded files.
- Manage external Mega and Google Drive links and flag broken links where detectable.
- Avoid deleting files still referenced by published content.

17. WEBSITE SETTINGS
- Manage announcements, maintenance mode, social links, contact information and general settings.
- Keep sensitive settings restricted to the owner.

18. AUDIT LOGS, SECURITY & BACKUPS
- Record important staff and owner actions, including permission changes and content moderation.
- Protect owner access and validate all administrative requests on the backend.
- Provide database backups and a practical recovery process.
- Keep destructive actions protected by confirmation.

19. SUGGESTED ADMIN SIDEBAR
Overview
Content: All Content, Sources & Categories, Upload Approvals, Requests, Reports
Community: Users, Creators, Applications, Roles & Permissions
Monetization: Downloads, Premium, Sponsors & Ads, Download Gateway
System: Analytics, Storage, Discord Integration, Audit Logs, Settings

This sidebar is a suggested organization, not a requirement for an exact visual layout. Creators should only see their permitted upload sections and My Uploads.

20. SCOPE & ROADMAP
As the owner i should have full access to the entire admin panel. Keep the implementation simple, secure and flexible enough for future expansion. Include these requirements in the backend development roadmap. Shop is postponed and advanced creator analytics are not required. Review the previous website requirements before implementation and confirm any unresolved decisions with me. These are planned requirements, not a claim that the features are already implemented.

```
