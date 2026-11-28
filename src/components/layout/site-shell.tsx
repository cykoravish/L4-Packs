import { Navbar } from "./navbar";
import { Footer } from "./footer";
import { FloatingRequest } from "./floating-request";
import { SearchPalette } from "@/components/search/search-palette";

/** Public-site chrome around every page (the admin panel will get its own layout later). */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main>{children}</main>
      <Footer />
      <FloatingRequest />
      <SearchPalette />
    </>
  );
}
