"use client";

import { useEffect, useState } from "react";
import { changePerson, findPeople, joinPeople, removePerson } from "@/app/admin/sources/actions";
import { Field, input } from "@/components/site/form-bits";
import type { PersonRow } from "@/db/queries/people";
import { personRoles } from "@/lib/source-info";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { DoneNote } from "./user-controls";

const field = cn(input, "text-[16px] sm:text-[14px]");
const btn = "h-10 rounded-xl px-3 text-[13px] text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white";
const facts = (p: PersonRow) => [p.roles.map((r) => personRoles[r]).join(", "), p.examples ? `${p.examples}${p.titles > 3 ? ` and ${p.titles - 3} more` : ""}` : "No titles"].filter(Boolean).join(". ");
const where = (ref: string | null) => (!ref ? "Added by hand" : ref.startsWith("tmdb") ? "TMDB" : ref.startsWith("anilist") ? "AniList" : "Steam");

export function PeopleList({ people }: { people: PersonRow[] }) {
  const [open, setOpen] = useState<{ what: "rename" | "merge" | "delete"; person: PersonRow } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const close = { onClose: () => setOpen(null), onDone: setDone };
  return (
    <>
      <DoneNote text={done} />
      <ul className="mt-2 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
        {people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2">
            <span className="min-w-0 flex-1 basis-60">
              <span className="block truncate text-[13.5px] font-medium text-white/90">
                {p.name} <span className="ml-1 text-[11.5px] font-normal text-white/40">{where(p.ref)}</span>
              </span>
              <span className="block truncate text-[12px] text-white/50">{facts(p)}</span>
            </span>
            <span className="-ml-3 flex">
              {(["rename", "merge", "delete"] as const).map((what) => (
                <button key={what} type="button" onClick={() => setOpen({ what, person: p })} className={btn}>
                  {what === "rename" ? "Rename" : what === "merge" ? "Merge" : "Delete"}
                  <span className="sr-only"> {p.name}</span>
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {open?.what === "rename" && <Rename person={open.person} {...close} />}
      {open?.what === "merge" && <Merge person={open.person} {...close} />}
      {open?.what === "delete" && (
        <ConfirmDialog title={`Delete ${open.person.name}?`} confirmLabel="Delete" danger action={() => removePerson(open.person.id)} {...close}>
          <p>{open.person.titles ? `They are removed from ${open.person.titles === 1 ? "1 title" : `${open.person.titles} titles`}. The titles and packs stay.` : "No title uses this profile."}</p>
        </ConfirmDialog>
      )}
    </>
  );
}

type Close = { person: PersonRow; onClose: () => void; onDone: (m: string) => void };

function Rename({ person, ...close }: Close) {
  const [name, setName] = useState(person.name);
  return (
    <ConfirmDialog title="Rename" confirmLabel="Save" action={() => changePerson(person.id, name)} {...close}>
      <Field label="Name">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className={field} />
      </Field>
    </ConfirmDialog>
  );
}

/** Yeh profile kisi doosri mein: titles wahan jaate hain, yeh hat jaati hai */
function Merge({ person, ...close }: Close) {
  const [q, setQ] = useState(person.name);
  const [found, setFound] = useState<PersonRow[] | null>(null);
  const [into, setInto] = useState<PersonRow | null>(null);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      const r = await findPeople(q).catch(() => null);
      if (live) setFound((r?.ok && r.value ? r.value : []).filter((p) => p.id !== person.id && p.kind === person.kind).slice(0, 8));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, person]);
  return (
    <ConfirmDialog
      title={`Merge ${person.name} into…`}
      confirmLabel="Merge"
      action={async () => (into ? joinPeople(person.id, into.id) : { ok: false, code: "invalid", message: "Pick the profile to keep." })}
      {...close}
    >
      <p>Only merge profiles of the same {person.kind}. The one you pick stays, {person.name} is removed and its titles move over.</p>
      <Field label="Profile to keep" className="mt-3">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setInto(null);
          }}
          maxLength={80}
          className={field}
        />
      </Field>
      <div role="radiogroup" aria-label="Profile to keep" className="mt-2 space-y-1">
        {found?.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={into?.id === p.id}
            onClick={() => setInto(p)}
            className={cn("block w-full rounded-xl border px-3 py-2 text-left", into?.id === p.id ? "border-accent-400 bg-accent-400/10" : "border-white/[0.07] hover:border-white/25")}
          >
            <span className="block text-[13.5px] font-medium text-white/90">{p.name}</span>
            <span className="block truncate text-[12px] text-white/50">{facts(p)}</span>
          </button>
        ))}
        {found?.length === 0 && <p className="py-1 text-[12.5px] text-white/50">No other profile matches.</p>}
      </div>
    </ConfirmDialog>
  );
}
