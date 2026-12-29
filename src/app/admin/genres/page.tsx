import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { GenreList } from "@/components/admin/genre-list";
import { listAllKitGroups } from "@/db/queries/kit";
import { requireAdmin } from "@/lib/guard";
import type { GroupKind } from "@/lib/kit-rules";

export const metadata: Metadata = { title: "Genres & folders" };

const lists: [GroupKind, string][] = [
  ["music", "Music genres"],
  ["sfx", "SFX folders"],
  ["picture", "Picture categories"],
  ["overlay", "Overlay categories"],
  ["tutorial", "Tutorial apps"],
  ["topic", "Tutorial topics"],
];

/** Creator Kit ki saari lists ek jagah: naam theek karo ya naya jodo (client §12) */
export default async function GenresPage() {
  const groups = await listAllKitGroups(await requireAdmin("content.manage"));
  return (
    <>
      <AdminHeading title="Genres & folders" text="Fix a spelling mistake or add a new name. Renaming keeps every file where it is." />
      <div className="mt-6 grid grid-cols-1 items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {lists.map(([kind, title]) => (
          <GenreList key={kind} kind={kind} title={title} items={groups.filter((g) => g.kind === kind)} />
        ))}
      </div>
    </>
  );
}
