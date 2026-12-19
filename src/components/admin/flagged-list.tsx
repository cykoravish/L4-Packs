"use client";

import { useState } from "react";
import { BadgeCheck, Ban, Network } from "lucide-react";
import { review } from "@/app/admin/creators/flagged/actions";
import type { FlaggedGroup } from "@/db/queries/flagged";
import { formatDay, formatTime } from "@/lib/utils";
import { AdminLink as Link } from "./admin-link";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

const button = "flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white";
const many = (n: number, one: string) => (n === 1 ? `1 ${one}` : `${n} ${one}s`);

/** Har group = ek upload, ek network, ek din. Owner gine ya na gine; dono confirm popup se. */
export function FlaggedList({ groups }: { groups: FlaggedGroup[] }) {
  const [open, setOpen] = useState<{ group: FlaggedGroup; count: boolean } | null>(null);
  const [note, setNote] = useState<string | null>(null);

  return (
    <>
      <DoneNote text={note} />
      <ul className="mt-3 space-y-3">
        {groups.map((g) => (
          <li key={`${g.key.kind}-${g.key.id}-${g.key.ip}-${g.key.day}`} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="min-w-0 text-[14.5px] font-semibold wrap-anywhere">
                {g.href ? (
                  <Link href={g.href} className="hover:underline">
                    {g.title}
                  </Link>
                ) : (
                  g.title
                )}
              </h2>
              <time dateTime={g.at} className="text-[12.5px] text-white/50">
                {formatDay(g.at)}, {formatTime(g.at)}
              </time>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-white/60">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-300/10 px-2 py-0.5 text-[12px] text-amber-100">
                <Network className="size-3.5" /> {g.network}
              </span>
              {many(g.flagged, "flagged download")}, {g.counted} already counted from this network that day
              {g.creator && <span>· Upload by {g.creator}</span>}
            </p>
            <p className="mt-3 text-[13px] leading-relaxed wrap-anywhere text-white/75">
              <span className="text-white/45">Accounts: </span>
              {g.names.join(", ")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => setOpen({ group: g, count: true })} className={button}>
                <BadgeCheck className="size-4" /> Count them
              </button>
              <button type="button" onClick={() => setOpen({ group: g, count: false })} className={button}>
                <Ban className="size-4" /> Don&apos;t count
              </button>
            </div>
          </li>
        ))}
      </ul>
      {open && (
        <ConfirmDialog
          title={open.count ? "Count these downloads?" : "Leave these downloads out?"}
          confirmLabel={open.count ? "Count them" : "Don't count"}
          danger={!open.count}
          action={() => review(open.group.key, open.count)}
          onClose={() => setOpen(null)}
          onDone={setNote}
        >
          <p>
            {open.count
              ? `${many(open.group.flagged, "download")} of ${open.group.title} become valid and count for the creator. Use this when the network is shared for real, like a college or a café.`
              : `${many(open.group.flagged, "download")} of ${open.group.title} stay counted as downloads, but not as valid ones. Use this when they look like fake accounts.`}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
