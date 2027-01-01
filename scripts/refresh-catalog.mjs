// Deploy ka aakhri step.
//
// Live (--since <build kab shuru hua>): pages build mein hi live data se ban chuke hain (scripts/deploy.mjs).
//   1. Build ke dauraan admin ne kuch badla ho toh woh pages mein nahi hai: "build" tag ko "purana" likhte hain. Purana page
//      milta rehta hai, naya peeche banta hai.
//   2. Saare public pages ek baar khol ke dekhte hain ki sab chal rahe hain.
// Staging (--env staging): build LOCAL D1 padhta hai, isliye wahan "build" tag se saare pages khatam karte hain.
// Tags: src/lib/site-cache.ts. Key = "<build id>/build" (OpenNext har deploy ke tags build id se alag rakhta hai).
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
const buildId = readFileSync(".next/BUILD_ID", "utf8").trim();
if (!/^[\w-]+$/.test(buildId)) throw new Error(`Unexpected build id: ${buildId}`);
const now = Date.now();
const insert = `INSERT INTO revalidations (tag, revalidatedAt, stale, expire)`;
const d1 = (sql, env = "") => execSync(`npx wrangler d1 execute DB --remote${env} --json --command "${sql}"`, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

const env = arg("--env");
if (env) {
  if (!/^\w+$/.test(env)) throw new Error(`Unexpected env: ${env}`);
  d1(`${insert} VALUES ('${buildId}/build', ${now}, ${now}, NULL)`, ` --env ${env}`);
  console.log(`[refresh-catalog] pages will rebuild from ${env} data (build ${buildId})`);
  process.exit(0);
}

const since = Number(arg("--since"));
if (!Number.isInteger(since) || since <= 0) throw new Error("Run it through npm run deploy (needs --since <time>).");
// expire = ek saal baad: "purana" hai, "khatam" nahi (khatam hota toh har page live Worker pe banna padta)
const out = d1(
  `${insert} SELECT '${buildId}/build', ${now}, ${now}, ${now + 31_536_000_000} WHERE EXISTS (SELECT 1 FROM revalidations WHERE tag LIKE '%/catalog' AND revalidatedAt >= ${since}) RETURNING tag`,
);
console.log(`[refresh-catalog] build ${buildId}: ${out.includes(`${buildId}/build`) ? "the admin panel changed something during the build, pages refresh in the background" : "pages are up to date"}`);

const SITE = "https://l4packs.com";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const open = (path) =>
  fetch(SITE + path, { headers: { "user-agent": "deploy-check" }, signal: AbortSignal.timeout(20_000) }).then(
    async (r) => ({ status: r.status, body: await r.text() }),
    () => ({ status: 0, body: "" }),
  );

await wait(5000); // naya version har jagah pahunch jaaye
const map = await open("/sitemap.xml");
const listed = [...map.body.matchAll(/<loc>https:\/\/l4packs\.com([^<]*)<\/loc>/g)].map((m) => m[1] || "/");
const paths = [...new Set(["/", "/api/search-index", "/search", "/request", ...listed])];
const failed = [];
// Site ab live hai, yahan se sirf jaanch hai. 4 pages ek saath (pages cache se aate hain), aur ginti dikhti rahe: 580 pages
// ek ek karke 10+ minute lete the aur lagta tha ki deploy atak gaya (1 Jan)
console.log(`[refresh-catalog] the site is live. Checking ${paths.length} pages, this takes a few minutes`);
let next = 0;
let done = 0;
async function worker() {
  while (next < paths.length) {
    const path = paths[next++];
    let status = 0;
    for (let i = 0; i < 2 && status !== 200; i++) {
      await wait(i ? 4000 : 200);
      status = (await open(path)).status;
    }
    if (status !== 200) failed.push(`${path} (${status || "no answer"})`);
    if (++done % 100 === 0) console.log(`[refresh-catalog] ${done} of ${paths.length}`);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(`[refresh-catalog] opened ${paths.length - failed.length} of ${paths.length} pages${failed.length ? `, not ready: ${failed.join(", ")}` : ""}`);
