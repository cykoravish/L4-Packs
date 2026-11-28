import { pool, query } from "./pool";

// Check: kya DATABASE_URL wale database tak pahunch pa rahe hain?  Chalao: npm run db:check
async function main() {
  const { rows } = await query<{ db: string; db_user: string; now: Date }>(
    "SELECT current_database() AS db, current_user AS db_user, now() AS now",
  );
  console.log("Connected ✅", rows[0]);
}

main()
  .catch((err) => {
    console.error("Connection failed ❌", err.message);
    process.exitCode = 1;
  })
  // Pool connections khule rakhta hai; unhe band karo taaki script exit ho sake
  .finally(() => pool.end());
