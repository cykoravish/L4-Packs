# L4Packs

The code of [l4packs.com](https://l4packs.com): the website, the admin panel and the Discord bot.

It runs on Cloudflare: Workers (site and bot), D1 (database) and R2 (files). Built with Next.js 16, React 19, TypeScript and Tailwind CSS.

## Start here

- **[docs/handover.md](docs/handover.md)**: accounts, secrets, publishing a change, backups, rebuilding everything in a new account
- **[docs/backup-restore.md](docs/backup-restore.md)**: how the database backup works and how to restore it

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Installs the packages |
| `npm run dev` | Runs the site on this computer, with an empty local database (`npm run db:migrate` first) |
| `npm run cf-typegen`, `npx next typegen`, then `npx tsc --noEmit` | Checks the types |
| `npm run db:migrate:remote` | Applies new database changes to the live site |
| `npm run deploy` | Builds, checks and publishes the live site. Don't publish any other way |
| `npm run db:restore-test` | Tests a database backup |

## Where things are

| Folder | What is inside |
|---|---|
| `src/app/(site)` | Public pages |
| `src/app/admin` | Admin panel |
| `src/app/api` | API routes |
| `src/components` | Parts of the pages |
| `src/db/migrations-d1` | Database structure, in numbered files |
| `src/db/queries` | Everything that reads or writes the database |
| `src/lib` | Rules, downloads, uploads, backups, Patreon |
| `src/lib/discord` | Discord bot |
| `worker.ts` | Entry point on Cloudflare: big uploads, downloads, nightly jobs, bot |

Most code comments are in Hinglish. Every text on the site is in English.

Passwords and tokens are never in this repository. They are stored in Cloudflare, see section 3 of the handover guide.
