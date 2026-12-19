import { getMeter } from "@/db/queries/downloads";
import { getActor } from "@/lib/guard";
import { json } from "@/lib/site-api";

/** Header ka free meter + account pages: kitne free downloads bache (logged in hi). Guest = null. */
export async function GET() {
  const actor = await getActor();
  return json({ meter: actor ? await getMeter(actor) : null });
}
