export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** 92400 → "92.4k", 1200000 → "1.2M" */
export function formatCount(n: number) {
  if (n >= 1_000_000) return `${trim(n / 1_000_000)}M`;
  if (n >= 1_000) return `${trim(n / 1_000)}k`;
  return String(n);
}

/** 1 → "1 clip", 5 → "5 clips", 1200 → "1.2k clips" */
export function countOf(n: number, one: string, many = `${one}s`) {
  return `${formatCount(n)} ${n === 1 ? one : many}`;
}

/** Vaakya ke beech category ka naam: "anime", "movies", par "TV series" aur "K-Pop" jaise hain waise */
export const pluralIn = (plural: string) => (/^[A-Z][a-z]+$/.test(plural) ? plural.toLowerCase() : plural.replace(/ [A-Z]/g, (m) => m.toLowerCase()));

/** Card ke numbers: "4K · 24 fps · 446.6 MB" mein khaali cheezein hatao */
export const dots = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Stat ke neeche ka shabd: 1 ho toh "packs" → "pack", "new titles" → "new title" */
export const statLabel = (value: string | number, label: string) => (String(value) === "1" ? label.replace(/(\w{2,}[^s])s$/, "$1") : label);

function trim(n: number) {
  return n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, "");
}

export const openSearch = (query = "") =>
  window.dispatchEvent(new CustomEvent("l4:open-search", { detail: { query } }));

/** "Pokémon: The Movie!" → "pokemon-the-movie". Sirf a-z 0-9: Japanese / Korean naam khaali string deta hai */
export const slugify = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-+|-+$/g, "");

/** Bytes → "3.42 GB" / "18.5 MB". 1 GB = 1000 MB, jaise Cloudflare bill karta hai. */
export function formatSize(bytes: number) {
  const trim = (n: number, d: number) => String(Number(n.toFixed(d)));
  if (bytes >= 1e9) return `${trim(bytes / 1e9, 2)} GB`;
  return bytes >= 1e6 ? `${trim(bytes / 1e6, 1)} MB` : `${Math.ceil(bytes / 1e3)} KB`;
}

/** Pack ka size (GB mein rakha hai) → "3.42 GB" / "73.6 MB"; 0 = pata nahi */
export const formatGb = (gb: number) => (gb > 0 ? formatSize(gb * 1e9) : "—");

/** Milliseconds → "3h ago" */
export function formatAgo(ms: number) {
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : `${Math.floor(days / 7)}w ago`;
}

/** ISO time → "4:35 pm" (India) */
export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

/** ISO time → "22 Dec 2026". Timezone fixed (India), warna server aur browser alag din dikha sakte hain */
export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/** Kitne ghante pehle (timestamp ms mein) */
export const hoursSince = (ms: number) => (Date.now() - ms) / 36e5;
