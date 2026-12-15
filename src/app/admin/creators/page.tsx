import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { EmptyState, MemberList } from "@/components/admin/member-list";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { listTeam } from "@/db/queries/users";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Creators" };

/** Sab creators + kaun kya upload kar sakta hai. Badalna user ke page pe hota hai. */
export default async function CreatorsPage() {
  await requireAdmin("owner");
  const creators = (await listTeam()).filter((m) => m.role === "creator");
  const pick = (
    <Link href="/admin/users" className="inline-flex h-10 items-center rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300">
      Find a user
    </Link>
  );

  return (
    <>
      <AdminHeading
        title="Creators"
        text="People who can upload. Open one to choose what they can upload."
        action={creators.length > 0 && pick}
      />
      <div className="mt-6">
        {creators.length ? (
          <MemberList members={creators} show="permissions" />
        ) : (
          <EmptyState title="No creators yet" text="Open a user, set their role to Creator and turn on what they can upload.">
            {pick}
          </EmptyState>
        )}
      </div>
    </>
  );
}
