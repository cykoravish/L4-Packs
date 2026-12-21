// Purane deploys ka page cache saaf karna (worker.ts ka roz ka cron). Yahan next / server-only import nahi.
//
// Kyun: OpenNext har deploy pe saare bane pages R2 mein `incremental-cache/<build id>/…` mein rakhta hai, aur purane build
// ki files kabhi nahi hatata. 21 Dec ko l4packs-cache 9.8 GB ka ho gaya tha (R2 free = 10 GB poore account ke liye).
// Chalta hua build id cron ko pakka pata nahi hota, isliye rule: jis build mein sabse taaza file hai woh rakho, aur jis
// build mein pichle KEEP_HOURS mein kuch likha gaya woh bhi (abhi-abhi hua deploy / rollback ke liye). Baaki sab hatao.
// Galti se kuch hat bhi jaaye toh nuksaan sirf itna: woh page agli visit pe dobara banta hai.

const PREFIX = "incremental-cache/";
const KEEP_HOURS = 24;
/** Ek cron mein itni files tak: Worker ki ek chalan ki had (1000 binding calls) se kaafi neeche */
const MAX_DELETE = 20_000;

type Build = { id: string; newest: number; keys: string[] };

export async function cleanupBuildCache(env: CloudflareEnv): Promise<{ deleted: number; kept: string[] }> {
  const bucket = env.NEXT_INC_CACHE_R2_BUCKET;
  if (!bucket) return { deleted: 0, kept: [] };

  const builds = new Map<string, Build>();
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix: PREFIX, cursor, limit: 1000 });
    for (const o of page.objects) {
      const id = o.key.slice(PREFIX.length).split("/")[0];
      // Build id ke bina wali key (jaise tag files) ko haath nahi lagate
      if (!id || !o.key.slice(PREFIX.length + id.length).startsWith("/")) continue;
      const b = builds.get(id) ?? { id, newest: 0, keys: [] };
      b.newest = Math.max(b.newest, o.uploaded.getTime());
      b.keys.push(o.key);
      builds.set(id, b);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  const all = [...builds.values()].sort((a, b) => b.newest - a.newest);
  const recent = Date.now() - KEEP_HOURS * 3600_000;
  const keep = all.filter((b, i) => i === 0 || b.newest >= recent);
  const drop = all.filter((b) => !keep.includes(b)).flatMap((b) => b.keys).slice(0, MAX_DELETE);

  for (let i = 0; i < drop.length; i += 1000) await bucket.delete(drop.slice(i, i + 1000));
  return { deleted: drop.length, kept: keep.map((b) => b.id) };
}
