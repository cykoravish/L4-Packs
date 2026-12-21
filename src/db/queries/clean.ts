import "server-only";
import { invalid } from "@/lib/action-error";
import { mediaKey } from "@/lib/media";

// Browser se aayi values saaf karna, har likhne wali query ke liye (invalid + text Discord bot bhi use karta hai)
export { invalid, text } from "@/lib/action-error";

/** Sirf hamare bucket ki ya TMDB / AniList / Steam ki image, koi bhi link nahi */
export function imageUrl(v: unknown) {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !mediaKey(v)) throw invalid("That image can't be used. Upload it again.");
  return v;
}

export const isUnique = (e: unknown, column: string) => String((e as Error)?.message).includes(`UNIQUE constraint failed: ${column}`);
