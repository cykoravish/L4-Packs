import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { waitingCounts } from "@/db/queries/admin";
import { adminNav } from "@/lib/admin-nav";
import { requireAdmin } from "@/lib/guard";

// Search engines se bahar
export const metadata: Metadata = {
  title: { default: "Admin panel", template: "%s · L4 Admin" },
  robots: { index: false, follow: false },
};

/**
 * /admin ka frame. Yahan ka check sirf frame ke liye hai: ek admin page se doosre pe jaane pe layout
 * dobara nahi chalta, isliye HAR page bhi requireAdmin(...) se shuru hota hai.
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const actor = await requireAdmin();
  return (
    <AdminShell nav={adminNav(actor)} role={actor.role} waiting={await waitingCounts(actor).catch(() => ({}))}>
      {children}
    </AdminShell>
  );
}
