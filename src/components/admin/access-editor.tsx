"use client";

import { useState } from "react";
import { saveAccess } from "@/app/admin/users/actions";
import {
  accessDiff,
  packPermissions,
  permissionLabels,
  resourcePermissions,
  staffPermissions,
  trustPermissions,
  uploadPermissions,
  type Permission,
  type Role,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

const roles: { id: Role; label: string; text: string }[] = [
  { id: "user", label: "Member", text: "Browse and download. No access to this panel." },
  { id: "creator", label: "Creator", text: "Uploads content. Waits for your approval unless you trust them." },
  { id: "staff", label: "Staff", text: "Helps you run the site with the tools you pick." },
];
const roleLabel = (r: Role) => roles.find((x) => x.id === r)?.label ?? r;

type Props = { userId: string; name: string; role: Role; permissions: readonly Permission[]; fresh: boolean };

/** Role + permissions ka form (sirf owner). Kuch bhi turant save nahi hota: pehle popup mein poora badlav dikhta hai. */
export function AccessEditor({ userId, name, role, permissions, fresh }: Props) {
  const [draftRole, setDraftRole] = useState(role);
  const [draft, setDraft] = useState<readonly Permission[]>(permissions);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  // Member ke paas permission nahi ho sakti. Draft waise hi rehta hai, galti se Member dabaya ho toh wapas aa sake.
  const next = { role: draftRole, permissions: draftRole === "user" ? [] : draft };
  const diff = accessDiff({ role, permissions }, next);
  const dirty = diff.roleChanged || diff.added.length > 0 || diff.removed.length > 0;
  const set = (list: readonly Permission[], on: boolean) => {
    setDone(null);
    setDraft((d) => [...d.filter((p) => !list.includes(p)), ...(on ? list : [])]);
  };

  return (
    <Panel title="Role and permissions" text="Changes apply right away, on their very next click.">
      <div role="radiogroup" aria-label="Role" className="grid gap-2 sm:grid-cols-3">
        {roles.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={draftRole === r.id}
            onClick={() => {
              setDone(null);
              setDraftRole(r.id);
            }}
            className={cn(
              "rounded-xl border p-3.5 text-left transition-colors",
              draftRole === r.id ? "border-accent-400/70 bg-accent-400/[0.07]" : "border-white/[0.08] hover:border-white/20",
            )}
          >
            <span className="block text-[13.5px] font-semibold text-white">{r.label}</span>
            <span className="mt-0.5 block text-[12px] leading-snug text-white/55">{r.text}</span>
          </button>
        ))}
      </div>

      {draftRole === "user" ? (
        <p className="mt-4 text-[13px] text-white/55">Choose Creator or Staff to turn on permissions.</p>
      ) : (
        <div className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2">
          <PermissionGroup title="ScenePacks, Clip Packs and Intros" labels={packPermissions} on={draft} set={set} all />
          <div className="grid content-start gap-y-5">
            <PermissionGroup title="Creator Kit" labels={resourcePermissions} on={draft} set={set} />
            <PermissionGroup title="Uploading" labels={trustPermissions} on={draft} set={set} hint="Trusted creators still wait when an upload is a duplicate, a link or for a new title." />
            <PermissionGroup title="Can manage" labels={staffPermissions} on={draft} set={set} />
          </div>
        </div>
      )}

      <div className="mt-5 flex min-h-10 flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
        <button
          type="button"
          disabled={!dirty || !fresh}
          onClick={() => setConfirming(true)}
          className="h-10 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300 disabled:cursor-not-allowed disabled:bg-white/[0.07] disabled:text-white/40"
        >
          Review changes
        </button>
        {dirty && (
          <button
            type="button"
            onClick={() => {
              setDraftRole(role);
              setDraft(permissions);
            }}
            className="h-10 rounded-xl px-3 text-[13.5px] text-white/65 hover:text-white"
          >
            Discard
          </button>
        )}
        <DoneNote text={done} />
      </div>

      {confirming && (
        <ConfirmDialog
          title={`Change access for ${name}?`}
          confirmLabel="Save access"
          action={() => saveAccess(userId, next)}
          onClose={() => setConfirming(false)}
          onDone={setDone}
        >
          <ul className="space-y-2">
            {diff.roleChanged && (
              <li>
                Role: {roleLabel(role)} to <b className="font-semibold text-white">{roleLabel(draftRole)}</b>
              </li>
            )}
            {permissionLabels(diff.added).map((label) => (
              <li key={label}>
                <span className="text-accent-300">Turn on:</span> {label}
              </li>
            ))}
            {permissionLabels(diff.removed).map((label) => (
              <li key={label}>
                <span className="text-rose-300">Turn off:</span> {label}
              </li>
            ))}
          </ul>
          {diff.removed.some((p) => p in uploadPermissions) && <p>Anything they already published stays on the site.</p>}
          {draftRole !== "user" && next.permissions.length === 0 && (
            <p className="text-amber-200">With no permissions on, they can&apos;t open the admin panel.</p>
          )}
        </ConfirmDialog>
      )}
    </Panel>
  );
}

export function PermissionGroup({
  title,
  labels,
  on,
  set,
  all = false,
  hint,
}: {
  title: string;
  labels: Partial<Record<Permission, string>>;
  on: readonly Permission[];
  set: (list: readonly Permission[], on: boolean) => void;
  all?: boolean; // "Turn on all" button
  hint?: string;
}) {
  const keys = Object.keys(labels) as Permission[];
  const allOn = keys.every((p) => on.includes(p));
  return (
    <fieldset className="min-w-0">
      <legend className="contents">
        <span className="text-[12.5px] font-medium text-white/55">{title}</span>
      </legend>
      {all && (
        <button type="button" onClick={() => set(keys, !allOn)} className="float-right mt-1 text-[12.5px] font-medium text-accent-300 hover:text-accent-200">
          {allOn ? "Turn off all" : "Turn on all"}
        </button>
      )}
      <div className="mt-1 divide-y divide-white/[0.06]">
        {(Object.entries(labels) as [Permission, string][]).map(([p, label]) => (
          <button
            key={p}
            type="button"
            role="switch"
            aria-checked={on.includes(p)}
            onClick={() => set([p], !on.includes(p))}
            className="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left text-[13.5px] text-white/85"
          >
            {label}
            <span aria-hidden className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on.includes(p) ? "bg-accent-400" : "bg-white/15")}>
              <span
                className={cn(
                  "absolute top-0.5 left-0.5 size-5 rounded-full transition-transform duration-200",
                  on.includes(p) ? "translate-x-4 bg-[#0b0c0d]" : "bg-white",
                )}
              />
            </span>
          </button>
        ))}
      </div>
      {hint && <p className="mt-1 text-[12px] leading-snug text-white/45">{hint}</p>}
    </fieldset>
  );
}
