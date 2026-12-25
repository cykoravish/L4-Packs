// Discord ki settings: kaunsa server, hamare roles / channels ki ids, kya chalu hai. D1 `settings`, key 'discord'.
// Browser + server + worker sab ke liye (types, defaults, parse). Likhna db/queries/discord.ts mein.

import { channelKeys, roleKeys, staffRoleKeys, type ChannelKey, type RoleKey } from "./blueprint";

export type DiscordSettings = {
  guildId: string | null;
  guildName: string | null;
  roles: Partial<Record<RoleKey, string>>;
  channels: Partial<Record<ChannelKey, string>>;
  /** Admin panel ke badlav #mod-log mein (audit log, sirf staff dekh sakte) */
  staffLog: boolean;
  /** Audit log ki aakhri id jo #mod-log mein ja chuki */
  logCursor: number;
  /** Bot ke panel messages (about, rules, ticket panel…): naya bhejo ya wahi edit */
  panels: Partial<Record<PanelKey, MessageRef>>;
  /** Server kis layout pe hai (blueprint LAYOUT). Kam ho toh setup naam / jagah ek baar naye wale pe laata hai */
  layout: number;
  /** Website login pe server join (member ki marzi se, login card ka checkbox + Discord ki screen) */
  autoJoin: boolean;
  /** Website ke role / permissions se Discord roles */
  roleSync: boolean;
  /** Naya title site pe aaye toh #new-scenepacks mein post */
  announce: boolean;
  /** Layout 2 ke "Anime creator"… roles (public server se hatane ke liye yaad). Team server pe naye banenge */
  categoryRoles: Record<string, string>;
  /** Request / application ka status badle toh member ko DM */
  dms: boolean;
  /** #requests forum ke tags: tag key (blueprint) → Discord tag id */
  forumTags: Record<string, string>;
  /** #priority-requests forum ke tags */
  priorityTags: Record<string, string>;
  /** Har request ka forum post (website + Discord dono ki requests) */
  forum: boolean;
  /** #support ka ticket panel chalu */
  tickets: boolean;
  /** #rules ka text (owner admin se likhta hai). Khaali = hamara default */
  rules: string;
  /** /lockdown chalu: @everyone ki pehle wali permissions (unlockdown wapas lagata hai). null = lockdown nahi */
  lockdown: string | null;
  /** Jin channels ka type badla (layout 3 ka text #suggestions): purane ki id, "Remove old channels" hatata hai */
  orphanChannels: string[];
  /** Naya music site pe aaye toh #new-audios mein post (client, 23 Dec) */
  announceAudio: boolean;
  /** Repeat spam guard: bot ka live connection (gateway.ts) chalu (client, 24 Dec) */
  spamGuard: boolean;
  /** Join to Create: har member ka apna voice room (gateway.ts) */
  voiceRooms: boolean;
  /** #pack-search mein "l4 <naam>" / @L4Packs <naam> likhke search (gateway.ts) */
  textSearch: boolean;
};

/** Gateway ka haal (Durable Object likhta hai), settings table mein alag key: admin ke save se takraye nahi */
export const GATEWAY_KEY = "discord-gateway";
export type GatewayStatus = { state: "on" | "off" | "error"; error: string | null; at: string };

export type MessageRef = { channelId: string; messageId: string };
/** welcome / kitSearch / uploadGuide = layout 2 ke panel (upgrade pe delete hote hain) */
export const panelKeys = ["about", "rules", "packSearch", "audioGrabber", "requestGuide", "priorityGuide", "suggestGuide", "premiumInfo", "support", "apply", "ourAd", "trap", "welcome", "kitSearch", "uploadGuide"] as const;
export type PanelKey = (typeof panelKeys)[number];
export const RULES_MAX = 3000;

export const defaultDiscordSettings: DiscordSettings = {
  guildId: null,
  guildName: null,
  roles: {},
  channels: {},
  staffLog: false,
  logCursor: 0,
  panels: {},
  layout: 0,
  autoJoin: false,
  roleSync: false,
  announce: false,
  categoryRoles: {},
  dms: false,
  forumTags: {},
  priorityTags: {},
  forum: false,
  tickets: false,
  rules: "",
  lockdown: null,
  orphanChannels: [],
  announceAudio: false,
  spamGuard: false,
  voiceRooms: false,
  textSearch: false,
};

const snowflake = (v: unknown) => (typeof v === "string" && /^\d{15,22}$/.test(v) ? v : null);
const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;

function pickIds<K extends string>(raw: unknown, keys: K[]) {
  const r = obj(raw);
  const out: Partial<Record<K, string>> = {};
  for (const k of keys) {
    const id = snowflake(r[k]);
    if (id) out[k] = id;
  }
  return out;
}

/** Tag / category maps: key format check + snowflake values */
const pickMap = (raw: unknown, keyRe: RegExp) => <Record<string, string>>pickIds(raw, Object.keys(obj(raw)).filter((k) => keyRe.test(k)));

/** Bot ka bheja hua message (channel + message id), warna null */
function messageRef(v: unknown) {
  const m = obj(v);
  return snowflake(m.channelId) && snowflake(m.messageId) ? { channelId: m.channelId as string, messageId: m.messageId as string } : null;
}

/** Layout 2 ke role keys → layout 3 (wahi Discord role, setup naya naam deta hai) */
const legacyRoles: Record<string, RoleKey> = { staff: "moderator", creator: "volunteerCreator", drops: "pingSources", updates: "pingAnnouncements" };

export function parseDiscordSettings(raw: unknown): DiscordSettings {
  const r = obj(raw);
  const rawPanels = obj(r.panels);
  const panels: DiscordSettings["panels"] = {};
  for (const k of panelKeys) {
    const ref = messageRef(rawPanels[k]);
    if (ref) panels[k] = ref;
  }
  // D1 ka ping picker (#welcome) = layout 2 ka welcome panel
  if (!panels.welcome) {
    const ping = messageRef(r.pingMessage);
    if (ping) panels.welcome = ping;
  }
  const rawRoles = obj(r.roles);
  const roles = pickIds(rawRoles, roleKeys);
  for (const [old, now] of Object.entries(legacyRoles)) {
    const id = snowflake(rawRoles[old]);
    if (id && !roles[now]) roles[now] = id;
  }
  return {
    guildId: snowflake(r.guildId),
    guildName: typeof r.guildName === "string" ? r.guildName.slice(0, 100) : null,
    roles,
    channels: pickIds(r.channels, channelKeys),
    staffLog: r.staffLog === true,
    logCursor: Number.isSafeInteger(r.logCursor) ? (r.logCursor as number) : 0,
    panels,
    layout: Number.isSafeInteger(r.layout) ? (r.layout as number) : 0,
    autoJoin: r.autoJoin === true,
    roleSync: r.roleSync === true,
    announce: r.announce === true,
    categoryRoles: pickMap(r.categoryRoles, /^[a-z0-9-]{1,30}$/),
    dms: r.dms === true,
    forumTags: pickMap(r.forumTags, /^[a-z0-9:-]{1,40}$/),
    priorityTags: pickMap(r.priorityTags, /^[a-z0-9:-]{1,40}$/),
    forum: r.forum === true,
    tickets: r.tickets === true,
    rules: typeof r.rules === "string" ? r.rules.slice(0, RULES_MAX) : "",
    lockdown: typeof r.lockdown === "string" && /^\d{1,20}$/.test(r.lockdown) ? r.lockdown : null,
    orphanChannels: Array.isArray(r.orphanChannels) ? [...new Set(r.orphanChannels.map(snowflake).filter((x): x is string => Boolean(x)))].slice(0, 20) : [],
    announceAudio: r.announceAudio === true,
    spamGuard: r.spamGuard === true,
    voiceRooms: r.voiceRooms === true,
    textSearch: r.textSearch === true,
  };
}

/** Staff roles ki ids (staff channels, tickets, mod-log) */
export const staffRoleIds = (s: Pick<DiscordSettings, "roles">) => staffRoleKeys.map((k) => s.roles[k]).filter((x): x is string => Boolean(x));
