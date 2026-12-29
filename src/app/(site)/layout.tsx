import type { Viewport } from "next";
import { SiteShell } from "@/components/layout/site-shell";

// cover: iPhone pe env(safe-area-inset-*) ki asli value mile (bottom nav home indicator ke upar rahe)
export const viewport: Viewport = { viewportFit: "cover" };

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return <SiteShell>{children}</SiteShell>;
}
