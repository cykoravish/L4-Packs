// Discord ki settings (D1): kaunsa server, hamare roles / channels ki ids, kya chalu hai. D1 `settings`, key 'discord'.
// Browser + server + worker sab ke liye (types, defaults, parse). Likhna db/queries/discord.ts mein.

import { channelKeys, roleKeys, type ChannelKey, type RoleKey } from "./blueprint";

export type DiscordSettings = {
  guildId: string | null;
  guildName: string | null;
  roles: Partial<Record<RoleKey, string>>;
  channels: Partial<Record<ChannelKey, string>>;
  /** Admin panel ke badlav #staff-log mein (audit log, sirf Staff role dekh sakta) */
  staffLog: boolean;
  /** Audit log ki aakhri id jo #staff-log mein ja chuki */
  logCursor: number;
  /** Bot ke panel messages (welcome, rules, ticket panel…): naya bhejo ya wahi edit. Purana `pingMessage` = welcome */
  panels: Partial<Record<PanelKey, MessageRef>>;
  /** Server kis layout pe hai (blueprint LAYOUT). Kam ho toh setup naam / jagah ek baar naye wale pe laata hai */
  layout: number;
  /** D2: website login pe server join (member ki marzi se, login card ka checkbox + Discord ki screen) */
  autoJoin: boolean;
  /** D2: website ke role / permissions se Discord roles (Member, Creator, Staff, Premium, category creator) */
  roleSync: boolean;
  /** D2: naya title site pe aaye toh #new-sources mein post */
  announce: boolean;
  /** Category creator roles ("Anime creator"…): category id → role id. Khaali = nahi banaye */
  categoryRoles: Record<string, string>;
  /** D4: request / application ka status badle toh member ko DM */
  dms: boolean;
  /** #requests forum ke tags: tag key (blueprint) → Discord tag id */
  forumTags: Record<string, string>;
  /** Har request ka forum post (website + Discord dono ki requests) */
  forum: boolean;
  /** #support ka ticket panel chalu */
  tickets: boolean;
  /** #rules ka text (owner admin se likhta hai). Khaali = hamara default */
  rules: string;
};

export type MessageRef = { channelId: string; messageId: string };
export const panelKeys = ["welcome", "rules", "packSearch", "kitSearch", "requestGuide", "support", "apply", "uploadGuide"] as const;
export type PanelKey = (typeof panelKeys)[number];
export const RULES_MAX = 3000;

export const defaultDiscordSettings: DiscordSettings = { guildId: null, guildName: null, roles: {}, channels: {}, staffLog: false, logCursor: 0, panels: {}, layout: 0, autoJoin: false, roleSync: false, announce: false, categoryRoles: {}, dms: false, forumTags: {}, forum: false, tickets: false, rules: "" };

const snowflake = (v: unknown) => (typeof v === "string" && /^\d{15,22}$/.test(v) ? v : null);

function pickIds<K extends string>(raw: unknown, keys: K[]) {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Partial<Record<K, string>> = {};
  for (const k of keys) {
    const id = snowflake(r[k]);
    if (id) out[k] = id;
  }
  return out;
}

/** Bot ka bheja hua message (channel + message id), warna null */
function messageRef(v: unknown) {
  const m = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return snowflake(m.channelId) && snowflake(m.messageId) ? { channelId: m.channelId as string, messageId: m.messageId as string } : null;
}

export function parseDiscordSettings(raw: unknown): DiscordSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawPanels = (r.panels && typeof r.panels === "object" ? r.panels : {}) as Record<string, unknown>;
  const panels: DiscordSettings["panels"] = {};
  for (const k of panelKeys) {
    const ref = messageRef(rawPanels[k]);
    if (ref) panels[k] = ref;
  }
  // D1 ka ping picker (#welcome) = ab welcome panel
  if (!panels.welcome) {
    const ping = messageRef(r.pingMessage);
    if (ping) panels.welcome = ping;
  }
  const tags = (r.forumTags && typeof r.forumTags === "object" ? r.forumTags : {}) as Record<string, unknown>;
  return {
    guildId: snowflake(r.guildId),
    guildName: typeof r.guildName === "string" ? r.guildName.slice(0, 100) : null,
    roles: pickIds(r.roles, roleKeys),
    channels: pickIds(r.channels, channelKeys),
    staffLog: r.staffLog === true,
    logCursor: Number.isSafeInteger(r.logCursor) ? (r.logCursor as number) : 0,
    panels,
    layout: Number.isSafeInteger(r.layout) ? (r.layout as number) : 0,
    autoJoin: r.autoJoin === true,
    roleSync: r.roleSync === true,
    announce: r.announce === true,
    categoryRoles: <Record<string, string>>pickIds(r.categoryRoles, Object.keys((r.categoryRoles && typeof r.categoryRoles === "object" ? r.categoryRoles : {}) as object).filter((k) => /^[a-z0-9-]{1,30}$/.test(k))),
    dms: r.dms === true,
    forumTags: <Record<string, string>>pickIds(tags, Object.keys(tags).filter((k) => /^[a-z0-9:-]{1,40}$/.test(k))),
    forum: r.forum === true,
    tickets: r.tickets === true,
    rules: typeof r.rules === "string" ? r.rules.slice(0, RULES_MAX) : "",
  };
}

/** Ping picker ke buttons: custom_id "ping:<role key>" */
export const pingRoles = ["drops", "updates"] as const satisfies RoleKey[];
export type PingRole = (typeof pingRoles)[number];
export const isPingRole = (v: string): v is PingRole => (pingRoles as readonly string[]).includes(v);
