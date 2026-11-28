import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pool, query, withTransaction } from "./pool";

// src/db/migrations ki har .sql file jo abhi tak nahi chali, usko naam ke order mein chalata hai.
// Chalao: npm run db:migrate
const dir = path.join(process.cwd(), "src", "db", "migrations");

async function main() {
  // Yeh table yaad rakhti hai ki kaunsi files chal chuki hain (sirf pehli baar banti hai)
  await query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name   text PRIMARY KEY,
      run_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  // Jo files pehle chal chuki hain unke naam
  const { rows } = await query<{ name: string }>("SELECT name FROM _migrations");
  const done = new Set(rows.map((r) => r.name));

  // Folder ki saari .sql files, naam ke order mein (001, 002, 003 …)
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

  let ran = 0;
  for (const file of files) {
    if (done.has(file)) continue; // pehle chal chuki hai → skip
    const sql = await readFile(path.join(dir, file), "utf8");
    // File ki SQL aur uski _migrations entry saath mein save hongi, ya dono nahi
    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query("INSERT INTO _migrations (name) VALUES ($1)", [file]);
    });
    console.log(`✅ ${file}`);
    ran++;
  }
  console.log(ran ? `Done: ${ran} migration(s) run.` : "Nothing to run: the database is up to date.");
}

main()
  .catch((err) => {
    console.error("Migration failed ❌", err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
