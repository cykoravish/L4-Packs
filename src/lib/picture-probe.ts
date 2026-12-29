import { probeVideo, THUMB_W } from "./video-probe";

/** Picture ki asli size aur list ke liye chhota preview (50 badi photos seedhi dikhane se page atak jaata) */
export type PictureProbe = { width: number; height: number; preview: string; /** Kahin aar-paar dikhta hai (PNG, WebP) */ alpha: boolean; seconds: number | null; /** Overlay video ka ek frame */ frame: Blob | null } | null;

async function read(file: File): Promise<PictureProbe> {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return null;
  const { width, height } = img;
  const c = document.createElement("canvas");
  c.width = Math.min(240, width);
  c.height = Math.max(1, Math.round((height * c.width) / width));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const px = ctx.getImageData(0, 0, c.width, c.height).data;
  let alpha = false;
  for (let i = 3; i < px.length && !alpha; i += 4) alpha = px[i] < 250;
  return { width, height, preview: c.toDataURL(alpha ? "image/webp" : "image/jpeg", 0.75), alpha, seconds: null, frame: null };
}

/** Overlay = picture ya video. Video ka ek frame preview banta hai; browser na khol paaye (ProRes MOV) toh null */
export async function probeOverlay(file: File): Promise<PictureProbe> {
  if (!/\.(mp4|mov|webm)$/i.test(file.name)) return probePicture(file);
  const v = await probeVideo(file, THUMB_W);
  return v.width && v.frame ? { width: v.width, height: v.height, preview: URL.createObjectURL(v.frame), alpha: false, seconds: v.seconds, frame: v.frame } : null;
}

let line: Promise<unknown> = Promise.resolve();
const cache = new WeakMap<File, Promise<PictureProbe>>();
export function probePicture(file: File): Promise<PictureProbe> {
  const old = cache.get(file);
  if (old) return old;
  const job = line.then(() => read(file));
  line = job;
  cache.set(file, job);
  return job;
}
