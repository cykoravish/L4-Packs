import { getCatalog } from "@/db/queries/site";
import type { SearchIndex } from "@/lib/search";

// Search ka poora index ek JSON mein (palette, /search, hero search). Static + ISR: "catalog" tag badle toh naya bante hai,
// warna 6 ghante mein ek baar. Browser ise ek page session mein ek hi baar laata hai (useSearchIndex).
export const dynamic = "force-static";
export const revalidate = 21600;

export async function GET() {
  const { categories, sources, characters, packs } = await getCatalog();
  const index: SearchIndex = { categories, titles: sources.filter((s) => s.packs > 0), characters, packs };
  return Response.json(index);
}
