import { readTags, type AudioTags } from "./audio-tags";
import { PEAKS } from "./kit-rules";

/**
 * Audio file browser mein hi padhna: length aur asli waveform. Server yeh nahi kar sakta (Worker mein decoder nahi).
 * Jo format browser na khole (jaise Safari mein OGG) uska null, tab form length khud poochhta hai.
 */
export type AudioProbe = { seconds: number | null; peaks: number[] | null; /** Sirf music mein kaam aate hain */ tags: AudioTags };

/** Har hisse ki sabse oonchi awaaz, 0-100. Dheemi recording ki bars bhi dikhein isliye sabse oonchi bar = 100 */
function loudness(data: Float32Array) {
  const step = data.length / PEAKS;
  const top = Array.from({ length: PEAKS }, (_, i) => {
    let max = 0;
    const end = Math.min(data.length, Math.ceil((i + 1) * step));
    for (let n = Math.floor(i * step); n < end; n++) max = Math.max(max, Math.abs(data[n]));
    return max;
  });
  const highest = Math.max(...top);
  return highest > 0 ? top.map((v) => Math.round((v / highest) * 100)) : null;
}

async function read(file: File): Promise<AudioProbe> {
  const tags = await readTags(file);
  try {
    // 8000 Hz: waveform ke liye kaafi, aur 10 min ka gaana bhi memory mein chhota rehta hai
    const audio = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await file.arrayBuffer());
    if (audio.duration > 0) return { seconds: audio.duration, peaks: loudness(audio.getChannelData(0)), tags };
  } catch {}
  return { seconds: await playerLength(file), peaks: null, tags };
}

/** Decode na ho par player khol le: kam se kam length */
function playerLength(file: File) {
  return new Promise<number | null>((done) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    const end = (v: number | null) => {
      clearTimeout(timer);
      a.onloadedmetadata = a.onerror = null;
      a.removeAttribute("src");
      URL.revokeObjectURL(url);
      done(v);
    };
    const timer = setTimeout(() => end(null), 10_000);
    a.onloadedmetadata = () => end(Number.isFinite(a.duration) && a.duration > 0 ? a.duration : null);
    a.onerror = () => end(null);
    a.preload = "metadata";
    a.src = url;
  });
}

// Ek ke baad ek: 50 files ek saath decode hon toh browser ki memory bhar jaati
let line: Promise<unknown> = Promise.resolve();
const cache = new WeakMap<File, Promise<AudioProbe>>();
export function probeAudio(file: File): Promise<AudioProbe> {
  const old = cache.get(file);
  if (old) return old;
  const job = line.then(() => read(file));
  line = job;
  cache.set(file, job);
  return job;
}
