import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { GenreList } from "@/components/admin/genre-list";
import { listAllKitGroups } from "@/db/queries/kit";
import { requireAdmin } from "@/lib/guard";
import type { GroupKind } from "@/lib/kit-rules";
import { isOwner } from "@/lib/permissions";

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
  const actor = await requireAdmin("content.manage");
  const groups = await listAllKitGroups(actor);
  return (
    <>
      <AdminHeading title="Genres & folders" text="Rename, add or delete the names your files are sorted by. Files are never deleted here." />
      <div className="mt-6 grid grid-flow-row-dense grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {lists.map(([kind, title]) => (
          <GenreList key={kind} kind={kind} title={title} items={groups.filter((g) => g.kind === kind)} canDelete={isOwner(actor)} />
        ))}
      </div>
    </>
  );
}
