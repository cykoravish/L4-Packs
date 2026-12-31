"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Eye, EyeOff, LoaderCircle, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { restore, show } from "@/app/admin/content/actions";
import type { ContentRow } from "@/db/queries/content";
import type { ActionResult } from "@/lib/admin-action";
import type { ContentView } from "@/lib/content-rules";
import { cn } from "@/lib/utils";
import { AdminLink as Link } from "./admin-link";
import { HideDialog, PurgeDialog, ShowTwiceDialog } from "./content-dialogs";
import { DeleteDialog } from "./review-dialogs";
import { SelectAll, SelectionBar, SelectRow, useSelection, type BarAction } from "./row-selection";
import { rowFacts, StatusTag, UploadLead } from "./upload-row";
import { DoneNote } from "./user-controls";

type Dialog = { kind: "hide" | "delete" | "purge" | "twice"; rows: ContentRow[] } | null;
const icon = "grid size-10 place-items-center rounded-xl bg-white/[0.05] text-white/65 transition-colors hover:bg-white/[0.1] hover:text-white disabled:opacity-50";

/** All content ki list. Staff: chhupa / dikha sakta hai. Owner: edit, delete, trash bhi. */
export function ContentList({ rows, view, owner }: { rows: ContentRow[]; view: ContentView; owner: boolean }) {
  const router = useRouter();
  const pick = useSelection(rows);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const refs = (list: ContentRow[]) => list.map((r) => r.ref);
  const open = (kind: NonNullable<Dialog>["kind"], list: ContentRow[]) => {
    setNote(null);
    setDialog({ kind, rows: list });
  };
  const finished = (text: string) => {
    setNote({ text });
    pick.clear();
  };

  /** Dikhana / wapas laana: koi nuksan nahi, isliye poochhte nahi */
  async function run(key: string, list: ContentRow[], action: (refs: string[]) => Promise<ActionResult>) {
    if (busy) return;
    setBusy(key);
    setNote(null);
    const r = await action(refs(list)).catch(() => null);
    setBusy(null);
    if (r?.ok) finished(r.message);
    else if (r?.code === "duplicate" && owner) return setDialog({ kind: "twice", rows: list });
    else setNote({ text: r?.message ?? "Couldn't reach the server. Try again.", error: true });
    startRefresh(() => router.refresh());
  }

  const picked = pick.picked;
  const actions: BarAction[] =
    view === "trash"
      ? [
          { label: "Delete for good", tone: "danger", onClick: () => open("purge", picked) },
          { label: "Restore", tone: "main", onClick: () => run("bar", picked, restore) },
        ]
      : [
          ...(owner ? [{ label: "Delete", tone: "quiet" as const, onClick: () => open("delete", picked) }] : []),
          view === "live"
            ? { label: "Hide", tone: "line", onClick: () => open("hide", picked) }
            : { label: "Show on the site", tone: "main", onClick: () => run("bar", picked, show) },
        ];

  return (
    <div className="mt-4">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <SelectAll all={pick.all} onToggle={pick.toggleAll} />
        {note?.error ? (
          <p role="alert" className="text-[13px] text-rose-200">
            {note.text}
          </p>
        ) : (
          <DoneNote text={note?.text ?? null} />
        )}
      </div>

      <ul className={cn("mt-2 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] transition-opacity", refreshing && "opacity-60")}>
        {rows.map((r) => (
          <li key={r.ref} className={cn("flex items-center gap-3 px-4 py-3 transition-colors", pick.has(r.ref) ? "bg-accent-400/[0.05]" : "hover:bg-white/[0.02]")}>
            <SelectRow title={r.title} checked={pick.has(r.ref)} onToggle={() => pick.toggle(r.ref)} />
            <UploadLead row={r} />
            <Link href={`/admin/content/${r.ref}`} className="group min-w-0 flex-1 py-0.5 xl:grid xl:grid-cols-[minmax(0,1fr)_200px] xl:items-center xl:gap-x-6">
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-[14px] font-medium text-white">
                  <span className="truncate underline-offset-2 group-hover:underline">{r.title}</span>
                  <ChevronRight className="size-4 shrink-0 text-white/35" />
                </span>
                <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-white/55">{rowFacts(r)}</span>
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-white/45 xl:mt-0 xl:justify-end xl:text-right">
                {view === "trash" && <StatusTag status={r.status} />}
                {r.by}, {view === "trash" ? `deleted ${r.deleted}` : r.when}
              </span>
            </Link>
            <span className="flex shrink-0 gap-1.5 max-sm:flex-col">
              {view === "trash" ? (
                <button type="button" aria-label={`Restore ${r.title}`} title="Restore" disabled={busy !== null} onClick={() => run(r.ref, [r], restore)} className={icon}>
                  {busy === r.ref ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
                </button>
              ) : (
                <>
                  {view === "live" ? (
                    <button type="button" aria-label={`Hide ${r.title}`} title="Hide" disabled={busy !== null} onClick={() => open("hide", [r])} className={icon}>
                      <EyeOff className="size-4" />
                    </button>
                  ) : (
                    <button type="button" aria-label={`Show ${r.title}`} title="Show on the site" disabled={busy !== null} onClick={() => run(r.ref, [r], show)} className={icon}>
                      {busy === r.ref ? <LoaderCircle className="size-4 animate-spin" /> : <Eye className="size-4" />}
                    </button>
                  )}
                  {owner && (
                    <Link href={`/admin/uploads/${r.ref}?from=content`} aria-label={`Edit ${r.title}`} title="Edit" className={icon}>
                      <Pencil className="size-4" />
                    </Link>
                  )}
                </>
              )}
              {owner && (
                <button
                  type="button"
                  aria-label={view === "trash" ? `Delete ${r.title} for good` : `Delete ${r.title}`}
                  title={view === "trash" ? "Delete for good" : "Delete"}
                  disabled={busy !== null}
                  onClick={() => open(view === "trash" ? "purge" : "delete", [r])}
                  className={cn(icon, "hover:bg-rose-400/15 hover:text-rose-200", view !== "trash" && "max-sm:hidden")}
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>

      <SelectionBar count={picked.length} actions={actions} busy={busy !== null} />

      {dialog?.kind === "hide" && <HideDialog refs={refs(dialog.rows)} name={dialog.rows[0].title} onClose={() => setDialog(null)} onDone={finished} />}
      {dialog?.kind === "twice" && <ShowTwiceDialog refs={refs(dialog.rows)} name={dialog.rows[0].title} onClose={() => setDialog(null)} onDone={finished} />}
      {dialog?.kind === "purge" && <PurgeDialog refs={refs(dialog.rows)} name={dialog.rows[0].title} onClose={() => setDialog(null)} onDone={finished} />}
      {dialog?.kind === "delete" && <DeleteDialog picks={dialog.rows} name={dialog.rows[0].title} onClose={() => setDialog(null)} onDone={finished} />}
    </div>
  );
}
