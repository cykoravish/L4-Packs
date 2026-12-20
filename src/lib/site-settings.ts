// Site ki settings (Phase 6 step 4): announcement patti, maintenance, social links, emails. D1 `settings`, key 'site'.
// Browser + server dono ke liye (types, defaults, parse). Likhna db/queries/site-settings.ts mein.

export type AnnounceTone = "lime" | "info" | "warning";
export type SocialKey = "discord" | "instagram" | "youtube" | "tiktok" | "x";
export type EmailKey = "support" | "contact" | "dmca";

export type SiteSettings = {
  announcement: { on: boolean; text: string; href: string; cta: string; tone: AnnounceTone; endsOn: string | null };
  maintenance: { on: boolean; message: string };
  social: Record<SocialKey, string | null>;
  emails: Record<EmailKey, string>;
};

export const socialKeys: [SocialKey, string, string][] = [
  ["discord", "Discord invite", "https://discord.gg/…"],
  ["instagram", "Instagram", "https://www.instagram.com/…"],
  ["youtube", "YouTube", "https://www.youtube.com/@…"],
  ["tiktok", "TikTok", "https://www.tiktok.com/@…"],
  ["x", "X (Twitter)", "https://x.com/…"],
];

export const emailKeys: [EmailKey, string, string][] = [
  ["support", "Support", "Download problems, accounts"],
  ["contact", "Business", "Advertising, partnerships, creators"],
  ["dmca", "Copyright", "DMCA notices"],
];

export const announceTones: [AnnounceTone, string][] = [
  ["lime", "Lime"],
  ["info", "Calm"],
  ["warning", "Warning"],
];

export const defaultSiteSettings: SiteSettings = {
  announcement: { on: false, text: "", href: "", cta: "", tone: "lime", endsOn: null },
  maintenance: { on: false, message: "We're updating L4Packs. Back in a few minutes." },
  // Discord: client ka naya server (14 Dec) abhi site pe nahi. Tab tak Support page ka Discord section
  social: { discord: null, instagram: "https://www.instagram.com/l4scenepacks/", youtube: null, tiktok: null, x: null },
  // Cloudflare Email Routing → client ka Gmail (3 Dec, dmca@ 13 Dec)
  emails: { support: "support@l4packs.com", contact: "contact@l4packs.com", dmca: "dmca@l4packs.com" },
};

const str = (v: unknown, fallback: string) => (typeof v === "string" ? v : fallback);
const url = (v: unknown, fallback: string | null) => (typeof v === "string" && v ? v : v === null || v === "" ? null : fallback);

/** DB ka JSON → poori settings (naya field aaye toh default) */
export function parseSiteSettings(raw: unknown): SiteSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof SiteSettings, Record<string, unknown>>>;
  const d = defaultSiteSettings;
  const a = r.announcement ?? {};
  const m = r.maintenance ?? {};
  return {
    announcement: {
      on: a.on === true,
      text: str(a.text, ""),
      href: str(a.href, ""),
      cta: str(a.cta, ""),
      tone: a.tone === "info" || a.tone === "warning" ? a.tone : "lime",
      endsOn: typeof a.endsOn === "string" && a.endsOn ? a.endsOn : null,
    },
    maintenance: { on: m.on === true, message: str(m.message, d.maintenance.message) || d.maintenance.message },
    social: Object.fromEntries(socialKeys.map(([k]) => [k, url(r.social?.[k], d.social[k])])) as SiteSettings["social"],
    emails: Object.fromEntries(emailKeys.map(([k]) => [k, str(r.emails?.[k], d.emails[k]) || d.emails[k]])) as SiteSettings["emails"],
  };
}

/** Patti abhi dikhe? (on + text + end date nahi nikli; `today` = IST din) */
export const announcementLive = (a: SiteSettings["announcement"], today: string) => a.on && !!a.text.trim() && (!a.endsOn || a.endsOn >= today);

/** Text badle toh nayi patti: purani band ki thi toh bhi nayi dikhe. Chhota hash (djb2) */
export function announceKey(a: SiteSettings["announcement"]) {
  let h = 5381;
  for (const ch of `${a.text}|${a.href}`) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return (h >>> 0).toString(36);
}

/** Discord button: invite ho toh wahi (nayi tab), warna Support page ka Discord section */
export const discordLink = (s: SiteSettings["social"]) => ({ href: s.discord ?? "/support#discord", external: s.discord !== null });
