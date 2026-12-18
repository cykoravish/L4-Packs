// Deploy ke baad chalta hai (npm run deploy ka aakhri step). Kyun: `next build` LOCAL D1 padhta hai, toh build pe bane
// pages (homepage, /anime, /packs …) mein local ka data hota hai. Yeh live D1 ke tag cache mein "catalog" tag ko
// "abhi badla" likh deta hai: har woh page jo catalog padhta hai, apni pehli visit pe live D1 se dobara banta hai.
// (Wahi kaam jo admin mein kuch save karne pe updateTag("catalog") karta hai.)
//
// Tag ki key = "<build id>/catalog" (OpenNext har deploy ke tags build id se alag rakhta hai, .next/BUILD_ID).
// Staging: node scripts/refresh-catalog.mjs --env staging
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const buildId = readFileSync(".next/BUILD_ID", "utf8").trim();
if (!/^[\w-]+$/.test(buildId)) throw new Error(`Unexpected build id: ${buildId}`);
const now = Date.now();
const env = process.argv.includes("--env") ? ` --env ${process.argv[process.argv.indexOf("--env") + 1]}` : "";
const sql = `INSERT INTO revalidations (tag, revalidatedAt, stale, expire) VALUES ('${buildId}/catalog', ${now}, ${now}, NULL)`;

execSync(`npx wrangler d1 execute DB --remote${env} --command "${sql}"`, { stdio: "inherit" });
console.log(`[refresh-catalog] pages will rebuild from live data (build ${buildId})`);
