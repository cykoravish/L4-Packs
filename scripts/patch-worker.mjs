// Build ke baad, deploy se pehle chalta hai (npm run deploy / deploy:staging / preview).
//
// Next ek hi page ki do requests ko jod deta hai: doosri request pehli ke adhoore render (promise) ka wait karti hai.
// Cloudflare Workers pe yeh khatarnaak hai: pehli request CPU had pe kat jaaye toh uska promise kabhi poora nahi hota,
// aur us page ki har agli request 500 deti hai, jab tak server ki woh copy band na ho ("This promise was created by a
// request that has since ended", 26 Dec). Yahan woh wait hata dete hain: har request apna render khud karti hai.
// Code: next/dist/lib/batcher.js → batch(). Next update ke baad pattern badla toh yeh script deploy rok deti hai.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const id = "[\\w$]+";
const WAIT = new RegExp(`let (${id})=this\\.pending\\.get\\(${id}\\);if\\(\\1\\)return \\1;(?=let ?\\{promise)`, "g");

/** Bundle ka text → badla hua text + kitni jagah badla */
export function patchBatcher(code) {
  let count = 0;
  const out = code.replace(WAIT, () => (count++, ""));
  const batchers = out.match(/async batch\(/g)?.length ?? 0;
  if (/this\.pending\.get\(/.test(out)) throw new Error("[patch-worker] Next's batcher code looks different now. Check scripts/patch-worker.mjs before you deploy.");
  return { out, count, batchers };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = ".open-next/server-functions/default/handler.mjs";
  const { out, count, batchers } = patchBatcher(readFileSync(file, "utf8"));
  // batchers bhi 0 ho toh Next ne class ka naam / tareeka badal diya hai. count 0 + batchers > 0 = pehle hi patch ho chuka.
  if (!batchers) throw new Error("[patch-worker] Next's batcher was not found in the Worker. Check scripts/patch-worker.mjs before you deploy.");
  if (count) writeFileSync(file, out);
  console.log(`[patch-worker] shared renders removed in ${count} of ${batchers} places`);
}
