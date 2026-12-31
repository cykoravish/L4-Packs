import { waitingCounts } from "@/db/queries/admin";
import { ActionError, requireUser } from "@/lib/guard";

/** Sidebar ki ginti (admin-shell.tsx). Har koi sirf woh ginti paata hai jo uski permission mein hai. */
export async function GET() {
  try {
    return Response.json(await waitingCounts(await requireUser()), { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    if (e instanceof ActionError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
