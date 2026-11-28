import type { Metadata } from "next";
import { TitleGrid } from "@/components/browse/title-grid";
import { newThisWeek, sources } from "@/lib/mock-data";

export const metadata: Metadata = {
  title: "New this week",
  description: "Fresh scenepacks and clip packs added to L4PACKS this week.",
};

export default function NewPage() {
  // This week's drops first, then everything else newest-release first
  const fresh = new Set(newThisWeek.map((s) => s.slug));
  const rest = sources.filter((s) => !fresh.has(s.slug)).sort((a, b) => b.year - a.year);

  return (
    <div className="pt-28 sm:pt-32">
      <TitleGrid
        title="New this week"
        description="Fresh drops and titles we're still adding to. Check back often — new packs land every week."
        sources={[...newThisWeek, ...rest]}
        searchPlaceholder="Search new titles…"
        showCategory
      />
    </div>
  );
}
