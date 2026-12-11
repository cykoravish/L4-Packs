import type { Metadata } from "next";
import "./lab.css";
import { ConceptSwitcher } from "@/components/lab/concept-switcher";
import { ImageLoadLayer } from "@/components/ui/image-load-layer";
import { TiltLayer } from "@/components/ui/tilt-layer";

// Redesign concepts (6 Dec): chhupe hue pages, Google index na kare aur kahin link bhi nahi.
// Purana SiteShell (navbar / footer) yahan nahi lagta: har concept apna header + footer khud dikhata hai.
export const metadata: Metadata = {
  title: "Redesign concepts",
  robots: { index: false, follow: false },
};

export default function LabLayout({ children }: LayoutProps<"/lab">) {
  return (
    <>
      {children}
      <ConceptSwitcher />
      <ImageLoadLayer />
      {/* Purane poster cards ka tilt / glare / edge light (client ko pasand hai, 7 Dec) */}
      <TiltLayer />
    </>
  );
}
