// DB backup ka restore test (Phase 7): backup ko ek KHAALI local DB mein daal ke dekhna ki poora wapas aata hai.
// Live DB ko haath nahi lagta (wahan sirf COUNT padhte hain).
//
//   npm run db:restore-test                       → abhi ka naya export (wahi API jo roz ka cron use karta hai)
//   npm run db:restore-test -- 2026-12-21T22-00-04Z.sql   → R2 mein rakha woh backup (admin Backups page wala naam)
//   npm run db:restore-test -- C:/path/backup.sql         → download kiya hua file
//
// Token .dev.vars ke CF_D1_TOKEN se aata hai, kabhi print nahi hota. Pass hone pe lib/db-backup.ts ka RESTORE_TESTED badlo.
//
// Zaroori (21 Dec): Cloudflare ki export file seedhe import NAHI hoti. Usme har table ke turant baad uski rows hain, toh
// `sources` ki rows `users` table banne se pehle aati hain (sources.created_by → users) aur D1 "no such table: main.users"
// deta hai. Isliye yeh script pehle order theek karti hai (saari tables → rows → indexes) aur woh file
// .wrangler/restore/<naam>.restore.sql mein rakhti hai. Asli restore mein WAHI file chalani hai (docs/backup-restore.md).

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const ACCOUNT = "18c669a9f0c3796db6d5c5e26f1cbfa9";
const DB_ID = "f9b3e9ce-c60e-4347-a6b7-58121f70530a";
const DIR = ".wrangler/restore-test";
const STATE = join(DIR, "state");
const DUMP = join(DIR, "backup.sql");
const KEEP = ".wrangler/restore";

/** SQL ko statements mein todna: `;` sirf quotes ke bahar (text mein ; ya naya line ho sakta hai) */
function splitSql(sql) {
  const out = [];
  let start = 0;
  let quote = null;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (quote) {
      if (c === quote) quote = null; // '' (escaped) do baar palatta hai, sahi rehta hai
    } else if (c === "'" || c === '"') quote = c;
    else if (c === ";") {
      const st = sql.slice(start, i + 1).trim();
      if (st !== ";") out.push(st);
      start = i + 1;
    }
  }
  const rest = sql.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/** PRAGMA → saari CREATE TABLE → rows → baaki (sqlite_sequence, indexes), har group mein asli order */
export function restoreOrder(sql) {
  const parts = splitSql(sql);
  const kind = (st) => (/^PRAGMA/i.test(st) ? 0 : /^CREATE TABLE/i.test(st) ? 1 : /^INSERT INTO (?!"sqlite_sequence")/i.test(st) ? 2 : 3);
  const groups = [[], [], [], []];
  for (const st of parts) groups[kind(st)].push(st);
  return { sql: groups.flat().join("\n") + "\n", count: parts.length, tables: groups[1].length, inserts: groups[2].length };
}

// Seedha wrangler ki JS (npx.cmd + shell Windows pe SQL ko spaces pe tod deta hai)
const wrangler = (args) => execFileSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const json = (args) => {
  const out = wrangler([...args, "--json"]);
  return JSON.parse(out.slice(out.indexOf("[")));
};

function devVar(name) {
  const line = readFileSync(".dev.vars", "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).trim();
}

async function freshExport() {
  const token = devVar("CF_D1_TOKEN");
  if (!token) throw new Error("CF_D1_TOKEN is missing in .dev.vars");
  const url = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database/${DB_ID}/export`;
  let bookmark;
  for (let i = 0; i < 60; i++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ output_format: "polling", ...(bookmark && { current_bookmark: bookmark }) }),
    });
    const reply = await res.json();
    if (!reply.success) throw new Error(`Export failed: ${reply.errors?.[0]?.message ?? res.status}`);
    const r = reply.result ?? {};
    if (r.status === "error") throw new Error(`Export failed: ${r.error}`);
    bookmark = r.at_bookmark ?? bookmark;
    if (r.status === "complete" && r.result?.signed_url) return Buffer.from(await (await fetch(r.result.signed_url)).arrayBuffer());
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  throw new Error("Export took too long");
}

const arg = process.argv[2];
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });

let source;
if (!arg) {
  writeFileSync(DUMP, await freshExport());
  source = "a fresh export of the live DB";
} else if (existsSync(arg)) {
  writeFileSync(DUMP, readFileSync(arg));
  source = arg;
} else {
  wrangler(["r2", "object", "get", `l4packs-files/backups/db/${arg.replace(/^backups\/db\//, "")}`, "--remote", "--file", DUMP]);
  source = `R2 backup ${arg}`;
}
const raw = readFileSync(DUMP, "utf8");
const fixed = restoreOrder(raw);
mkdirSync(KEEP, { recursive: true });
const name = (arg ? basename(arg) : `export-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}Z.sql`).replace(/\.sql$/, "");
const RESTORE = join(KEEP, `${name}.restore.sql`);
writeFileSync(RESTORE, fixed.sql);
console.log(`1. Backup: ${source} (${(raw.length / 1024).toFixed(0)} KB, ${fixed.count} statements: ${fixed.tables} tables, ${fixed.inserts} rows)`);
console.log(`   Restore-ready file: ${RESTORE}`);

// 2. Khaali local DB (apna alag folder, asli .wrangler/state ko nahi chhoota) mein import
const t0 = Date.now();
wrangler(["d1", "execute", "DB", "--local", "--persist-to", STATE, "--file", RESTORE, "--yes"]);
console.log(`2. Imported into an empty database in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// 3. Restore hua DB: tables, integrity, foreign keys
const local = (sql) => json(["d1", "execute", "DB", "--local", "--persist-to", STATE, "--command", sql]);
const tables = local("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name")[0].results.map((r) => r.name);
// D1 integrity_check nahi chalne deta, quick_check deta hai (wahi jaanch, indexes ke andar ki gintee chhod ke)
const integrity = local("PRAGMA quick_check")[0].results[0];
const fk = local("PRAGMA foreign_key_check")[0].results;
console.log(`3. ${tables.length} tables, integrity: ${Object.values(integrity)[0]}, foreign key problems: ${fk.length}`);

// 4. Har table ki rows: restore vs live (live pe sirf COUNT)
const countSql = tables.map((t) => `SELECT '${t}' AS t, COUNT(*) AS n FROM "${t}"`).join("; ");
const toMap = (res) => Object.fromEntries(res.flatMap((r) => r.results).map((r) => [r.t, r.n]));
const restored = toMap(local(countSql));
const live = toMap(json(["d1", "execute", "DB", "--remote", "--command", countSql]));
const diff = tables.filter((t) => restored[t] !== live[t]);
const rows = Object.values(restored).reduce((a, b) => a + b, 0);
console.log(`4. ${rows} rows restored. Tables that differ from live now: ${diff.length ? diff.map((t) => `${t} (${restored[t]} vs ${live[t]})`).join(", ") : "none"}`);

// 5. Migrations: backup ka aakhri migration = repo ka aakhri
const lastMig = local("SELECT name FROM d1_migrations ORDER BY id DESC LIMIT 1")[0].results[0]?.name;
console.log(`5. Last migration in the backup: ${lastMig}`);

const ok = String(Object.values(integrity)[0]) === "ok" && fk.length === 0 && tables.length > 20;
console.log(ok ? "\nPASS: the backup restores cleanly." + (diff.length ? " (Differences = rows written on live after the backup was made.)" : "") : "\nFAIL: see above.");
rmSync(DIR, { recursive: true, force: true });
process.exit(ok ? 0 : 1);
