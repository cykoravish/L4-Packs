import Image from "next/image";
import type { Pack } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Source page ki list aur preview popup dono ke shared types / helpers
// (alag file taaki dono ek doosre ko import na karein)

/** Server se: pack + kitne ghante pehle aaya (sort ke liye, render ke waqt ka) */
export type ListPack = Pack & { hours: number };
export type CharacterHead = {
  name: string;
  slug: string;
  image: string | null;
  count: number;
};

/** Mock packs ek hi backdrop share karte hain: crop badal ke list copy-paste jaisi na lage */
const crops = ["50% 40%", "20% 30%", "80% 50%", "35% 70%", "65% 25%", "10% 60%"];
export const cropFor = (id: string) => crops[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % crops.length];
export const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
/** Pack ka poora naam: "Denji - ScenePack · S1 EP2". Season uploader ne naam mein khud likha ho toh dobara nahi */
export const rowTitle = (p: Pick<Pack, "title" | "season">) => (p.season && !p.title.toLowerCase().includes(p.season.toLowerCase()) ? `${p.title} · ${p.season}` : p.title);

/** Character / actor ki chaukor photo (client, 27 Dec: chhote gol chehre nahi); photo na ho toh lime monogram */
export function Portrait({ name, image, sizes = "64px", className }: { name: string; image: string | null; sizes?: string; className?: string }) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-[linear-gradient(160deg,rgb(195_239_46/0.22),rgb(255_255_255/0.04))] ring-1 ring-white/10",
        className,
      )}
    >
      {/* Bahar ki photo (TMDB) kisi ke internet pe na khule toh neeche se naam ke akshar dikhein */}
      {(!image || image.startsWith("https://")) && <span className="font-display text-[0.8em] font-extrabold tracking-[-0.04em] text-accent-200">{initials(name)}</span>}
      {image && <Image src={image} alt="" fill sizes={sizes} className="object-cover object-[50%_15%]" />}
    </span>
  );
}
