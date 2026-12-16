import { uploadSections } from "@/lib/admin-nav";
import type { Access } from "@/lib/permissions";
import { FilterChips } from "./list-controls";

/** Upload pages ke beech switch. Sirf wahi jo yeh banda upload kar sakta hai; ek hi ho toh kuch nahi. */
export function UploadTabs({ actor, current }: { actor: Access; current: string }) {
  const sections = uploadSections(actor);
  if (sections.length < 2) return null;
  return (
    <div className="mt-5">
      <FilterChips label="What to upload" items={sections.map((s) => ({ label: s.label, href: s.href, on: s.key === current }))} />
    </div>
  );
}
