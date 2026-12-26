// Live deploy: npm run deploy
// Sirf build + jaanch + size, bina deploy ke: node scripts/deploy.mjs --check
//
// Workers Free ek request ko 10 ms CPU deta hai, ek page banane mein 200-900 ms lagte hain. Isliye saare public pages yahin,
// laptop pe, live data se ban ke jaate hain, aur live Worker unhe sirf cache se deta hai. Pehle build local D1 padhta tha,
// deploy ke baad har page live Worker pe dobara banna padta tha, aur kai pages 503 dete the (26 Dec).
import { execSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";

const started = Date.now();
const run = (cmd, env = {}) => execSync(cmd, { stdio: "inherit", env: { ...process.env, ...env } });

// Abhi live pe jo packs hain: build ke baad inke page bane hone chahiye
const out = execSync(
  `npx wrangler d1 execute DB --remote --json --command "SELECT p.id FROM packs p JOIN sources s ON s.id = p.source_id WHERE p.status = 'published' AND p.deleted_at IS NULL AND s.published = 1 ORDER BY coalesce(p.published_at, p.created_at) DESC, p.id DESC LIMIT 100"`,
  { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
);
const livePacks = JSON.parse(out)[0].results.map((r) => r.id);

// Purane build ke query results: rahe toh naya build unhi ko use kar leta hai (local ya purana data). Build khud dobara banata hai.
rmSync(".next/cache/fetch-cache", { recursive: true, force: true });

run("npx opennextjs-cloudflare build", { L4_LIVE_BUILD: "wrangler" });
run("node scripts/patch-worker.mjs");

// Build ne live data hi padha? Local data site pe na chala jaaye.
const missing = livePacks.filter((id) => !existsSync(`.next/server/app/pack/${id}.html`));
if (missing.length) throw new Error(`[deploy] Stopped, nothing was deployed: no page was built for pack ${missing.join(", ")}. The build did not read the live database, or the pack was removed just now (then run it again).`);
console.log(`[deploy] pages built from live data (${livePacks.length} packs checked)`);
if (process.argv.includes("--check")) {
  run("npx wrangler deploy --dry-run --outdir .wrangler/dry-run");
  process.exit(0);
}

run("npx opennextjs-cloudflare deploy");
run(`node scripts/refresh-catalog.mjs --since ${started}`);
