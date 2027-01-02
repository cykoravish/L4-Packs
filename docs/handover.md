# L4Packs: run, rebuild and restore without the developer

For the owner of L4Packs, or any developer they hire. Written 2 Jan 2027.

Never put a password, token or secret in this file, in the repository or in a chat.

## 1. What L4Packs is made of

| Part | Where it runs | Name |
|---|---|---|
| Website + Discord bot | Cloudflare Workers | `l4packs` |
| Database | Cloudflare D1 | `l4packs` |
| Uploaded videos, ZIPs, audio, database backups | Cloudflare R2, private | `l4packs-files` |
| Posters, photos, covers, previews | Cloudflare R2, public at `media.l4packs.com` | `l4packs-media` |
| Built pages (made again on every deploy) | Cloudflare R2 | `l4packs-cache` |
| Domain `l4packs.com` | Registered at GoDaddy, DNS on Cloudflare | |
| Code | GitHub, a private repository in the owner's account | |

There is also an unused test copy, `l4packs-staging` (Worker, database, 3 buckets).

## 2. Ownership and access

The website, the database, the uploaded files and the domain are in the owner's own accounts. Nothing on the live site runs from
the developer's computer.

The owner should be able to log in to each of these without the developer. Tick it after trying it.

- [ ] Cloudflare account "L4packs.admin@gmail.com's Account", role Super Administrator
- [ ] GoDaddy (domain renewal)
- [ ] The Gmail inbox `l4packs.admin@gmail.com` (all site mail arrives there)
- [ ] Discord Developer Portal, team "L4Packs" (login + bot)
- [ ] Both Discord servers, as server owner
- [ ] Patreon page and the Patreon app (API client)
- [ ] TMDB account (the token that loads titles and cast)
- [ ] The GitHub repository with the code (in the owner's own GitHub account)
- [ ] Google Search Console for l4packs.com
- [ ] Two-factor login is on for Cloudflare, GoDaddy, Gmail, Discord, Patreon and GitHub

Access the developer has today. Review it only after section 7 is done:

- Cloudflare: member with Super Administrator
- Website: `owner` role on l4packs.com
- Discord: member of the Developer Portal team, and of the servers
- Google Search Console: set up with the developer's Google account
- The Cloudflare tokens `CF_ANALYTICS_TOKEN` and `CF_D1_TOKEN` belong to the developer's login. **Replace both before removing
  the developer from Cloudflare**, otherwise nightly backups and usage numbers stop.

## 3. Secrets

They are stored in Cloudflare and can't be read back, only replaced. Set one with
`npx wrangler secret put NAME`, then paste the value when asked.

| Name | What it does | Where a new one comes from |
|---|---|---|
| `BETTER_AUTH_SECRET` | Signs logins, encrypts stored tokens | Any random 32+ characters. After a change everyone logs in again and Patreon must be connected again |
| `DISCORD_CLIENT_SECRET` | Discord login | Developer Portal → L4Packs → OAuth2 |
| `DISCORD_BOT_TOKEN` | Discord bot | Developer Portal → L4Packs → Bot |
| `PATREON_CLIENT_ID`, `PATREON_CLIENT_SECRET` | Premium | Patreon → Clients & API Keys |
| `TMDB_TOKEN` | Titles, cast, photos | TMDB → Settings → API → Read Access Token |
| `CF_ANALYTICS_TOKEN` | Usage page in the admin | Cloudflare → API Tokens, permission "Account Analytics: Read" |
| `CF_D1_TOKEN` | Nightly database backup | Cloudflare → API Tokens, permission "D1: Edit" |

Settings that are not secret (owner Discord id, database id, buckets) are in `wrangler.jsonc`.

## 4. Set up a computer

1. Install Node.js 22 or newer, and Git. On Windows also turn on Developer Mode.
2. Download the code from GitHub (`git clone …`) and open that folder in a terminal.
3. Run `npm ci`.
4. Run `npx wrangler login` and choose the L4Packs Cloudflare account.

This is enough to publish. Only to log in on a local copy (`npm run dev`), also make a file named `.dev.vars` in the folder. It is never
uploaded to GitHub:

```
BETTER_AUTH_URL="http://localhost:3000"
BETTER_AUTH_SECRET="any random 32+ characters"
DISCORD_CLIENT_ID="1578311832077205594"
DISCORD_CLIENT_SECRET="from the Discord Developer Portal"
OWNER_DISCORD_IDS="your Discord user id"
```

## 5. Publish a change

```
npm run db:migrate:remote     # only changes something when there is a new file in src/db/migrations-d1
npm run deploy
```

- Always use `npm run deploy`. It builds every page from the live database, checks it, publishes, then opens the pages once.
  Publishing any other way can leave pages broken.
- Don't change anything in the admin panel while it runs.
- Build and check without publishing: `node scripts/deploy.mjs --check`.
- Undo the last publish: `npx wrangler rollback`. This brings back the code, not the database.

## 6. Backups

**Once a month (5 minutes):** open Admin → System → Backups, check that the newest copy is from last night, and download one copy to
a safe place outside Cloudflare.

- **Database:** a copy is saved every night. Admin → System → Backups lists them and has Download. Restore steps:
  `docs/backup-restore.md`.
- **Uploaded files are not in that backup.** They exist only in the two R2 buckets. For a second copy, use
  [rclone](https://rclone.org/s3/#cloudflare-r2) with an R2 API token (read only) made in the owner's account:

  ```
  rclone copy r2:l4packs-files ./l4packs-files
  rclone copy r2:l4packs-media ./l4packs-media
  ```
- **Code:** the GitHub repository. Keep one downloaded copy elsewhere too.

A downloaded database backup holds member emails and logins. Store it like a password.

## 7. Rebuild everything in a new Cloudflare account

1. Do section 4, logged in to the new account.
2. Create the storage:
   ```
   npx wrangler d1 create l4packs
   npx wrangler r2 bucket create l4packs-files
   npx wrangler r2 bucket create l4packs-media
   npx wrangler r2 bucket create l4packs-cache
   ```
3. In `wrangler.jsonc`, put the new database id in `DB`, `NEXT_TAG_CACHE_D1` and `D1_DATABASE_ID`. Put the same id in
   `wrangler.build.jsonc`.
4. Make the backup ready with `npm run db:restore-test -- <backup>.sql`, then import it:
   ```
   npx wrangler d1 execute l4packs --remote --file .wrangler/restore/<backup>.restore.sql
   ```
5. Copy the files back into `l4packs-files` and `l4packs-media`.
6. Move the domain to the new account. Connect `media.l4packs.com` to the `l4packs-media` bucket, and set up Email
   Routing for the addresses on the site.
7. Run `npm run deploy`, then set every secret from section 3.
8. Check: open the site, log in with Discord, play a preview, download one pack, open Admin → Backups.

**What has been tested:** the nightly backup of 1 Jan 2027 was imported into an empty database on a computer (2 Jan 2027). All 51 tables and
7,150 rows came back with no errors.
A fresh copy of the code, without any secret, was installed and built on a computer (2 Jan 2027).
**Not tested yet:** the full rebuild above in a separate Cloudflare account.
