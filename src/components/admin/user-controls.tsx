"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { banUser, logoutEverywhere, reactivateUser, saveDiscordProfile, suspendUser } from "@/app/admin/users/actions";
import { creatorPlans, discordTitles, type CreatorPlan, type DiscordTitle } from "@/lib/discord/roles";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { signInWithDiscord } from "@/lib/auth-client";
import type { UserStatus } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { ConfirmDialog } from "./confirm-dialog";

const outline =
  "h-10 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:text-white/35";
const dangerOutline =
  "h-10 rounded-xl border border-rose-400/30 px-4 text-[13.5px] text-rose-200 transition-colors hover:bg-rose-400/10 disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:bg-transparent disabled:text-white/35";

/** Login 30 min se purana (guard.ts requireFresh): badlav se pehle Discord se confirm, phir wapas isi page pe */
export function FreshNotice() {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
      <div className="min-w-0">
        <p className="text-[13.5px] font-semibold">Confirm it&apos;s you to make changes</p>
        <p role={state === "error" ? "alert" : undefined} className="mt-0.5 text-[12.5px] text-white/60">
          {state === "error" ? "Discord didn't open. Try again." : "You logged in more than 30 minutes ago. One click with Discord unlocks the controls."}
        </p>
      </div>
      <button
        type="button"
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          const failed = await signInWithDiscord().then((r) => !!r.error, () => true);
          if (failed) setState("error");
        }}
        className="flex h-10 items-center gap-2 rounded-xl bg-[#5865f2] px-4 text-[13.5px] font-semibold text-white transition-opacity disabled:opacity-60"
      >
        <DiscordIcon className="size-4" />
        {state === "busy" ? "Opening Discord…" : "Confirm with Discord"}
      </button>
    </div>
  );
}

/** Action ke baad chhota "ho gaya". aria-live: screen reader bhi padhe */
export function DoneNote({ text }: { text: string | null }) {
  return (
    <p aria-live="polite" className="flex items-center gap-1.5 text-[13px] text-accent-300">
      {text && (
        <>
          <Check className="size-4" /> {text}
        </>
      )}
    </p>
  );
}

export function SessionControls({ userId, name, self, fresh }: { userId: string; name: string; self: boolean; fresh: boolean }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-4">
      <button type="button" disabled={!fresh} onClick={() => setOpen(true)} className={outline}>
        {self ? "Log out my other devices" : "Log out all devices"}
      </button>
      <DoneNote text={done} />
      {open && (
        <ConfirmDialog
          title={self ? "Log out your other devices?" : `Log out ${name} everywhere?`}
          confirmLabel="Log out"
          action={() => logoutEverywhere(userId)}
          onClose={() => setOpen(false)}
          onDone={setDone}
        >
          <p>
            {self
              ? "You stay logged in here. Every other browser and phone has to log in with Discord again."
              : "They have to log in with Discord again. Their role and permissions stay the same."}
          </p>
        </ConfirmDialog>
      )}
    </div>
  );
}

const lengths: [days: number | null, label: string][] = [
  [1, "1 day"],
  [7, "7 days"],
  [30, "30 days"],
  [null, "Until I lift it"],
];

type StatusProps = { userId: string; name: string; status: UserStatus; reason: string | null; until: string | null; fresh: boolean };

export function StatusControls({ userId, name, status, reason, until, fresh }: StatusProps) {
  const [dialog, setDialog] = useState<"suspend" | "ban" | "reactivate" | null>(null);
  const [days, setDays] = useState<number | null>(7);
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const open = (d: typeof dialog) => {
    setDone(null);
    setNote("");
    setDialog(d);
  };
  const close = () => setDialog(null);

  return (
    <Panel title="Status">
      <p className="text-[13px] leading-relaxed text-white/65">
        {status === "active" && "This account is active."}
        {status === "suspended" && (until ? `Suspended until ${until}. They can only browse.` : "Suspended until you lift it. They can only browse.")}
        {status === "banned" && "Banned. They can't log in."}
      </p>
      {status !== "active" && reason && <p className="mt-2 text-[13px] text-white/50 wrap-anywhere">Reason: {reason}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {status !== "active" && (
          <button type="button" disabled={!fresh} onClick={() => open("reactivate")} className={outline}>
            {status === "banned" ? "Unban" : "Lift suspension"}
          </button>
        )}
        {status === "active" && (
          <button type="button" disabled={!fresh} onClick={() => open("suspend")} className={outline}>
            Suspend
          </button>
        )}
        {status !== "banned" && (
          <button type="button" disabled={!fresh} onClick={() => open("ban")} className={dangerOutline}>
            Ban
          </button>
        )}
        <DoneNote text={done} />
      </div>

      {dialog === "suspend" && (
        <ConfirmDialog title={`Suspend ${name}?`} confirmLabel="Suspend" danger action={() => suspendUser(userId, days, note)} onClose={close} onDone={setDone}>
          <p>They can log in and browse, but nothing else. {days ? "It ends by itself when the time is up." : "It stays until you lift it here."}</p>
          <fieldset>
            <legend className="mb-1.5 text-[12.5px] font-medium text-white/75">How long</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {lengths.map(([d, label]) => (
                <label
                  key={label}
                  className={cn(
                    "flex h-11 cursor-pointer items-center justify-center rounded-xl border text-[13.5px] transition-colors has-focus-visible:outline-2 has-focus-visible:outline-accent-400",
                    days === d ? "border-accent-400/70 bg-accent-400/[0.08] font-medium text-white" : "border-white/10 text-white/65 hover:border-white/25",
                  )}
                >
                  <input type="radio" name="length" checked={days === d} onChange={() => setDays(d)} className="sr-only" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <ReasonField value={note} onChange={setNote} />
        </ConfirmDialog>
      )}
      {dialog === "ban" && (
        <ConfirmDialog title={`Ban ${name}?`} confirmLabel="Ban user" danger action={() => banUser(userId, note)} onClose={close} onDone={setDone}>
          <p>They are logged out on every device and can&apos;t log in again. Content they already published stays. You can unban them later.</p>
          <ReasonField value={note} onChange={setNote} />
        </ConfirmDialog>
      )}
      {dialog === "reactivate" && (
        <ConfirmDialog
          title={status === "banned" ? `Unban ${name}?` : `Lift the suspension of ${name}?`}
          confirmLabel={status === "banned" ? "Unban" : "Lift suspension"}
          action={() => reactivateUser(userId)}
          onClose={close}
          onDone={setDone}
        >
          <p>They get back the same role and permissions they had before.</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}

function ReasonField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">Reason (optional)</span>
      <textarea
        rows={2}
        maxLength={500}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="block w-full resize-none rounded-xl border border-white/10 bg-[#0f1011] px-3.5 py-2.5 text-[16px] text-white outline-none transition-colors focus:border-accent-400/60 sm:text-[14px]"
      />
      <span className="mt-1.5 block text-[12px] text-white/50">Only your team sees this.</span>
    </label>
  );
}

const select =
  "h-10 w-full rounded-xl border border-white/12 bg-ink-900 px-3 text-[16px] text-white/90 outline-none focus-visible:border-accent-400/60 disabled:opacity-50 sm:text-[13.5px]";

type DiscordProps = { userId: string; title: DiscordTitle; plan: CreatorPlan; staff: boolean; creator: boolean; audio: boolean; fresh: boolean };

/**
 * Discord pe kaunsa role (layout 3). Staff: Moderator / Creator Manager. Upload wale: Paid / Volunteer Creator
 * (audio wale ko Audio Creator apne aap). Save ke baad sync queue → kuch minute mein Discord pe.
 */
export function DiscordRoleControls({ userId, title, plan, staff, creator, audio, fresh }: DiscordProps) {
  const router = useRouter();
  const [t, setT] = useState(title);
  const [p, setP] = useState(plan);
  const [saved, setSaved] = useState({ title, plan });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const changed = t !== saved.title || p !== saved.plan;
  return (
    <Panel title="Discord roles" text="Which role they get on the L4Packs Discord. Website permissions stay the same.">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5 text-[12.5px] text-white/60">
          As staff
          <select value={t} onChange={(e) => setT(e.target.value as DiscordTitle)} disabled={!fresh || busy} className={select}>
            {Object.entries(discordTitles).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-[12.5px] text-white/60">
          As a creator
          <select value={p} onChange={(e) => setP(e.target.value as CreatorPlan)} disabled={!fresh || busy} className={select}>
            {Object.entries(creatorPlans).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-white/45">
        {staff ? "They get the staff role now." : "The staff role counts once they are staff."}{" "}
        {creator ? "They get the creator role now." : "The creator role counts once they can upload packs, pictures, overlays or tutorials."}
        {audio && " Music, SFX or voice lines also give Audio Creator."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!fresh || busy || !changed}
          onClick={() =>
            start(async () => {
              const r = await saveDiscordProfile(userId, { title: t, plan: p });
              setMsg({ ok: r.ok, text: r.message });
              if (r.ok) {
                setSaved({ title: t, plan: p });
                router.refresh(); // History mein bhi dikhe
              }
            })
          }
          className={outline}
        >
          {busy ? "Saving…" : "Save"}
        </button>
        {msg && (msg.ok ? <DoneNote text={msg.text} /> : <p role="alert" className="text-[13px] text-rose-300">{msg.text}</p>)}
      </div>
    </Panel>
  );
}
