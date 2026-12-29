import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { CF_ACCOUNT_ID } from "@/lib/cloudflare-usage";
import { parseDiscordSettings } from "@/lib/discord/settings";
import { SITE_TAGS, SITE_TTL } from "@/lib/site-cache";
import type { Audience } from "@/lib/site-stats";
import { statsDay } from "@/lib/stats-rules";
import { getDb } from "../d1";

// Advertise page ke asli numbers (client, 27 Dec §27): har number apni jagah se, muddat ke saath. Jo source jawab na de
// uska number null = page "Unavailable" likhta hai, andaaza kabhi nahi. Teeno alag: ek fail ho toh baaki phir bhi dikhein.

const DAYS = 30;

async function traffic(token: string | undefined) {
  if (!token) return null;
  const from = new Date(Date.now() - (DAYS - 1) * 86_400_000).toISOString().slice(0, 10);
  const query = `query ($acc: string!, $from: Date!) { viewer { accounts(filter: { accountTag: $acc }) {
    t: rumPageloadEventsAdaptiveGroups(limit: 1, filter: { date_geq: $from, requestPath_notlike: "/admin%" }) { count sum { visits } }
  } } }`;
  const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { acc: CF_ACCOUNT_ID, from } }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json()) as { data?: { viewer?: { accounts?: { t: { count: number; sum: { visits: number } }[] }[] } }; errors?: { message: string }[] };
  if (body.errors?.length) throw new Error(body.errors[0].message);
  const t = body.data?.viewer?.accounts?.[0]?.t[0];
  return t ? { visits: t.sum.visits, views: t.count } : null;
}

async function discordMembers(db: D1Database, token: string | undefined) {
  if (!token) return null;
  const row = await db.prepare("SELECT value FROM settings WHERE key = 'discord'").first<{ value: string }>();
  const { guildId } = parseDiscordSettings(row ? JSON.parse(row.value) : null);
  if (!guildId) return null;
  const res = await fetch(`https://discord.com/api/v10/guilds/${guildId}?with_counts=true`, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`discord ${res.status}`);
  return ((await res.json()) as { approximate_member_count?: number }).approximate_member_count ?? null;
}

/** Downloads = sirf ginne wale (`valid`: apne aur repeat downloads nahi). Users = band / delete ho rahe account nahi */
async function own(db: D1Database) {
  const row = await db
    .prepare(
      `SELECT (SELECT coalesce(sum(valid), 0) FROM pack_downloads WHERE day > ?1) + (SELECT coalesce(sum(valid), 0) FROM resource_downloads WHERE day > ?1) AS downloads,
              (SELECT count(*) FROM users WHERE status <> 'banned' AND delete_after IS NULL) AS users`,
    )
    .bind(statsDay(Date.now() - DAYS * 86_400_000))
    .first<{ downloads: number; users: number }>();
  return row ?? null;
}

const load = unstable_cache(
  async (): Promise<Audience> => {
    const db = await getDb();
    const env = (await getCloudflareContext({ async: true })).env as { CF_ANALYTICS_TOKEN?: string; DISCORD_BOT_TOKEN?: string };
    const quiet = <T>(name: string, p: Promise<T>) =>
      p.catch((e) => {
        console.error(`[audience] ${name}`, e instanceof Error ? e.message : e);
        return null;
      });
    const [t, o, members] = await Promise.all([quiet("traffic", traffic(env.CF_ANALYTICS_TOKEN)), quiet("own", own(db)), quiet("discord", discordMembers(db, env.DISCORD_BOT_TOKEN))]);
    return { visits: t?.visits ?? null, views: t?.views ?? null, downloads: o?.downloads ?? null, users: o?.users ?? null, discord: members };
  },
  ["audience-v1"],
  { tags: SITE_TAGS, revalidate: SITE_TTL },
);

export const getAudience = cache(load);
