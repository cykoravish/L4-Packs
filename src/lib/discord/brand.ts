// Bot ke har embed ka ek jaisa look (client, 21 Dec: "branded bot embeds"): lime patti, upar L4 logo + "L4Packs",
// neeche "l4packs.com". Next import nahi.

export const LIME = 0xc3ef2e;
export const DARK = 0x2b2d31;
const ICON = "https://l4packs.com/apple-icon.png";

export const brandAuthor = { name: "L4Packs", url: "https://l4packs.com", icon_url: ICON };
export const brandFooter = (text = "l4packs.com") => ({ text, icon_url: ICON });

export type Embed = Record<string, unknown>;

/** Embed + L4 ka author / footer / rang. `footer: false` = footer nahi (lambe panels mein) */
export function brand(e: Embed, o: { footer?: string | false; author?: boolean } = {}): Embed {
  return {
    color: LIME,
    ...(o.author !== false && { author: brandAuthor }),
    ...e,
    ...(o.footer !== false && !e.footer && { footer: brandFooter(o.footer || undefined) }),
  };
}
