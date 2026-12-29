import { L4_LIME, L4_MARK_H, L4_MARK_PATH, L4_MARK_W } from "@/components/ui/l4-mark";
import { MEDIA_WIDTHS } from "./media";

/**
 * Image ki saari sizes browser mein hi banti hain (canvas), phir /api/admin/media pe jaati hain. Server pe resize
 * nahi: Cloudflare Images ka paisa lagta hai aur Worker ka CPU kam hai. Sizes wahi jo scripts/media-sync.ts banata hai.
 */

/** Form mein chuni image. "saved" = DB mein jaisi hai; baaki do save dabane pe hi upload hoti hain. */
export type PickedImage = { kind: "saved"; src: string } | { kind: "file"; file: File; preview: string } | { kind: "remote"; url: string } | null;

/** Iska message seedha user ko dikhta hai */
export class ImageError extends Error {}

export const savedImage = (src: string | null): PickedImage => (src ? { kind: "saved", src } : null);

/** Video se nikala frame → form ki image */
export const frameImage = (blob: Blob): PickedImage => {
  const file = new File([blob], "frame", { type: blob.type });
  return { kind: "file", file, preview: URL.createObjectURL(file) };
};

const MAX_FILE = 25 * 1024 * 1024;
export function checkFile(file: File): string | null {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return "Use a JPG, PNG or WebP image.";
  return file.size > MAX_FILE ? "That image is over 25 MB." : null;
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  return { c, ctx };
}

const toBlob = (c: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new ImageError("Your browser couldn't prepare that image."))), type, quality));

/** Safari WebP nahi bana sakta (chup-chaap PNG deta hai, jo bahut bada hota hai): tab JPEG */
async function webp(c: HTMLCanvasElement) {
  const b = await toBlob(c, "image/webp", 0.8);
  return b.type === "image/webp" ? b : toBlob(c, "image/jpeg", 0.82);
}

/** w × h box mein poora bhar ke (CSS object-fit: cover jaisa) */
function cover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, iw: number, ih: number, x: number, y: number, w: number, h: number, top = 0.5) {
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) * top, sw, sh, x, y, w, h);
}

/** Link preview 1200×630: wide image poori, portrait dhundhle background pe beech mein. Kone mein L4 mark. */
async function makeOg(img: ImageBitmap) {
  const W = 1200, H = 630;
  const { c, ctx } = canvas(W, H);
  if (img.width / img.height > 1.3) cover(ctx, img, img.width, img.height, 0, 0, W, H);
  else {
    // Bahut chhota banake wapas bada = blur (ctx.filter Safari mein nahi hota)
    const small = canvas(24, 13);
    cover(small.ctx, img, img.width, img.height, 0, 0, 24, 13);
    ctx.drawImage(small.c, 0, 0, W, H);
    ctx.fillStyle = "rgb(9 9 10 / 0.5)";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect((W - 380) / 2, 30, 380, 570, 22);
    ctx.clip();
    cover(ctx, img, img.width, img.height, (W - 380) / 2, 30, 380, 570, 0);
    ctx.restore();
  }
  ctx.fillStyle = "rgb(9 9 10 / 0.72)";
  ctx.beginPath();
  ctx.roundRect(W - 120, H - 88, 92, 60, 16);
  ctx.fill();
  const k = 34 / L4_MARK_H; // mark 34 px uncha, badge ke beech
  ctx.translate(W - 74 - (L4_MARK_W * k) / 2, H - 58 - 17);
  ctx.scale(k, k);
  ctx.fillStyle = L4_LIME;
  ctx.fill(new Path2D(L4_MARK_PATH));
  return toBlob(c, "image/jpeg", 0.84);
}

async function upload(file: Blob): Promise<string> {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) throw new ImageError("That image couldn't be opened. Try another one.");
  const form = new FormData();
  for (const width of MEDIA_WIDTHS) {
    const w = Math.min(width, img.width); // chhoti original ko bada nahi karte
    const { c, ctx } = canvas(w, Math.max(1, Math.round((img.height * w) / img.width)));
    ctx.drawImage(img, 0, 0, c.width, c.height);
    form.set(`${width}.webp`, await webp(c), `${width}.webp`);
  }
  form.set("og.jpg", await makeOg(img), "og.jpg");
  img.close();

  const res = await fetch("/api/admin/media", { method: "POST", body: form }).catch(() => null);
  const body = (await res?.json().catch(() => null)) as { src?: string; message?: string } | null;
  if (!body?.src) throw new ImageError(body?.message ?? "The image didn't upload. Check your connection and try again.");
  return body.src;
}

// Save fail hoke dobara dabaya: wahi file / link phir upload na ho
const sent = new WeakMap<File, string>();
const sentRemote = new Map<string, string>();

/**
 * Bahar ki image ka blob. Pehle browser seedha laata hai: AniList, TMDB, Steam aur YouTube sab CORS dete hain, aur
 * CORS se aayi image canvas pe padh sakte hain. Server proxy sirf backup: live pe AniList Worker ki request ko
 * image nahi deta (18 Dec, 404), isliye wahi pehla rasta nahi ho sakta.
 */
async function remoteBlob(url: string): Promise<Blob> {
  // no-store zaroori: form ne yahi image pehle <img> se dikhayi thi, Chrome ne woh copy bina CORS headers ke cache ki,
  // aur cache wali copy se CORS fetch "Failed to fetch" deta hai (19 Dec, AniList pe test kiya)
  const direct = await fetch(url, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" }).catch(() => null);
  if (direct?.ok && direct.headers.get("content-type")?.startsWith("image/")) return direct.blob();
  const res = await fetch(`/api/admin/image?url=${encodeURIComponent(url)}`).catch(() => null);
  if (!res?.ok) throw new ImageError("The image couldn't be copied from the other site. Upload one yourself.");
  return res.blob();
}

/** Chuni hui image → DB mein likhne wali value. Nayi ho toh yahin upload hoti hai. */
export async function storeImage(image: PickedImage): Promise<string | null> {
  if (!image) return null;
  if (image.kind === "saved") return image.src;
  if (image.kind === "file") {
    const src = sent.get(image.file) ?? (await upload(image.file));
    sent.set(image.file, src);
    return src;
  }
  const src = sentRemote.get(image.url) ?? (await upload(await remoteBlob(image.url)));
  sentRemote.set(image.url, src);
  return src;
}
