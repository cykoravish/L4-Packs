import { Suspense } from "react";
import { UrlWatcher } from "@/components/site/use-url-state";
import { MorphLayer, PageTransition } from "./page-transition";
import { NavProgress } from "./nav-progress";
import { AudioDock } from "@/components/audio/audio-dock";
import { SearchPalette } from "@/components/site/search-palette";
import { BottomNav } from "@/components/site/bottom-nav";
import { Effects } from "@/components/site/effects";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { TiltLayer } from "@/components/ui/tilt-layer";
import { ImageLoadLayer } from "@/components/ui/image-load-layer";
import { SiteDataProvider } from "@/components/site/site-data";
import { getSiteNav } from "@/db/queries/site";
import { Announcement } from "@/components/site/announcement";
import { Maintenance } from "@/components/site/maintenance";
import { announcementLive } from "@/lib/site-settings";

/**
 * Public site ka chrome, har page ke around (admin panel ka layout baad mein alag hoga).
 * 11 Dec: naya design (Concept C). Header fixed hai: naye pages upar `pt-14` chhodte hain,
 * purane pages (abhi redesign baaki) ka apna bada top padding pehle se hai.
 */
export async function SiteShell({ children }: { children: React.ReactNode }) {
  // Categories (admin naam badal sakta hai) + kit ginti, header / footer / cards ke liye (Phase 4)
  const nav = await getSiteNav();
  // Maintenance (admin → Settings): poori public site band, admin panel (apna layout) chalta rehta hai
  if (nav.site.maintenance.on) return <Maintenance site={nav.site} />;
  return (
    <SiteDataProvider value={nav}>
      <Effects />
      <NavProgress />
      <Suspense>
        <UrlWatcher />
      </Suspense>
      <SiteHeader />
      {announcementLive(nav.site.announcement, nav.today) && <Announcement a={nav.site.announcement} />}
      <main className="site-main">
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter />
      <SearchPalette />
      {/* Music / SFX / voice lines ka player: page badlo, bajta rahe (client, 18 Dec) */}
      <AudioDock />
      <BottomNav />
      {/* Poster cards ka tilt / glare / edge light (client ko pasand hai, 7 Dec) */}
      <TiltLayer />
      <ImageLoadLayer />
      <MorphLayer />
    </SiteDataProvider>
  );
}
