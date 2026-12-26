import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { parseDiscordSettings } from "@/lib/discord/settings";
import { readPremium } from "@/lib/patreon";
import { planOf } from "@/lib/premium-rules";
import { SITE_TAGS, SITE_TTL } from "@/lib/site-cache";
import { getDb } from "../d1";
import { getDownloadSettingsFresh } from "./downloads";
import { getSiteSettingsFresh } from "./site-settings";

/**
 * Public pages ki saari settings (download limits, announcement + links, Premium plan, Discord join), ek hi cache entry mein.
 *
 * Kyun ek: har cache read 1-3 "subrequests" leta hai aur Workers Free ek request mein 50 deta hai. Pehle chaar alag
 * entries thi, aur header + footer + page + 404 har ek apni apni laata tha: ~77 calls, page 500 deta tha (26 Dec).
 * React `cache()` = ek page banne mein ek hi baar. Naya public setting? Yahin jodo, nayi unstable_cache mat banao.
 */
const load = unstable_cache(
  async () => {
    const db = await getDb();
    const [downloads, site, premium, discord] = await Promise.all([
      getDownloadSettingsFresh(),
      getSiteSettingsFresh(),
      readPremium(db),
      db.prepare("SELECT value FROM settings WHERE key = 'discord'").first<{ value: string }>(),
    ]);
    let discordJoin = false;
    try {
      const d = parseDiscordSettings(discord ? JSON.parse(discord.value) : null);
      discordJoin = d.autoJoin && Boolean(d.guildId);
    } catch {}
    return { downloads, site, premium: planOf(premium), discordJoin };
  },
  ["site-config-v1"],
  { tags: SITE_TAGS, revalidate: SITE_TTL },
);

/** Sab ek saath (header / footer) */
export const getSiteConfig = cache(load);

/** Free limit, gateway: Premium, Terms, download page. Asli check downloads.ts mein taaza padhta hai */
export const getDownloadSettings = async () => (await getSiteConfig()).downloads;
/** Announcement, maintenance, social links, emails (admin → Settings) */
export const getSiteSettings = async () => (await getSiteConfig()).site;
/** Premium ke daam, fayde aur "Join" link (admin → Premium) */
export const getPremiumPlan = async () => (await getSiteConfig()).premium;
