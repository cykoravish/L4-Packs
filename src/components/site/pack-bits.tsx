import Image from "next/image";
import type { Pack } from "@/lib/mock-data";
import { packKindLabel } from "@/lib/pack-meta";
import { cn } from "@/lib/utils";

// Source page ki list aur preview popup dono ke shared types / helpers
// (alag file taaki dono ek doosre ko import na karein)

/** Server se: pack + kitne ghante pehle aaya (sort ke liye; mock-data client bundle mein na aaye) */
export type ListPack = Pack & { hours: number };
export type CharacterHead = {
  name: string;
  slug: string;
  image: string | null;
  count: number;
};
export type DownloadState = { id: string; done: boolean } | null;

/** Mock packs ek hi backdrop share karte hain: crop badal ke list copy-paste jaisi na lage */
const crops = ["50% 40%", "20% 30%", "80% 50%", "35% 70%", "65% 25%", "10% 60%"];
export const cropFor = (id: string) => crops[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % crops.length];
export const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
/**
 * Row ka title: "S2 EP4 · Parallel scenepack", "S1 · Clip pack".
 * Season na ho (film): normal scenepack = "Full scenepack", baaki apna type ("Fight scenes scenepack").
 */
export function rowTitle(p: Pack) {
  if (p.season) return `${p.season} · ${packKindLabel(p)}`;
  return p.type === "scenepack" && (p.scenepackType ?? "normal") === "normal" ? "Full scenepack" : packKindLabel(p);
}

/** Character ki gol photo; asli portrait na ho toh lime monogram */
export function Avatar({ name, image, className }: { name: string; image: string | null; className?: string }) {
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-[linear-gradient(160deg,rgb(195_239_46/0.22),rgb(255_255_255/0.04))] ring-1 ring-white/10",
        className,
      )}
    >
      {image ? (
        <Image src={image} alt="" fill sizes="64px" className="object-cover object-top" />
      ) : (
        <span className="font-display text-[0.8em] font-extrabold tracking-[-0.04em] text-accent-200">{initials(name)}</span>
      )}
    </span>
  );
}
