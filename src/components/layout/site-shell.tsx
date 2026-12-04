import { Navbar } from "./navbar";
import { Footer } from "./footer";
import { FloatingRequest } from "./floating-request";
import { MorphLayer, PageTransition } from "./page-transition";
import { NavProgress } from "./nav-progress";
import { SiteBackground } from "./site-background";
import { SearchPalette } from "@/components/search/search-palette";
import { TiltLayer } from "@/components/ui/tilt-layer";
import { ImageLoadLayer } from "@/components/ui/image-load-layer";

/** Public-site chrome around every page (the admin panel will get its own layout later). */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteBackground />
      <NavProgress />
      <Navbar />
      <main>
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer />
      <FloatingRequest />
      <SearchPalette />
      <TiltLayer />
      <ImageLoadLayer />
      <MorphLayer />
    </>
  );
}
