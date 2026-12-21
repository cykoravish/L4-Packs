import { openBackup } from "@/db/queries/backups";
import { ActionError, isFresh, requireUser } from "@/lib/guard";

/**
 * Ek DB backup (.sql) ka download, sirf owner. File mein poora DB hai, isliye login 30 min se purana ho toh
 * Backups page pe wapas bhejte hain ("Confirm with Discord" wahan dikhta hai). Har download audit log mein.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const name = url.searchParams.get("name") ?? "";
  try {
    const actor = await requireUser();
    if (!isFresh(actor)) return Response.redirect(new URL("/admin/backups?confirm=1", url), 303);
    const obj = await openBackup(actor, name);
    if (!obj) return Response.json({ message: "Backup not found." }, { status: 404 });
    return new Response(obj.body, {
      headers: {
        "content-type": "application/sql; charset=utf-8",
        "content-length": String(obj.size),
        "content-disposition": `attachment; filename="l4packs-db-${name}"`,
        "cache-control": "private, no-store",
        "x-robots-tag": "noindex",
      },
    });
  } catch (e) {
    if (e instanceof ActionError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
