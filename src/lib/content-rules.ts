/** All content (admin) aur homepage ke featured. Browser aur server dono ke liye; asli rok db/queries/{content,featured}.ts */

export type ContentView = "live" | "hidden" | "trash";
export const contentViews: Record<ContentView, string> = { live: "On the site", hidden: "Hidden", trash: "Trash" };

export const contentSorts = { new: "Newest first", old: "Oldest first", size: "Largest first", name: "Name A to Z" } as const;
export type ContentSort = keyof typeof contentSorts;
export const isContentSort = (v: unknown): v is ContentSort => typeof v === "string" && Object.hasOwn(contentSorts, v);

/** Homepage ke chune titles: DB mein `featured` table, slot 'library'. (Purana 'spotlight' slot, characters wala, 29 Dec ko band) */
export const MAX_FEATURED = 24;

/** `note`: kuch theek nahi, jaise title chhupa hua hai */
export type FeaturedItem = { id: number; title: string; sub: string; image: string | null; note: string | null };
