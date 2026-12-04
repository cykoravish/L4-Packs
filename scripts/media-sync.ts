/**
 * Mock data ki saari images (TMDB / AniList / Steam) → apne R2 `l4packs-media` bucket mein.
 *   npm run media:sync            # sirf banao (.wrangler/media/), upload nahi
 *   npm run media:sync -- --upload # banao + R2 pe upload (wrangler, remote)
 *
 * Har image ke liye (key src/lib/media.ts ke mediaKey() se):
 *   <key>/320.webp, 640.webp, 1280.webp  — page pe (choti original ho toh bada nahi karte)
 *   <key>/og.jpg                          — 1200×630 link preview, kone mein L4 mark
 * Pehle se bani file dobara nahi banti; `.wrangler/media/uploaded.json` yaad rakhta hai kya upload ho chuka.
 * Phase D mein admin upload bhi yahi sizes banayega (sharp), toh loader wahi rahega.
 */
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import sharp, { type Sharp } from "sharp";
import * as data from "../src/lib/mock-data";
import * as resources from "../src/lib/mock-resources";
import { MEDIA_WIDTHS, mediaKey } from "../src/lib/media";
import { L4_MARK_PATH } from "../src/components/ui/l4-mark";

const run = promisify(execFile);
const OUT = ".wrangler/media";
const BUCKET = "l4packs-media";
const upload = process.argv.includes("--upload");

// --- 1. saare image URLs (mock objects ko deep walk karke) ---
function collect(): string[] {
  const urls = new Set<string>();
  const seen = new Set<unknown>();
  const walk = (v: unknown) => {
    if (v == null || typeof v === "function") return;
    if (typeof v === "string") {
      if (/^https:\/\/\S+\.(jpe?g|png|webp)$/i.test(v)) urls.add(v);
      return;
    }
    if (typeof v !== "object" || seen.has(v)) return;
    seen.add(v);
    const values = v instanceof Map ? [...v.values()] : Object.values(v as object);
    values.forEach(walk);
  };
  walk(data);
  walk(resources);
  // packs har source ke liye function se bante hain, unke portraits bhi chahiye
  for (const s of data.sources) walk(data.packsForSource(s.slug));
  return [...urls];
}

// --- 2. link preview: wide image → 1200×630 crop; portrait → blurred bg + beech mein poster ---
const markSvg = (h: number) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 295" height="${h}" width="${Math.round((h * 380) / 295)}">` +
      `<defs><linearGradient id="g" x1="0.7" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#d6fc05"/>` +
      `<stop offset="0.6" stop-color="#66f308"/><stop offset="1" stop-color="#05d42b"/></linearGradient></defs>` +
      `<path fill="url(#g)" fill-rule="evenodd" d="${L4_MARK_PATH}"/></svg>`,
  );

async function makeOg(input: Buffer, wide: boolean) {
  const W = 1200, H = 630;
  // kone ka badge: dark pill + mark
  const badge = await sharp({
    create: { width: 92, height: 60, channels: 4, background: { r: 9, g: 9, b: 10, alpha: 0.72 } },
  })
    .composite([{ input: markSvg(34), gravity: "center" }])
    .png()
    .toBuffer();
  const badgeRounded = await sharp(badge)
    .composite([{ input: Buffer.from(`<svg width="92" height="60"><rect width="92" height="60" rx="16"/></svg>`), blend: "dest-in" }])
    .png()
    .toBuffer();

  let base: Sharp;
  if (wide) {
    base = sharp(input).resize(W, H, { fit: "cover", position: "attention" });
  } else {
    const bg = await sharp(input).resize(W, H, { fit: "cover" }).blur(40).modulate({ brightness: 0.45, saturation: 1.3 }).toBuffer();
    const fg = await sharp(input).resize({ height: 570, width: 380, fit: "cover", position: "top" }).png().toBuffer();
    const fgRounded = await sharp(fg)
      .composite([{ input: Buffer.from(`<svg width="380" height="570"><rect width="380" height="570" rx="22"/></svg>`), blend: "dest-in" }])
      .png()
      .toBuffer();
    base = sharp(bg).composite([{ input: fgRounded, gravity: "center" }]);
  }
  const flat = await base.png().toBuffer();
  return sharp(flat)
    .composite([{ input: badgeRounded, left: W - 92 - 28, top: H - 60 - 28 }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}

async function build(url: string, key: string) {
  const dir = path.join(OUT, key);
  const og = path.join(dir, "og.jpg");
  if (fs.existsSync(og)) return;
  // TMDB: URL mein jo bhi size ho (w500 / w780), source hamesha w1280 se — warna 1280.webp dhundhla banta
  const res = await fetch(url.replace(/^(https:\/\/image\.tmdb\.org\/t\/p\/)[^/]+\//, "$1w1280/"));
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const input = Buffer.from(await res.arrayBuffer());
  const meta = await sharp(input).metadata();
  fs.mkdirSync(dir, { recursive: true });
  for (const w of MEDIA_WIDTHS) {
    await sharp(input).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(dir, `${w}.webp`));
  }
  const wide = (meta.width ?? 1) / (meta.height ?? 1) > 1.3;
  fs.writeFileSync(og, await makeOg(input, wide));
}

// chhota sa pool: ek saath `n` kaam
async function pool<T>(items: T[], n: number, fn: (item: T, i: number) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        await fn(items[i], i);
      }
    }),
  );
}

async function main() {
  const urls = collect();
  // ek hi image ke alag size wale URLs (TMDB w500 / w780) ka key same hota hai: ek baar hi banao
  const byKey = new Map<string, string>();
  for (const u of urls) {
    const key = mediaKey(u);
    if (key && !byKey.has(key)) byKey.set(key, u);
  }
  const jobs = [...byKey].map(([key, url]) => ({ key, url }));
  console.log(`${urls.length} images, ${jobs.length} with a media key`);
  const failed: string[] = [];
  await pool(jobs, 6, async (j, i) => {
    try {
      await build(j.url, j.key);
    } catch (e) {
      failed.push(`${j.url}: ${(e as Error).message}`);
    }
    if ((i + 1) % 25 === 0) console.log(`built ${i + 1}/${jobs.length}`);
  });
  if (failed.length) console.log("FAILED:\n" + failed.join("\n"));

  if (!upload) return console.log(`Done. Files in ${OUT}. Run with --upload to push to R2.`);

  const doneFile = path.join(OUT, "uploaded.json");
  const done = new Set<string>(fs.existsSync(doneFile) ? JSON.parse(fs.readFileSync(doneFile, "utf8")) : []);
  const files = jobs.flatMap((j) =>
    [...MEDIA_WIDTHS.map((w) => `${w}.webp`), "og.jpg"].map((f) => `${j.key}/${f}`),
  ).filter((k) => !done.has(k) && fs.existsSync(path.join(OUT, k)));
  console.log(`uploading ${files.length} files to ${BUCKET}`);
  const wrangler = path.join("node_modules", "wrangler", "bin", "wrangler.js");
  // 4 se zyada wrangler ek saath Windows pe kabhi-kabhi start hi nahi hote (0xC0000142), isliye 4 + retry
  const failedUploads: string[] = [];
  await pool(files, 4, async (k, i) => {
    for (let attempt = 1; ; attempt++) {
      try {
        await run(process.execPath, [
          wrangler, "r2", "object", "put", `${BUCKET}/${k}`, "--remote",
          "--file", path.join(OUT, k),
          "--content-type", k.endsWith(".jpg") ? "image/jpeg" : "image/webp",
          // naam kabhi nahi badalta (nayi image = naya key), toh browser / CDN saal bhar rakh sakte hain
          "--cache-control", "public, max-age=31536000, immutable",
        ]);
        break;
      } catch (e) {
        if (attempt === 3) {
          failedUploads.push(`${k}: ${(e as Error).message.split("\n")[0]}`);
          return;
        }
      }
    }
    done.add(k);
    if ((i + 1) % 50 === 0) {
      fs.writeFileSync(doneFile, JSON.stringify([...done]));
      console.log(`uploaded ${i + 1}/${files.length}`);
    }
  });
  fs.writeFileSync(doneFile, JSON.stringify([...done]));
  if (failedUploads.length) {
    console.log(`UPLOAD FAILED (${failedUploads.length}), run again to retry:\n` + failedUploads.join("\n"));
    process.exitCode = 1;
  } else console.log("Upload done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
