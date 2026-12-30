// Cloudflare Worker ka darwaza (wrangler.jsonc "main"). Sab kuch Next ko jaata hai, yeh cheezein chhod ke:
// 1. File ke tukde: Next unhe poora memory mein bharta (Worker ke paas 128 MB hai), yahan seedha R2 mein behte hain.
// 2. Private file ka preview: badi video R2 se seedha browser tak behti hai.
// 3. Site ke player ka audio (music / SFX / voice lines) aur gallery ki chalti GIF, wahi seedha R2 se.
// 4. Member ka download (file / clip ZIP, Phase 5): gateway + ginti Next mein, phir signed link se yahan seedha R2 se.
// 5. Discord bot ke slash commands / buttons (Discord D1): Discord 3 second mein jawab maangta hai.
// 6. "Kaun login hai?" (har page pe): 1-2 ms mein yahin, shak ho toh Next (lib/session-fast.ts).
// 7. Roz ka cleanup + DB backup, har 10 min Discord roles + naye titles (cron): Next ke paas `scheduled` hota hi nahi.
// `next dev` / `next start` mein yeh file nahi chalti, wahan app/api/upload/{part,file}/route.ts, app/api/kit/{audio,picture} aur
// app/api/download/get wahi kaam karte hain.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore: OpenNext build ke baad hi banti hai
import next from "./.open-next/worker.js";
// Next ka poora server code Worker start hote waqt khule. OpenNext ise pehli request ke andar kholta hai, aur woh kharcha
// (200+ ms CPU) us request ke 10 ms mein gina jaata tha: login, admin aur 404 tak 503 dete the (26 Dec). Start ka CPU alag hai.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore: OpenNext build ke baad hi banti hai
import "./.open-next/server-functions/default/handler.mjs";
import { DL_PATH, handleDownload, handleZipPart, ZIP_PART_PATH } from "./src/lib/download-core";
import { cleanupUploads, handleFile, handleKitAudio, handleKitPicture, handlePart, handlePromoVideo } from "./src/lib/upload-core";
import { AUDIO_PATH, FILE_PATH, PART_PATH, PICTURE_PATH } from "./src/lib/upload-rules";
import { PROMO_VIDEO_PATH } from "./src/lib/promo-rules";
import { cleanupBuildCache } from "./src/lib/cache-cleanup";
import { nightlyBackup } from "./src/lib/db-backup";
import { handleInteraction, INTERACTIONS_PATH } from "./src/lib/discord/interactions";
import { verifyInteraction } from "./src/lib/discord/verify";
import { runDiscordJobs } from "./src/lib/discord/sync";
import { recheckMembers } from "./src/lib/patreon";
import { fastSession, SESSION_PATH } from "./src/lib/session-fast";
import { purgeDeleted } from "./src/lib/account-delete";

// Durable Object ki class Worker ke entry se export honi chahiye (wrangler.jsonc "durable_objects")
export { DiscordGateway } from "./src/lib/discord/gateway";

/** wrangler.jsonc ke crons: roz raat wala aur har 10 min wala */
const NIGHTLY = "0 22 * * *";

const app = next as Required<Pick<ExportedHandler<CloudflareEnv>, "fetch">>;

/** Woh pages jo aaj 404 hain aur kal ban sakte hain (title ka pehla pack aate hi) */
const CAN_APPEAR = /^\/(source|pack|people|creators|sfx)\/[^/]+$/;

/**
 * Admin ke badlav ke baad purana page ek baar milta hai aur naya peeche banta hai. Page theek hai toh chalta hai, par purana 404 matlab
 * abhi-abhi chhapa title / pack "nahi mila" (30 Dec, /people/marvel-studios). Isliye purane 404 pe naye page ka thoda intezaar (max ~3 s).
 * Page sach mein nahi hai toh naya 404 cache mein aa jaata hai aur intezaar wahin khatam.
 */
async function site(req: Parameters<typeof app.fetch>[0], env: CloudflareEnv, ctx: ExecutionContext, pathname: string) {
  let res = await app.fetch(req, env, ctx);
  if (req.method !== "GET" || !CAN_APPEAR.test(pathname)) return res;
  for (let i = 0; i < 6 && res.status === 404 && res.headers.get("x-opennext-cache") === "STALE"; i++) {
    await res.body?.cancel();
    await new Promise((done) => setTimeout(done, 500));
    res = await app.fetch(req, env, ctx);
  }
  return res;
}

export default {
  async fetch(req, env, ctx) {
    const { pathname } = new URL(req.url);
    if (pathname === PART_PATH) return handlePart(req, env, req.body);
    if (pathname === FILE_PATH && req.method === "GET") return handleFile(req, env);
    if (pathname === AUDIO_PATH && req.method === "GET") return handleKitAudio(req, env);
    if (pathname === PICTURE_PATH && req.method === "GET") return handleKitPicture(req, env);
    if (pathname === PROMO_VIDEO_PATH && req.method === "GET") return handlePromoVideo(req, env);
    if (pathname === DL_PATH && req.method === "GET") return handleDownload(req, env, env.WORKER_SELF_REFERENCE ?? null);
    if (pathname === ZIP_PART_PATH && req.method === "GET") return handleZipPart(req, env);
    if (pathname === INTERACTIONS_PATH) return handleInteraction(req, env, verifyInteraction, ctx);
    if (pathname === SESSION_PATH && req.method === "GET") {
      const quick = await fastSession(req, env);
      if (quick) return quick;
    }
    return site(req, env, ctx, pathname);
  },
  async scheduled(event, env) {
    // Har 10 min (D2): Discord roles ki queue + #new-sources, kuch na ho toh ek D1 read.
    // Raat wala alag event hai (22:00 pe dono chalte hain): backup ki calls ke saath 50 ki had na tute
    if (event.cron !== NIGHTLY) {
      // Spam guard ka live connection zinda rakho (band ho toh yeh kuch nahi karta). Staging pe binding hai hi nahi
      await env.DISCORD_GATEWAY?.getByName("main").ensure().catch((e: unknown) => console.error("[gateway] ensure", e instanceof Error ? e.message : e));
      // Patreon (Phase 8): Premium walon ki roz ki check. Jitni calls yahan lagein utne kam Discord members (2 calls har ek)
      const calls = await recheckMembers(env, 5).catch((e: unknown) => {
        console.error("[patreon] recheck", e instanceof Error ? e.message : e);
        return 6;
      });
      try {
        const d = await runDiscordJobs(env, { members: 8 - Math.ceil(calls / 2), reconcile: true });
        if (d.synced || d.posted) console.log(`[discord] synced ${d.synced} members, posted ${d.posted} titles`);
      } catch (e) {
        console.error("[discord] jobs failed", e instanceof Error ? e.message : e);
      }
      return;
    }
    // Pehle DB backup: neeche wala cleanup fail ho tab bhi backup ban jaaye
    try {
      const b = await nightlyBackup(env);
      console.log(b.file ? `[backup] saved ${b.file.key} (${b.file.size} bytes), removed ${b.dropped} old` : `[backup] skipped: ${b.skipped}`);
    } catch (e) {
      console.error("[backup] failed", e instanceof Error ? e.message : e);
    }
    const gone = await purgeDeleted(env.DB).catch((e: unknown) => (console.error("[account] purge failed", e instanceof Error ? e.message : e), 0));
    if (gone) console.log(`[account] deleted ${gone} accounts`);
    const n = await cleanupUploads(env);
    if (n) console.log(`[upload] cleaned up ${n}`);
    // Purane deploys ka page cache (R2 free 10 GB ke andar rehne ke liye)
    const cache = await cleanupBuildCache(env);
    if (cache.deleted) console.log(`[cache] deleted ${cache.deleted} old files, kept builds ${cache.kept.join(", ")}`);
  },
} satisfies ExportedHandler<CloudflareEnv>;
