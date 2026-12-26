import type { MetadataRoute } from "next";
import { getCatalog } from "@/db/queries/site";
import { kitPages } from "@/lib/kit-pages";
import { SITE_URL } from "@/lib/seo";

// Google ke liye saare public pages: fixed pages + categories + titles + packs + creators. Ghante mein ek baar naya,
// admin change pe turant ("catalog" tag). Account / admin / download pages nahi (noindex hain).
export const revalidate = 21600;

const fixed = ["/", "/trending", "/new", "/packs", "/request", "/resources", "/creators", "/premium", "/support", "/advertise", "/about", "/contact", "/terms", "/privacy", "/dmca", "/refunds", "/delivery"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { categories, sources, packs, creators } = await getCatalog();
  const url = (path: string) => `${SITE_URL}${path === "/" ? "" : path}`;
  // Title / creator ka "last modified" = uska sabse naya pack
  const newest = new Map<string, number>();
  for (const p of packs) {
    if (!newest.has(p.sourceSlug)) newest.set(p.sourceSlug, p.published);
    if (p.creatorSlug && !newest.has(`c:${p.creatorSlug}`)) newest.set(`c:${p.creatorSlug}`, p.published);
  }
  const at = (ms: number | undefined) => (ms ? new Date(ms) : undefined);

  return [
    ...fixed.map((path) => ({ url: url(path) })),
    ...kitPages.map((k) => ({ url: url(k.href) })),
    ...categories.filter((c) => c.titles > 0).map((c) => ({ url: url(c.href) })),
    ...sources.filter((s) => s.packs > 0).map((s) => ({ url: url(`/source/${s.slug}`), lastModified: at(newest.get(s.slug)) })),
    ...packs.map((p) => ({ url: url(`/pack/${p.id}`), lastModified: at(p.published) })),
    ...creators.map((c) => ({ url: url(`/creators/${c.slug}`), lastModified: at(newest.get(`c:${c.slug}`)) })),
  ];
}
