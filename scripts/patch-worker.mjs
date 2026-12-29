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

/**
 * Turbopack ek hi code ka tukda kai routes ke liye alag naam se dobara likh deta hai (login + Discord wala 450 KB ka tukda 5 baar
 * tha). Worker ki size limit (free: 3 MB gzip) isi se bharti hai. Bilkul same tukde: pehla rehta hai, baaki usi ko de dete hain.
 * Next ka runtime tukde ko sirf padhta hai aur jo module aa chuka ho use dobara nahi leta, isliye farak nahi padta.
 */
export function shareChunks(code) {
  const start = /var (require_[\w$]+)=__commonJS\(\{"([^"]+\/\.next\/server\/chunks\/(?:ssr\/)?)[^"\/]+"\(exports,module\)\{/g;
  const chunks = [...code.matchAll(start)].map((m) => ({ at: m.index, body: m.index + m[0].length, name: m[1], dir: m[2] }));
  const seen = new Map();
  let out = "";
  let from = 0;
  let count = 0;
  for (const [i, c] of chunks.entries()) {
    const next = code.indexOf("}});var ", c.body);
    // Tukda agle tukde se pehle khatam hona chahiye; samajh na aaye toh use chhedo mat
    if (next < 0 || (chunks[i + 1] && next + 4 !== chunks[i + 1].at)) continue;
    const body = code.slice(c.body, next);
    if (body.length < 500 || !body.startsWith('"use strict";module.exports=[')) continue;
    const key = c.dir + body;
    const first = seen.get(key);
    if (!first) {
      seen.set(key, c.name);
      continue;
    }
    out += code.slice(from, c.body) + `module.exports=${first}();`;
    from = next;
    count++;
  }
  return { out: out + code.slice(from), count, chunks: chunks.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = ".open-next/server-functions/default/handler.mjs";
  const code = readFileSync(file, "utf8");
  const { out: batched, count, batchers } = patchBatcher(code);
  // batchers bhi 0 ho toh Next ne class ka naam / tareeka badal diya hai. count 0 + batchers > 0 = pehle hi patch ho chuka.
  if (!batchers) throw new Error("[patch-worker] Next's batcher was not found in the Worker. Check scripts/patch-worker.mjs before you deploy.");
  console.log(`[patch-worker] shared renders removed in ${count} of ${batchers} places`);
  const shared = shareChunks(batched);
  // Deploy rokne ki wajah nahi: bas Worker bada rahega. Par pata chalna chahiye
  if (!shared.chunks) console.warn("[patch-worker] no code chunks found, duplicates were not removed. Check shareChunks().");
  if (shared.out !== code) writeFileSync(file, shared.out);
  console.log(`[patch-worker] ${shared.count} duplicate code chunks removed, ${Math.round((batched.length - shared.out.length) / 1024)} KB smaller`);
}
