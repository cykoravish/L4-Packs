"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle, Pencil, RotateCcw, Star } from "lucide-react";
import { restore, setSpotlight, show } from "@/app/admin/content/actions";
import { primaryBtn } from "@/components/site/button-styles";
import type { ActionResult } from "@/lib/admin-action";
import type { ContentView } from "@/lib/content-rules";
import { cn } from "@/lib/utils";
import { AdminLink as Link } from "./admin-link";
import { HideDialog, PurgeDialog, ShowTwiceDialog } from "./content-dialogs";
import { DeleteDialog } from "./review-dialogs";
import { DoneNote } from "./user-controls";

type Props = { refId: string; title: string; view: ContentView; owner: boolean; spotlight: { id: number; name: string; on: boolean } | null };
const line = "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/12 px-3 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50";

/** Ek cheez ke saare kaam: chhupao / dikhao, edit, homepage spotlight, trash, wapas, hamesha ke liye delete */
export function ContentPanel({ refId, title, view, owner, spotlight }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"hide" | "twice" | "delete" | "purge" | null>(null);

  async function run(key: string, action: () => Promise<ActionResult>) {
    setBusy(key);
    setError(null);
    setDone(null);
    const r = await action().catch(() => null);
    setBusy(null);
    if (r?.ok) {
      setDone(r.message);
      return router.refresh();
    }
    if (r?.code === "duplicate" && owner) return setDialog("twice");
    setError(r?.message ?? "Couldn't reach the server. Check your connection and try again.");
  }
  const spin = (key: string, icon: React.ReactNode) => (busy === key ? <LoaderCircle className="size-4 animate-spin" /> : icon);
  const close = () => setDialog(null);
  const leave = (to: string) => () => router.replace(to);

  return (
    <div className="space-y-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
      {view === "trash" ? (
        <button type="button" disabled={busy !== null} onClick={() => run("restore", () => restore([refId]))} className={cn(primaryBtn, "h-11 w-full")}>
          {spin("restore", <RotateCcw className="size-4" />)} Restore
        </button>
      ) : (
        <>
          {view === "hidden" && (
            <button type="button" disabled={busy !== null} onClick={() => run("show", () => show([refId]))} className={cn(primaryBtn, "h-11 w-full")}>
              {spin("show", <Eye className="size-4" />)} Show on the site
            </button>
          )}
          {owner && (
            <Link href={`/admin/uploads/${refId}?from=content`} className={line}>
              <Pencil className="size-3.5" /> Edit
            </Link>
          )}
          {view === "live" && (
            <button type="button" disabled={busy !== null} onClick={() => setDialog("hide")} className={line}>
              <EyeOff className="size-4" /> Hide
            </button>
          )}
          {spotlight && (view === "live" || spotlight.on) && (
            <button type="button" disabled={busy !== null} onClick={() => run("star", () => setSpotlight(spotlight.id, !spotlight.on))} className={cn(line, "h-auto min-h-11 py-2")}>
              {spin("star", <Star className={cn("size-4 shrink-0", spotlight.on && "fill-accent-400 text-accent-400")} />)}
              <span className="min-w-0 wrap-anywhere">{spotlight.on ? `Remove ${spotlight.name} from the homepage` : `Feature ${spotlight.name} on the homepage`}</span>
            </button>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-rose-400/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-rose-200">
          {error}
        </p>
      )}
      <DoneNote text={done} />
      {owner && (
        <button type="button" disabled={busy !== null} onClick={() => setDialog(view === "trash" ? "purge" : "delete")} className="h-9 w-full rounded-xl text-[13px] text-white/50 transition-colors hover:text-rose-200 disabled:opacity-50">
          {view === "trash" ? "Delete for good" : "Delete"}
        </button>
      )}
      {dialog === "hide" && <HideDialog refs={[refId]} name={title} onClose={close} onDone={setDone} />}
      {dialog === "twice" && <ShowTwiceDialog refs={[refId]} name={title} onClose={close} onDone={setDone} />}
      {dialog === "delete" && <DeleteDialog picks={[{ ref: refId, version: "" }]} name={title} refresh={false} onClose={close} onDone={leave("/admin/content")} />}
      {dialog === "purge" && <PurgeDialog refs={[refId]} name={title} refresh={false} onClose={close} onDone={leave("/admin/content?view=trash")} />}
    </div>
  );
}
