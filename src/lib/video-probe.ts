/**
 * Video file browser mein hi padhna (upload ka wait nahi): length, resolution aur ek frame thumbnail ke liye.
 * Server yeh nahi kar sakta, Worker mein ffmpeg nahi chalta. Browser kuch MKV / HEVC files nahi khol paata: tab sab
 * null aata hai aur form length khud poochhta hai.
 */
/** Pack thumbnail ki chaudai */
export const THUMB_W = 1280;

export type Probe = { seconds: number | null; height: number; width: number; frame: Blob | null };

const nothing: Probe = { seconds: null, width: 0, height: 0, frame: null };

/** `name` event, ya error / time khatam pe false */
const event = (v: HTMLVideoElement, name: string, ms: number) =>
  new Promise<boolean>((done) => {
    const end = (ok: boolean) => {
      clearTimeout(timer);
      v.removeEventListener(name, yes);
      v.removeEventListener("error", no);
      done(ok);
    };
    const yes = () => end(true), no = () => end(false);
    const timer = setTimeout(no, ms);
    v.addEventListener(name, yes);
    v.addEventListener("error", no);
  });

async function open<T>(file: File, job: (v: HTMLVideoElement) => Promise<T>): Promise<T | null> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  const ready = event(v, "loadeddata", 20_000);
  v.src = url;
  try {
    return (await ready) ? await job(v) : null;
  } catch {
    return null;
  } finally {
    v.removeAttribute("src");
    v.load(); // decoder chhodo, warna 100 clips ke baad browser naya video nahi kholta
    URL.revokeObjectURL(url);
  }
}

// Kabhi-kabhi browser seek mein hamesha ke liye atak jaata hai (video khulti hai, "seeked" kabhi nahi aata). Ek baar
// atka toh agli videos pe kam rukna, warna 100 clips mein kai minute lagte
let stuck = false;

/** `at` (0–1) wala frame. `dark`: screen lagbhag kaali hai (fade / title card) */
async function frameAt(v: HTMLVideoElement, at: number, width: number): Promise<{ blob: Blob | null; dark: boolean } | null> {
  const seeked = event(v, "seeked", stuck ? 1_000 : 5_000);
  v.currentTime = (Number.isFinite(v.duration) ? v.duration : 0) * at;
  stuck = !(await seeked);
  if (stuck || !v.videoWidth) return null;
  return grab(v, width);
}

/** Jo frame abhi saamne hai uski chhoti image */
async function grab(v: HTMLVideoElement, width: number): Promise<{ blob: Blob | null; dark: boolean }> {
  const c = document.createElement("canvas");
  c.width = Math.min(width, v.videoWidth);
  c.height = Math.max(1, Math.round((v.videoHeight * c.width) / v.videoWidth));
  c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);

  const tiny = document.createElement("canvas");
  tiny.width = 16;
  tiny.height = 9;
  const ctx = tiny.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(c, 0, 0, 16, 9);
  const px = ctx.getImageData(0, 0, 16, 9).data;
  let light = 0;
  for (let i = 0; i < px.length; i += 4) light += px[i] + px[i + 1] + px[i + 2];

  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, "image/webp", 0.8));
  // Safari WebP nahi bana sakta (PNG deta hai): tab JPEG
  const small = blob?.type === "image/webp" ? blob : await new Promise<Blob | null>((done) => c.toBlob(done, "image/jpeg", 0.8));
  return { blob: small, dark: light / (16 * 9 * 3) < 18 };
}

async function read(file: File, width: number): Promise<Probe> {
  const probe = await open(file, async (v) => {
    // Pehla frame turant rakh lo: seek atak jaaye toh yahi thumbnail banta hai
    let frame: Blob | null = v.videoWidth ? (await grab(v, width)).blob : null;
    for (const at of [0.15, 0.35, 0.6]) {
      const f = await frameAt(v, at, width);
      if (!f) break;
      frame = f.blob ?? frame;
      if (!f.dark) break;
    }
    return { seconds: Number.isFinite(v.duration) && v.duration > 0 ? v.duration : null, width: v.videoWidth, height: v.videoHeight, frame };
  });
  return probe ?? nothing;
}

// Ek saath 2 hi: 100 clips ek saath khole toh browser atak jaata hai
let running = 0;
const queue: (() => void)[] = [];
async function turn<T>(job: () => Promise<T>): Promise<T> {
  if (running >= 2) await new Promise<void>((go) => queue.push(go));
  else running++;
  try {
    return await job();
  } finally {
    const next = queue.shift();
    if (next) next();
    else running--;
  }
}

const cache = new WeakMap<File, Promise<Probe>>();
const noFrame = (p: Probe) => p.width > 0 && !p.frame;
/** Ek file ek hi baar padhi jaati hai. Video khula par frame nahi mila (computer busy tha): ek aur koshish, aur yaad mat rakho */
export function probeVideo(file: File, width: number): Promise<Probe> {
  const old = cache.get(file);
  if (old) return old;
  const job = turn(async () => {
    const first = await read(file, width);
    return noFrame(first) ? read(file, width) : first;
  });
  cache.set(file, job);
  job.then((p) => noFrame(p) && cache.delete(file));
  return job;
}

/** Thumbnail ke liye koi aur frame */
export const randomFrame = (file: File, width: number) =>
  turn(async () => (await open(file, async (v) => (await frameAt(v, 0.05 + Math.random() * 0.9, width))?.blob ?? null)) ?? null);

/** Video ki asli resolution → form ka option. Itna chhota ho jo kisi option mein na aaye toh null */
export function qualityOf({ width, height }: Probe) {
  const long = Math.max(width, height);
  if (long >= 3200) return "4K" as const;
  if (long >= 2300) return "2K" as const;
  return long >= 1700 ? ("1080p" as const) : null;
}
