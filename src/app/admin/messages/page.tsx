import type { Metadata } from "next";
import { AdminHeading } from "@/components/admin/admin-bits";
import { FilterChips, listHref, Pager, parsePage } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { MessageList } from "@/components/admin/message-list";
import { listMessages, MESSAGES_PER_PAGE } from "@/db/queries/messages";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = { title: "Messages" };

const PATH = "/admin/messages";

/** Contact aur Advertise page ke forms se aaye messages */
export default async function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  const actor = await requireAdmin("owner");
  const params = await searchParams;
  const status = params.status === "done" ? "done" : "new";
  const page = parsePage(params.page);
  const { items, counts } = await listMessages(actor, { status, page });

  return (
    <>
      <AdminHeading title="Messages" text="Sent from the contact and advertise forms. A copy goes to your Gmail, and you can reply from there." />
      <div className="mt-6">
        <FilterChips
          label="Filter messages"
          items={[
            { label: "New", href: PATH, on: status === "new", count: counts.new },
            { label: "Done", href: listHref(PATH, { status: "done" }), on: status === "done", count: counts.done },
          ]}
        />
      </div>
      <div className="mt-5">
        {items.length ? (
          <MessageList items={items} />
        ) : status === "new" ? (
          <EmptyState title="No new messages" text="When someone writes to you from the site, it shows up here." />
        ) : (
          <EmptyState title="Nothing here yet" text="Messages you mark as done move here." />
        )}
      </div>
      <Pager page={page} pages={Math.ceil(counts[status] / MESSAGES_PER_PAGE)} href={(p) => listHref(PATH, { status: status === "done" ? "done" : null, page: p > 1 ? p : null })} />
    </>
  );
}
