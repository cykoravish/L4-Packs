// Deploy ke baad chalta hai (npm run deploy ka aakhri step).
//
// 1. `next build` LOCAL D1 padhta hai, toh build pe bane pages (homepage, /anime, /packs …) mein local ka data hota hai.
//    Live D1 ke tag cache mein "build" tag ko "abhi badla" likhte hain: woh saare pages khatam, live D1 se dobara bante hain.
//    Tags: src/lib/site-cache.ts. Key = "<build id>/build" (OpenNext har deploy ke tags build id se alag rakhta hai).
// 2. Phir saare public pages ek-ek karke khud khol dete hain. Pehle yeh kaam visitors karte the: deploy ke turant baad
//    kai pages ek saath bante aur Workers Free ki CPU had pe Error 1102 aata tha (26 Dec). Yahan fail ho toh dobara try.
//
// Staging: node scripts/refresh-catalog.mjs --env staging (sirf step 1)
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const buildId = readFileSync(".next/BUILD_ID", "utf8").trim();
if (!/^[\w-]+$/.test(buildId)) throw new Error(`Unexpected build id: ${buildId}`);
const now = Date.now();
const env = process.argv.includes("--env") ? ` --env ${process.argv[process.argv.indexOf("--env") + 1]}` : "";
const sql = `INSERT INTO revalidations (tag, revalidatedAt, stale, expire) VALUES ('${buildId}/build', ${now}, ${now}, NULL)`;

execSync(`npx wrangler d1 execute DB --remote${env} --command "${sql}"`, { stdio: "inherit" });
console.log(`[refresh-catalog] pages will rebuild from live data (build ${buildId})`);

const SITE = "https://l4packs.com";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const open = (path) =>
  fetch(SITE + path, { headers: { "user-agent": "deploy-warmup" }, signal: AbortSignal.timeout(20_000) }).then(
    async (r) => ({ status: r.status, body: await r.text() }),
    () => ({ status: 0, body: "" }),
  );

if (!env) {
  await wait(5000); // naya version har jagah pahunch jaaye
  const map = await open("/sitemap.xml");
  const listed = [...map.body.matchAll(/<loc>https:\/\/l4packs\.com([^<]*)<\/loc>/g)].map((m) => m[1] || "/");
  const paths = [...new Set(["/", "/api/search-index", "/search", "/request", ...listed])];
  const failed = [];
  for (const path of paths) {
    let status = 0;
    for (let i = 0; i < 3 && status !== 200; i++) {
      await wait(i ? 6000 : 2000); // dheere: har page 100-300 ms CPU leta hai
      status = (await open(path)).status;
    }
    if (status !== 200) failed.push(`${path} (${status || "no answer"})`);
  }
  console.log(`[refresh-catalog] opened ${paths.length - failed.length} of ${paths.length} pages${failed.length ? `, not ready: ${failed.join(", ")}` : ""}`);
}
