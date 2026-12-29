import type { MetadataRoute } from "next";
import { getCatalog, getKit, listPersonSlugs } from "@/db/queries/site";
import { kitPages, sfxFolders } from "@/lib/kit-pages";
import { SITE_URL } from "@/lib/seo";

// Google ke liye saare public pages: fixed pages + categories + titles + packs + creators + cast. Ghante mein ek baar naya,
// admin change pe turant ("catalog" tag). Account / admin / download pages nahi (noindex hain).
export const revalidate = 21600;

const fixed = ["/", "/trending", "/new", "/packs", "/request", "/resources", "/creators", "/premium", "/support", "/advertise", "/about", "/contact", "/terms", "/privacy", "/dmca", "/refunds", "/delivery"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ categories, sources, packs, creators }, kit, people] = await Promise.all([getCatalog(), getKit(), listPersonSlugs()]);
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
    ...sfxFolders(kit).filter((f) => f.count).map((f) => ({ url: url(`/sfx/${f.id}`) })),
    ...categories.filter((c) => c.titles > 0).map((c) => ({ url: url(c.href) })),
    ...sources.filter((s) => s.packs > 0).map((s) => ({ url: url(`/source/${s.slug}`), lastModified: at(newest.get(s.slug)) })),
    ...packs.map((p) => ({ url: url(`/pack/${p.id}`), lastModified: at(p.published) })),
    ...creators.map((c) => ({ url: url(`/creators/${c.slug}`), lastModified: at(newest.get(`c:${c.slug}`)) })),
    ...people.map((slug) => ({ url: url(`/people/${slug}`) })),
  ];
}
