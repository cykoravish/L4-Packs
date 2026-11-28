import pg from "pg";

// DATABASE_URL nahi mila toh yahin ruk jao, saaf error ke saath
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing. Add it to .env.local");
}

// Dev mein Next har save pe yeh file dobara chalata hai. Pool ko globalThis pe
// rakhne se har save pe naye connections nahi khulte.
const globalForDb = globalThis as unknown as { pgPool?: pg.Pool };

// Poore app ke liye ek hi pool (default: max 10 connections)
export const pool = globalForDb.pgPool ?? new pg.Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.NODE_ENV !== "production") globalForDb.pgPool = pool;

// Ek query chalao. Values hamesha `params` mein jaati hain ($1, $2 …), `text` ke andar kabhi nahi.
export function query<Row extends pg.QueryResultRow>(text: string, params?: unknown[]) {
  return pool.query<Row>(text, params);
}

// Kai queries ko ek unit ki tarah chalao: ya toh sab save hongi, ya ek bhi nahi.
// `fn` ke andar `client` use karo (`query` nahi), taaki saari queries ek hi connection pe chalein.
export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect(); // pool se ek connection udhaar lo
  try {
    await client.query("BEGIN"); // transaction shuru
    const result = await fn(client); // tumhari saari queries yahan chalti hain
    await client.query("COMMIT"); // sab theek raha → sab save
    return result;
  } catch (err) {
    await client.query("ROLLBACK"); // kahin error aaya → sab cancel
    throw err;
  } finally {
    client.release(); // connection wapas pool ko do
  }
}
