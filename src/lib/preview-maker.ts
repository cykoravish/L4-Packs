/**
 * Pack / clip ka chhota silent preview (client, 29 Dec), browser mein hi: video ke kuch hisse canvas pe chala ke record
 * hote hain. Worker mein ffmpeg nahi chalta, aur asli file public nahi kar sakte (login + download limit bypass ho jaati).
 * Real time mein banta hai (~15 second), isliye file chunte hi shuru. Tab chhupa ho toh ruk ke wahin se aage badhta hai.
 */

/** File computer se, ya same-origin link (purane packs: signed /api/upload/file) */
export type PreviewSource = File | string;
type Part = { src: PreviewSource; /** 0–1, video ka kaunsa hissa */ at: number; seconds: number };
type Look = { width: number; bitrate: number };

const PACK: Look = { width: 640, bitrate: 1_400_000 };
const CLIP: Look = { width: 480, bitrate: 900_000 };
/** Pehle MP4 (har browser chalata hai), warna WebM (Firefox) */
const TYPES = ["video/mp4;codecs=avc1.42E01F", "video/mp4;codecs=avc1.4D401F", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];

const once = (v: HTMLVideoElement, name: string, ms: number) =>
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

async function open(src: PreviewSource) {
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  const close = () => {
    v.removeAttribute("src");
    v.load(); // decoder chhodo
    if (typeof src !== "string") URL.revokeObjectURL(url);
  };
  const ready = once(v, "loadeddata", typeof src === "string" ? 60_000 : 20_000);
  v.src = url;
  if ((await ready) && v.videoWidth) return { v, close };
  close();
  return null;
}

/**
 * Dheema internet: yeh hissa pehle poora aa jaaye, phir record ho. Warna preview mein jame hue frames aate hain (29 Dec, live pe
 * 30 MB ke clips). Browser ka buffer bhar gaya ya 15 s se kuch nahi aaya: jitna hai usi se chalao.
 */
async function buffered(v: HTMLVideoElement, until: number) {
  const target = Math.min(until, Number.isFinite(v.duration) ? v.duration : until) - 0.1;
  let end = -1, changed = performance.now();
  for (;;) {
    let now = 0;
    for (let i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime + 0.1) now = v.buffered.end(i);
    if (now >= target) return;
    if (now !== end) [end, changed] = [now, performance.now()];
    const quiet = performance.now() - changed;
    if (quiet > 15_000 || (quiet > 2000 && v.networkState === HTMLMediaElement.NETWORK_IDLE)) return;
    await new Promise((r) => setTimeout(r, 150));
  }
}

/** Tab chhupa hai (ya Chrome ke upar doosri window): browser frames nahi deta, isliye saamne aane tak ruko */
const visible = () =>
  new Promise<void>((done) => {
    const check = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", check);
      done();
    };
    document.addEventListener("visibilitychange", check);
    check();
  });

/** `until` second tak chalao aur har frame `draw`. false = atak gaya */
function play(v: HTMLVideoElement, rec: MediaRecorder, until: number, draw: () => void) {
  return new Promise<boolean>((done) => {
    let last = v.currentTime, still = 0, before = performance.now(), frame = 0;
    // Asli naya frame kab aaya: dheeme net pe currentTime chalta rehta hai par tasveer jami rehti hai
    let shown = before;
    const onFrame = () => {
      shown = performance.now();
      frame = v.requestVideoFrameCallback(onFrame);
    };
    const frames = "requestVideoFrameCallback" in v;
    if (frames) frame = v.requestVideoFrameCallback(onFrame);
    const finish = (ok: boolean) => {
      if (frames) v.cancelVideoFrameCallback(frame);
      document.removeEventListener("visibilitychange", seen);
      v.pause();
      if (rec.state === "recording") rec.pause();
      done(ok);
    };
    // Chhupe tab mein browser frames nahi deta: video aur recording dono roko
    const seen = () => {
      if (document.hidden) {
        v.pause();
        if (rec.state === "recording") rec.pause();
      } else {
        before = performance.now();
        if (rec.state === "paused") rec.resume();
        v.play().catch(() => finish(false));
      }
    };
    const tick = (now: number) => {
      if (rec.state === "inactive") return finish(false);
      draw();
      if (v.ended || v.currentTime >= until) return finish(true);
      still = v.currentTime === last ? still + Math.min(now - before, 1000) : 0;
      // Video atki toh recording bhi rukti hai
      const stuck = still > 250 || (frames && performance.now() - shown > 250);
      if (stuck && rec.state === "recording") rec.pause();
      else if (!stuck && rec.state === "paused") rec.resume();
      last = v.currentTime;
      before = now;
      if (still > 30_000) return finish(false);
      requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", seen);
    if (document.hidden) {
      // Isi pal chhup gaya: recorder chalta raha toh jama hua lamba preview banta hai (live pe 53 s ka bana tha, 29 Dec)
      if (rec.state === "recording") rec.pause();
      return requestAnimationFrame(tick);
    }
    v.play().then(() => requestAnimationFrame(tick), () => finish(false));
  });
}

/** Aakhri jaanch: hisson ke jod se lamba preview matlab beech mein jama hua hai. WebM length nahi batata, woh pass */
async function rightLength(blob: Blob, sum: number) {
  const got = await open(new File([blob], "preview", { type: blob.type }));
  if (!got) return false;
  const seconds = got.v.duration;
  got.close();
  return !Number.isFinite(seconds) || seconds <= sum + 2;
}

/** Kharab nikla toh ek baar aur */
const record = async (parts: Part[], look: Look) => (await recordOnce(parts, look)) ?? (await recordOnce(parts, look));

async function recordOnce(parts: Part[], look: Look): Promise<Blob | null> {
  const type = typeof MediaRecorder === "undefined" ? undefined : TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  if (!type) return null;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const chunks: Blob[] = [];
  let rec = null as MediaRecorder | null;
  let now = null as { src: PreviewSource; v: HTMLVideoElement; close: () => void } | null;
  let recorded = 0;
  const sum = parts.reduce((n, p) => n + p.seconds, 0);
  const single = parts.length > 1 && parts.every((p) => p.src === parts[0].src);
  try {
    for (const part of parts) {
      if (now?.src !== part.src) {
        now?.close();
        const next = await open(part.src);
        now = next && { src: part.src, ...next };
      }
      if (!now) continue;
      const { v } = now;
      const total = Number.isFinite(v.duration) ? v.duration : 0;
      // Ek hi chhota video (ya length pata nahi): tukde nahi, shuru se ek baar
      const whole = single && total <= sum;
      const from = whole ? 0 : Math.max(0, Math.min(total * part.at, total - part.seconds));
      if (Math.abs(v.currentTime - from) > 0.05) {
        const there = once(v, "seeked", 25_000);
        v.currentTime = from;
        if (!(await there)) continue;
      }
      await buffered(v, from + (whole ? sum : part.seconds));
      await visible();
      if (!rec) {
        // Encoder ko even numbers chahiye
        canvas.width = Math.min(look.width, v.videoWidth) & ~1;
        canvas.height = Math.max(2, Math.round((canvas.width * v.videoHeight) / v.videoWidth)) & ~1;
      }
      const scale = Math.min(canvas.width / v.videoWidth, canvas.height / v.videoHeight);
      const w = v.videoWidth * scale, h = v.videoHeight * scale;
      const draw = () => {
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(v, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      };
      draw();
      if (!rec) {
        rec = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: look.bitrate });
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        rec.start();
      } else if (rec.state === "paused") rec.resume();
      if (await play(v, rec, from + (whole ? sum : part.seconds), draw)) recorded++;
      if (whole) break;
    }
    if (!rec || !recorded) return null;
    const stopped = new Promise((done) => rec!.addEventListener("stop", done, { once: true }));
    rec.stop();
    await stopped;
    const blob = new Blob(chunks, { type: type.split(";")[0] });
    return blob.size > 2000 && (await rightLength(blob, sum)) ? blob : null;
  } catch {
    return null;
  } finally {
    if (rec && rec.state !== "inactive") rec.stop();
    now?.close();
  }
}

// Ek saath 2 hi: 4K videos zyada khule toh computer atakta hai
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

/** Poore video mein se 5 hisse, 3-3 second. 15 second se chhota video poora hi record hota hai */
const spread = (src: PreviewSource): Part[] => [0.06, 0.26, 0.46, 0.66, 0.86].map((at) => ({ src, at, seconds: 3 }));

export const recordPack = (src: PreviewSource) => turn(() => record(spread(src), PACK));
/** Alag-alag clips wala pack: pehle 6 clips, 2.5 second har ek */
export const recordMontage = (srcs: PreviewSource[]) => turn(() => record(srcs.slice(0, 6).map((src) => ({ src, at: 0.2, seconds: 2.5 })), PACK));
export const recordClip = (src: PreviewSource) => turn(() => record([{ src, at: 0, seconds: 5 }], CLIP));

/* ---------------- Upload forms ---------------- */

// Wahi file dobara record na ho (form pe wapas aana, save fail hoke phir dabaana)
const packs = new WeakMap<File, Promise<Blob | null>>(), clips = new WeakMap<File, Promise<Blob | null>>();
const montages = new Map<string, Promise<Blob | null>>();
const remember = (map: WeakMap<File, Promise<Blob | null>>, file: File, make: (f: File) => Promise<Blob | null>) => {
  const job = map.get(file) ?? make(file);
  map.set(file, job);
  return job;
};
export const packPreview = (file: File) => remember(packs, file, recordPack);
export const clipPreview = (file: File) => remember(clips, file, recordClip);
export function montagePreview(files: File[]) {
  const first = files.slice(0, 6), key = first.map((f) => `${f.name}:${f.size}:${f.lastModified}`).join("|");
  const job = montages.get(key) ?? recordMontage(first);
  montages.set(key, job);
  return job;
}

const sent = new WeakMap<Blob, string>();
/** R2 pe, jawab "/media/preview/…". Fail = null: preview ke bina bhi pack ban jaata hai */
export async function storePreview(blob: Blob | null): Promise<string | null> {
  if (!blob) return null;
  const old = sent.get(blob);
  if (old) return old;
  const res = await fetch("/api/admin/preview", { method: "POST", headers: { "content-type": blob.type }, body: blob }).catch(() => null);
  const src = ((await res?.json().catch(() => null)) as { src?: string } | null)?.src ?? null;
  if (src) sent.set(blob, src);
  return src;
}

/** Itna hi rukna: na bane toh null (owner baad mein All content se bana sakta hai) */
export const within = <T>(job: Promise<T>, ms: number) => Promise.race([job, new Promise<null>((done) => setTimeout(() => done(null), ms))]);
