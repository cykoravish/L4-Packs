import { cancelUpload, startUploads, unfinishedUploads } from "@/db/queries/uploads";
import { ActionError, requireUser } from "@/lib/guard";
import { sameOrigin } from "@/lib/site-api";

/**
 * Upload shuru / aage badhana (start), cancel, aur adhoore uploads ki list. Files yahan nahi aati, unke tukde
 * /api/upload/part pe jaate hain. Server actions nahi: woh ek ke baad ek hi chalte hain.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ message: "Open this from l4packs.com." }, { status: 403 });
  try {
    const actor = await requireUser();
    const body = (await req.json().catch(() => null)) as { op?: unknown; kind?: unknown; files?: unknown; id?: unknown } | null;
    if (body?.op === "start") return Response.json({ files: await startUploads(actor, body.kind, body.files) });
    if (body?.op === "unfinished") return Response.json({ files: await unfinishedUploads(actor, body.kind) });
    if (body?.op === "cancel") {
      await cancelUpload(actor, String(body.id));
      return Response.json({ ok: true });
    }
    throw new ActionError("invalid", "Invalid request.");
  } catch (e) {
    if (e instanceof ActionError) return Response.json({ message: e.message }, { status: e.status });
    console.error("[upload]", e);
    return Response.json({ message: "Something went wrong. Try again." }, { status: 500 });
  }
}
