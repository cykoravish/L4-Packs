/**
 * Alag-alag files wale clip pack ka ek clip (client spec §2–3, docs/pack-system-spec.md). D1 `pack_clips` se
 * (db/queries/site.ts `getPackClips`). Browser aur server dono ke liye.
 */
export type Clip = {
  /** 1 se shuru; UI mein "07" */
  n: number;
  /** null = upload pe length padhi nahi gayi */
  seconds: number | null;
  /** "0:04" ("—" agar pata nahi) */
  duration: string;
  sizeMb: number;
  /** Clip ka apna frame (upload pe bana); null = pack ka thumbnail, `crop` jagah se kata hua */
  thumb: string | null;
  crop: string;
};

/** "48.2 MB" / "1.21 GB" */
export function formatMb(mb: number) {
  return mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
}
