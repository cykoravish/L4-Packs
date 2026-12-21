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
};

export const defaultDiscordSettings: DiscordSettings = { guildId: null, guildName: null, roles: {}, channels: {}, staffLog: false, logCursor: 0, pingMessage: null };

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
  };
}

/** Ping picker ke buttons: custom_id "ping:<role key>" */
export const pingRoles = ["drops", "updates"] as const satisfies RoleKey[];
export type PingRole = (typeof pingRoles)[number];
export const isPingRole = (v: string): v is PingRole => (pingRoles as readonly string[]).includes(v);
