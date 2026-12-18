import { cn } from "@/lib/utils";

// PosterCard "use client" hai (category context se); yeh do cheezein server components bhi use karte hain, isliye alag file.

/** `sizes` for every 2:3 card — matches --poster-w in globals.css */
export const POSTER_SIZES = "(min-width: 1920px) 252px, (min-width: 1280px) 220px, (min-width: 768px) 180px, 140px";

/**
 * 2:3 cards (PosterCard + PackCard) ka common frame. Hover motion zyadatar globals.css mein hai
 * (`.poster-frame`, `.poster-img`, `.poster-edge`, `.poster-glare`): frame uthta aur pointer ki taraf
 * jhukta hai, image ulti disha mein khiskti hai (depth), aur border pe lime roshni pointer ke saath chalti hai.
 */
export const posterFrameClass = (group: "card" | "pack") =>
  cn(
    "poster-frame img-skeleton relative aspect-[2/3] overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.08]",
    group === "card"
      ? "group-active/card:scale-[0.98] group-focus-visible/card:ring-2 group-focus-visible/card:ring-accent-400"
      : "group-active/pack:scale-[0.98] group-focus-visible/pack:ring-2 group-focus-visible/pack:ring-accent-400",
  );

