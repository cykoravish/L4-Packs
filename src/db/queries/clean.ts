import "server-only";
import { ActionError } from "@/lib/guard";
import { mediaKey } from "@/lib/media";

// Browser se aayi values saaf karna, har likhne wali query ke liye

export const invalid = (message: string) => new ActionError("invalid", message);

/** String hi ho, trim, lambai check */
export function text(v: unknown, name: string, max: number, required = true) {
  const t = typeof v === "string" ? v.trim().replace(/[ \t]+/g, " ") : "";
  if (required && !t) throw invalid(`${name} is missing.`);
  if (t.length > max) throw invalid(`${name} is too long (max ${max} characters).`);
  return t;
}

/** Sirf hamare bucket ki ya TMDB / AniList / Steam ki image, koi bhi link nahi */
export function imageUrl(v: unknown) {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !mediaKey(v)) throw invalid("That image can't be used. Upload it again.");
  return v;
}

export const isUnique = (e: unknown, column: string) => String((e as Error)?.message).includes(`UNIQUE constraint failed: ${column}`);
