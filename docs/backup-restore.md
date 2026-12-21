# Database backups and restore

How the L4Packs database (Cloudflare D1 `l4packs`) is backed up and brought back. Phase 7, 21 Dec 2026.

## What runs on its own

- **Nightly backup:** at 22:00 UTC (3:30 am IST) the Worker cron (`worker.ts` → `nightlyBackup()` in
  `src/lib/db-backup.ts`) does three things:
  1. It asks the D1 export API for a full `.sql` dump.
  2. It saves the dump in the private `l4packs-files` bucket as `backups/db/<UTC time>Z.sql`.
  3. It deletes old copies.
- **Kept:** every copy from the last 30 days, plus the first copy of each month for 12 months. The newest copy is
  never deleted.
- **Needs:**
  - The `CF_D1_TOKEN` secret: a user API token with only "D1: Edit", limited to the L4 account.
  - The `D1_DATABASE_ID` var in `wrangler.jsonc`.
  - If the token is missing, the cron logs `[backup] skipped` and the admin Overview shows a warning.
- **Admin → System → Backups** (`/admin/backups`, owner only) has:
  - the list of copies, "Back up now" and Download;
  - Download needs a login less than 30 minutes old, and every backup and download goes into the audit log.
- **D1 Time Travel** is built in: every change from the last 7 days (30 on Workers Paid) can be rewound to any minute.
- **Not covered:** uploaded files in R2 (videos, ZIPs, audio, pictures). Trash keeps them until "delete for good".

## Restore test (repeat after big schema changes)

```
npm run db:restore-test                              # fresh export of live, same API as the cron
npm run db:restore-test -- 2026-12-22T22-00-03Z.sql  # a copy from R2 (name as on the Backups page)
npm run db:restore-test -- C:/Downloads/l4packs-db-….sql
```

What the script does:
1. Fixes the statement order (see below).
2. Imports the file into an **empty local** D1 (`.wrangler/restore-test`, deleted afterwards).
3. Runs `PRAGMA quick_check` + `foreign_key_check`.
4. Compares the row count of every table with live. Live is only read.

After a pass, update `RESTORE_TESTED` in `src/lib/db-backup.ts`; the Backups page shows it.

The restore-ready file stays in `.wrangler/restore/<name>.restore.sql` (gitignored). It holds member data and sessions,
so delete it when done.

**Why the order fix is needed:**
- Cloudflare's export writes each table's rows right after its `CREATE TABLE`. Because of that, `sources` rows come
  before the `users` table exists.
- Importing the raw file fails with `no such table: main.users`.
- The script outputs: PRAGMA → all tables → all rows → `sqlite_sequence` + indexes.
- **Always restore from the `.restore.sql` file, never the raw download.**

Last test: 21 Dec 2026. 33 tables, 887 rows, quick_check ok, 0 foreign key problems, every table matched live.

## Restoring for real

### A. Something went wrong in the last 7 days: Time Travel (seconds)

```
npx wrangler d1 time-travel info DB --timestamp=2026-12-21T10:30:00+05:30   # check the point
npx wrangler d1 time-travel restore DB --timestamp=2026-12-21T10:30:00+05:30
```

- The whole DB goes back to that minute. Anything written after it is lost: uploads, downloads counted, new members.
- The restore prints an **undo bookmark**. Save it; `--bookmark=<it>` undoes the restore.
- Then run `node scripts/refresh-catalog.mjs`, so public pages rebuild from the restored data.

### B. Older than 7 days: from a backup copy (~15 min)

1. Make the restore-ready file and test it:
   ```
   npm run db:restore-test -- <name>.sql
   ```
2. Create a new empty database (free):
   ```
   npx wrangler d1 create l4packs-restore
   ```
   Note the id it prints.
3. Import into it:
   ```
   npx wrangler d1 execute l4packs-restore --remote --file .wrangler/restore/<name>.restore.sql
   ```
4. Spot-check it:
   ```
   npx wrangler d1 execute l4packs-restore --remote --command "SELECT COUNT(*) FROM users"
   ```
   Also check `packs` and `sources`.
5. Point the site at it in `wrangler.jsonc`:
   - `DB` and `NEXT_TAG_CACHE_D1`: set the new `database_name` + `database_id`.
   - Set `D1_DATABASE_ID` to the new id.
   - Then run `npm run deploy`.
6. Keep the old database for a few days, then delete it in the dashboard.

Never import into the live `l4packs` DB directly: its tables already exist, so the import fails halfway.

Not yet done on real Cloudflare: steps 2–5 (only the local import is tested). It uses the same SQL engine, but a
remote dry run into a throwaway database would make it certain.
