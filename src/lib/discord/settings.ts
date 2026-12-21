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
  /** #welcome mein ping picker wala message */
  pingMessage: { channelId: string; messageId: string } | null;
  /** D2: website login pe server join (member ki marzi se, login card ka checkbox + Discord ki screen) */
  autoJoin: boolean;
  /** D2: website ke role / permissions se Discord roles (Member, Creator, Staff, Premium, category creator) */
  roleSync: boolean;
  /** D2: naya title site pe aaye toh #new-sources mein post */
  announce: boolean;
  /** Category creator roles ("Anime creator"…): category id → role id. Khaali = nahi banaye */
  categoryRoles: Record<string, string>;
};

export const defaultDiscordSettings: DiscordSettings = { guildId: null, guildName: null, roles: {}, channels: {}, staffLog: false, logCursor: 0, pingMessage: null, autoJoin: false, roleSync: false, announce: false, categoryRoles: {} };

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

export function parseDiscordSettings(raw: unknown): DiscordSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pm = (r.pingMessage && typeof r.pingMessage === "object" ? r.pingMessage : {}) as Record<string, unknown>;
  const ping = snowflake(pm.channelId) && snowflake(pm.messageId) ? { channelId: pm.channelId as string, messageId: pm.messageId as string } : null;
  return {
    guildId: snowflake(r.guildId),
    guildName: typeof r.guildName === "string" ? r.guildName.slice(0, 100) : null,
    roles: pickIds(r.roles, roleKeys),
    channels: pickIds(r.channels, channelKeys),
    staffLog: r.staffLog === true,
    logCursor: Number.isSafeInteger(r.logCursor) ? (r.logCursor as number) : 0,
    pingMessage: ping,
    autoJoin: r.autoJoin === true,
    roleSync: r.roleSync === true,
    announce: r.announce === true,
    categoryRoles: <Record<string, string>>pickIds(r.categoryRoles, Object.keys((r.categoryRoles && typeof r.categoryRoles === "object" ? r.categoryRoles : {}) as object).filter((k) => /^[a-z0-9-]{1,30}$/.test(k))),
  };
}

/** Ping picker ke buttons: custom_id "ping:<role key>" */
export const pingRoles = ["drops", "updates"] as const satisfies RoleKey[];
export type PingRole = (typeof pingRoles)[number];
export const isPingRole = (v: string): v is PingRole => (pingRoles as readonly string[]).includes(v);
