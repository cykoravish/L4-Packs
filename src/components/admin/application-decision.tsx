"use client";

import { useState } from "react";
import { approve, reject } from "@/app/admin/applications/actions";
import { REASON_MAX } from "@/lib/application-rules";
import { packPermissions, permissionLabels, resourcePermissions, staffPermissions, trustPermissions, uploadPermissions, type Permission, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { PermissionGroup } from "./access-editor";
import { Panel } from "./admin-bits";
import { ConfirmDialog } from "./confirm-dialog";
import { field } from "./form-steps";
import { DoneNote } from "./user-controls";

const quickReasons = [
  "The sample quality isn't high enough yet.",
  "The sample link doesn't open.",
  "We need more of your work to decide.",
  "We have enough creators for this right now.",
];

type Props = {
  id: number;
  name: string;
  role: Role;
  /** Jo pehle se hai: dobara on karne ki zarurat nahi, hatta bhi nahi */
  has: readonly Permission[];
  suggested: readonly Permission[];
  fresh: boolean;
  /** Moderator application: upload ki jagah staff permissions, role Staff banta hai */
  moderator?: boolean;
};

const modReasons = ["We need moderators who are active more often.", "We'd like to see you active in the server a bit longer first.", "We have enough moderators right now."];

/**
 * Approve / reject (sirf owner). Jo maanga tha woh pehle se on hota hai; owner kam / zyada kar sakta hai
 * (client spec §3: "select the actual upload permissions granted"). Baad mein aur dena ho: Users → us bande ka page.
 */
export function ApplicationDecision({ id, name, role, has, suggested, fresh, moderator = false }: Props) {
  const [draft, setDraft] = useState<readonly Permission[]>(suggested.filter((p) => !has.includes(p)));
  const [open, setOpen] = useState<"approve" | "reject" | null>(null);
  const [reason, setReason] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const set = (list: readonly Permission[], on: boolean) => setDraft((d) => [...d.filter((p) => !list.includes(p)), ...(on ? list.filter((p) => !has.includes(p)) : [])]);
  const onAll = [...has, ...draft];
  const hidden = (labels: Record<string, string>) => Object.fromEntries(Object.entries(labels).filter(([p]) => !has.includes(p as Permission)));
  const packs = hidden(packPermissions);
  const kit = hidden(resourcePermissions);
  const staff = hidden(staffPermissions);
  const trust = hidden(trustPermissions);
  // "Bina approval" akela kisi kaam ka nahi: kam se kam ek upload permission (server bhi yahi dekhta hai)
  const enough = moderator ? draft.length > 0 : onAll.some((p) => p in uploadPermissions) && draft.length > 0;
  const reasons = moderator ? modReasons : quickReasons;

  return (
    <Panel
      title="Your decision"
      text={
        moderator
          ? "They become Staff with what you turn on here. \"Discord moderation\" gives the Moderator role and the staff commands in Discord."
          : "What you turn on here is what they can upload. Uploads wait for your approval unless you turn on \"Publish without approval\"."
      }
    >
      {has.length > 0 && (
        <p className="mb-4 rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-[12.5px] text-white/65">
          They already have: {permissionLabels(has).join(", ")}
        </p>
      )}
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        {moderator ? (
          Object.keys(staff).length > 0 && <PermissionGroup title="Staff" labels={staff} on={onAll} set={set} />
        ) : (
          <>
            {Object.keys(packs).length > 0 && <PermissionGroup title="ScenePacks, Clip Packs and Intros" labels={packs} on={onAll} set={set} all />}
            {Object.keys(kit).length > 0 && <PermissionGroup title="Creator Kit" labels={kit} on={onAll} set={set} />}
            {Object.keys(trust).length > 0 && <PermissionGroup title="Uploading" labels={trust} on={onAll} set={set} />}
          </>
        )}
      </div>

      <div className="mt-5 flex min-h-10 flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
        <button
          type="button"
          disabled={!enough || !fresh}
          onClick={() => setOpen("approve")}
          className="h-10 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300 disabled:cursor-not-allowed disabled:bg-white/[0.07] disabled:text-white/40"
        >
          Approve
        </button>
        <button type="button" onClick={() => setOpen("reject")} className="h-10 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
          Reject
        </button>
        {!enough && <span className="text-[12.5px] text-white/45">Turn on at least one {moderator ? "" : "upload "}permission to approve.</span>}
        <DoneNote text={done} />
      </div>

      {open === "approve" && (
        <ConfirmDialog title={`Approve ${name}?`} confirmLabel="Approve" action={() => approve(id, draft)} onClose={() => setOpen(null)} onDone={setDone}>
          {moderator && role !== "staff" && role !== "owner" ? (
            <p>
              Their role becomes <b className="font-semibold text-white">Staff</b>.
            </p>
          ) : (
            !moderator &&
            role === "user" && (
              <p>
                Their role becomes <b className="font-semibold text-white">Creator</b>.
              </p>
            )
          )}
          <ul className="space-y-2">
            {permissionLabels(draft).map((label) => (
              <li key={label}>
                <span className="text-accent-300">Turn on:</span> {label}
              </li>
            ))}
          </ul>
          <p>They see it on their next click. You can change it any time on their Users page.</p>
        </ConfirmDialog>
      )}
      {open === "reject" && (
        <ConfirmDialog title={`Reject ${name}?`} confirmLabel="Reject" danger action={() => reject(id, reason)} onClose={() => setOpen(null)} onDone={setDone}>
          <p>They see your reason on the apply page and can apply again after 7 days.</p>
          <div className="flex flex-wrap gap-1.5">
            {reasons.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reason === r}
                onClick={() => setReason(r)}
                className={cn("min-h-9 rounded-lg border px-3 py-1.5 text-left text-[12.5px] leading-snug transition-colors", reason === r ? "border-accent-400/60 bg-accent-400/10 text-white" : "border-white/10 text-white/70 hover:border-white/25 hover:text-white")}
              >
                {r}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">Reason</span>
            <textarea required value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={REASON_MAX} placeholder="What should they work on?" className={cn(field, "h-auto resize-y py-2.5 leading-relaxed")} />
          </label>
        </ConfirmDialog>
      )}
    </Panel>
  );
}
