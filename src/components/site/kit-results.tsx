"use client";

import type { KitItems } from "@/lib/kit-pages";
import { AudioCards } from "./audio-card";
import { PictureGallery } from "./picture-gallery";
import { TutorialGrid } from "./tutorial-grid";

/** Creator Kit ki kisi bhi list ke wahi cards jo uske apne page pe: search aur creator profile. `limit` = itne hi */
export function KitResults({ id, items, limit }: { id: keyof KitItems; items: KitItems; limit: number }) {
  if (id === "tutorials") return <TutorialGrid tutorials={items.tutorials} limit={limit} />;
  if (id === "pictures" || id === "overlays") return <PictureGallery kind={id === "pictures" ? "picture" : "overlay"} pictures={items[id]} limit={limit} />;
  const kind = id === "voice" ? "voice-line" : id;
  return <AudioCards className="sm:grid-cols-2 2xl:grid-cols-3" picks={items[id].slice(0, limit).map((item) => ({ item, kit: kind }))} />;
}
