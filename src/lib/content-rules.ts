/** All content (admin) aur homepage ke featured. Browser aur server dono ke liye; asli rok db/queries/{content,featured}.ts */

export type ContentView = "live" | "hidden" | "trash";
export const contentViews: Record<ContentView, string> = { live: "On the site", hidden: "Hidden", trash: "Trash" };

export const contentSorts = { new: "Newest first", old: "Oldest first", size: "Largest first", name: "Name A to Z" } as const;
export type ContentSort = keyof typeof contentSorts;
export const isContentSort = (v: unknown): v is ContentSort => typeof v === "string" && Object.hasOwn(contentSorts, v);

export type FeaturedSlot = "spotlight" | "library";
export const featuredSlots = {
  spotlight: { label: "Spotlight", text: "The big cards at the top of the homepage. Pick up to 8 characters.", max: 8, add: "Add a character", placeholder: "Search a character" },
  library: { label: "Library", text: "These titles come first in their category on the homepage. Pick up to 24.", max: 24, add: "Add a title", placeholder: "Search a title" },
} as const satisfies Record<FeaturedSlot, { label: string; text: string; max: number; add: string; placeholder: string }>;
export const isFeaturedSlot = (v: unknown): v is FeaturedSlot => v === "spotlight" || v === "library";

/** `id`: character (spotlight) ya title (library). `note`: kuch theek nahi, jaise title chhupa hua hai */
export type FeaturedItem = { id: number; title: string; sub: string; image: string | null; note: string | null };
