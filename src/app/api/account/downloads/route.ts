import { listHistory, listSaved } from "@/db/queries/downloads";
import { getCatalog } from "@/db/queries/site";
import type { AccountData, DownloadEntry } from "@/lib/account-data";
import { catalogIndex } from "@/lib/catalog";
import { unpackNumbers } from "@/lib/download-rules";
import { getActor } from "@/lib/guard";
import { hasClipLibrary } from "@/lib/pack-meta";
import { parseDbTime } from "@/db/types";
import { json } from "@/lib/site-api";

const kitPage: Record<string, string> = { music: "/music", sfx: "/sfx", "voice-line": "/voice-lines", picture: "/pictures", overlay: "/overlays" };
const kitName: Record<string, string> = { music: "Music", sfx: "SFX", "voice-line": "Voice line", picture: "Picture", overlay: "Overlay" };

/** Account pages: member ki download history (30 din) + saved packs. Pack ki details catalog se (site wali hi). */
export async function GET() {
  const actor = await getActor();
  if (!actor) return json({ history: [], saved: [] } satisfies AccountData, 401);
  const [rows, savedIds, catalog] = await Promise.all([listHistory(actor.id), listSaved(actor.id), getCatalog()]);
  const index = catalogIndex(catalog);

  const history: DownloadEntry[] = rows.map((r) => {
    const at = parseDbTime(r.at).toISOString();
    if (r.kind === "resource") {
      return { id: r.id, kind: "kit", at, pack: null, removed: !r.kitKind, kit: { title: r.kitTitle || kitName[r.kitKind ?? ""] || "File", kind: kitName[r.kitKind ?? ""] ?? "File", href: kitPage[r.kitKind ?? ""] ?? "/resources" } };
    }
    const pack = index.findPack(String(r.itemId)) ?? null;
    const clips = r.clipList ? (unpackNumbers(r.clipList) ?? undefined) : undefined;
    const kind = !pack ? "video" : pack.host !== "r2" ? "link" : hasClipLibrary(pack) ? (clips ? "clips" : "full-zip") : "video";
    return { id: r.id, kind, at, pack, clips, removed: !pack };
  });
  const saved = savedIds.map((id) => index.findPack(String(id))).filter((p) => !!p);
  return json({ history, saved } satisfies AccountData);
}
