import { CfBackground } from "@/components/lab/c/cf";
import { PageTransition } from "@/components/layout/page-transition";
import { NavProgress } from "@/components/layout/nav-progress";

// Concept C ke saare pages: ek hi fixed background (glows + beams + dots + grain),
// upar patli progress bar, aur page badalne pe smooth transition (header apni jagah rehta hai).
export default function ConceptCLayout({ children }: LayoutProps<"/lab/c">) {
  return (
    <>
      <CfBackground />
      <NavProgress />
      <PageTransition>{children}</PageTransition>
    </>
  );
}
