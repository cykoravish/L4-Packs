import "server-only";
import { ActionError, type Actor } from "@/lib/guard";
import { can, isOwner } from "@/lib/permissions";
import { contrast, emailKeys, isHex, MIN_CONTRAST, parseSiteSettings, socialKeys, type SiteSettings } from "@/lib/site-settings";
import { getDb } from "../d1";
import { auditAfterChange } from "./audit";
import { invalid, text } from "./clean";

// Site settings (Phase 6 step 4): settings table, key 'site', ek JSON.
// Announcement: owner + `content.manage` staff. Maintenance, links, emails: sirf owner (roadmap: "sensitive ones owner-only").

export async function getSiteSettingsFresh(): Promise<SiteSettings> {
  const db = await getDb();
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'site'").first<{ value: string }>();
  let raw: unknown = null;
  try {
    raw = row ? JSON.parse(row.value) : null;
  } catch {}
  return parseSiteSettings(raw);
}

export type SettingsSection = "announcement" | "maintenance" | "links" | "browse" | "approval";

const sectionLabel: Record<SettingsSection, string> = { announcement: "announcement", maintenance: "maintenance mode", links: "links and emails", browse: "empty categories", approval: "upload approval" };

const day = (v: unknown) => {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw invalid("Check the end date.");
  return v;
};
const httpsUrl = (v: unknown, name: string) => {
  const t = text(v, name, 300, false);
  if (!t) return null;
  if (!/^https:\/\/[^\s]+$/i.test(t)) throw invalid(`${name} must start with https://`);
  return t;
};

/** Ek section badlo (form har section alag save karta hai). Baaki settings jaisi thi waisi */
export async function saveSiteSettings(actor: Actor, section: unknown, raw: Record<string, unknown>) {
  if (section !== "announcement" && section !== "maintenance" && section !== "links" && section !== "browse" && section !== "approval") throw invalid("That can't be saved.");
  if (section === "announcement" ? !can(actor, "content.manage") : !isOwner(actor)) throw new ActionError("forbidden", "Only the owner can change this.");
  const now = await getSiteSettingsFresh();
  const next: SiteSettings = structuredClone(now);

  if (section === "announcement") {
    const t = text(raw.text, "The announcement", 160, raw.on === true);
    const href = text(raw.href, "The link", 300, false);
    if (href && !/^\/(?![/\\])/.test(href) && !/^https:\/\/[^\s]+$/i.test(href)) throw invalid("The link must start with https:// or / (a page on l4packs.com).");
    const custom = raw.tone === "custom";
    if (custom && (!isHex(raw.bg) || !isHex(raw.fg))) throw invalid("Colours must look like #c3ef2e.");
    if (custom && contrast(raw.bg as string, raw.fg as string) < MIN_CONTRAST) throw invalid("The text is too hard to read on that background. Pick colours that are further apart.");
    next.announcement = {
      on: raw.on === true,
      text: t,
      href,
      cta: href ? text(raw.cta, "The link text", 30, false) || "Read more" : "",
      tone: raw.tone === "info" || raw.tone === "warning" || raw.tone === "custom" ? raw.tone : "lime",
      // Doosri tone pe bhi yaad: wapas Custom kare toh wahi rang milein
      bg: isHex(raw.bg) ? raw.bg.toLowerCase() : now.announcement.bg,
      fg: isHex(raw.fg) ? raw.fg.toLowerCase() : now.announcement.fg,
      endsOn: day(raw.endsOn),
    };
  } else if (section === "maintenance") {
    next.maintenance = { on: raw.on === true, message: text(raw.message, "The message", 300) };
  } else if (section === "browse") {
    next.hideEmpty = raw.hideEmpty === true;
  } else if (section === "approval") {
    next.approveAll = raw.approveAll === true;
  } else {
    const social = (raw.social ?? {}) as Record<string, unknown>;
    const emails = (raw.emails ?? {}) as Record<string, unknown>;
    for (const [k, label] of socialKeys) next.social[k] = httpsUrl(social[k], label);
    if (next.social.discord && !/^https:\/\/(discord\.gg|discord\.com\/invite)\//i.test(next.social.discord)) throw invalid("The Discord link must be an invite (discord.gg/…).");
    for (const [k, label] of emailKeys) {
      const e = text(emails[k], `The ${label.toLowerCase()} email`, 120);
      if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e)) throw invalid(`The ${label.toLowerCase()} email doesn't look right.`);
      next.emails[k] = e;
    }
  }

  const db = await getDb();
  await db.batch([
    db
      .prepare("INSERT INTO settings (key, value) VALUES ('site', ?1) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP WHERE value <> excluded.value")
      .bind(JSON.stringify(next)),
    auditAfterChange(db, actor, {
      action: "settings.site",
      targetType: "settings",
      targetId: "site",
      targetLabel: "Site settings",
      details: { section: sectionLabel[section], ...(section === "maintenance" ? { on: next.maintenance.on } : section === "announcement" ? { on: next.announcement.on } : section === "browse" ? { on: next.hideEmpty } : section === "approval" ? { on: next.approveAll } : {}) },
    }),
  ]);
  return next;
}
