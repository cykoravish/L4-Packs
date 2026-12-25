"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pickServer, toggleDiscord, toggleStaffLog, updateRules } from "@/app/admin/discord/actions";
import type { DiscordSwitch as SwitchKey } from "@/db/queries/discord";
import { input } from "@/components/site/form-bits";
import { primaryBtn } from "@/components/site/button-styles";
import type { ActionResult } from "@/lib/admin-action";
import { cn } from "@/lib/utils";
import { DoneNote, FreshNotice } from "./user-controls";

const outline =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:text-white/35";

type State = { busy?: boolean; error?: string; done?: string; fresh?: boolean };

/** Ek server action chalao, jawab button ke paas. Login purana ho toh "Confirm with Discord" */
function useRun() {
  const router = useRouter();
  const [state, setState] = useState<State>({});
  async function run(action: () => Promise<ActionResult>) {
    setState({ busy: true });
    try {
      const r = await action();
      setState(r.ok ? { done: r.message } : { error: r.message, fresh: r.code === "fresh-login" });
      if (r.ok) router.refresh();
    } catch {
      setState({ error: "Couldn't reach the server. Check your connection and try again." });
    }
  }
  return { state, run };
}

function Result({ state }: { state: State }) {
  if (state.fresh) return <FreshNotice />;
  if (state.error)
    return (
      <p role="alert" className="text-[13px] leading-relaxed text-rose-200">
        {state.error}
      </p>
    );
  return <DoneNote text={state.done ?? null} />;
}

/**
 * Ek kaam ka button (setup, AutoMod, commands…). `confirm`: pehla click sirf poochta hai (yeh text), doosra chalata hai
 * (jaise purane channels delete karna).
 */
export function DiscordAction({
  label,
  busyLabel,
  action,
  primary,
  disabled,
  confirm,
}: {
  label: string;
  busyLabel: string;
  action: () => Promise<ActionResult>;
  primary?: boolean;
  disabled?: boolean;
  confirm?: string;
}) {
  const { state, run } = useRun();
  const [armed, setArmed] = useState(false);
  const click = () => {
    if (confirm && !armed) return setArmed(true);
    setArmed(false);
    run(action);
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={disabled || state.busy} onClick={click} className={primary || armed ? cn(primaryBtn, "h-10") : outline}>
        {state.busy ? busyLabel : armed ? "Yes, do it" : label}
      </button>
      {armed && (
        <>
          <span className="text-[13px] leading-relaxed text-amber-100">{confirm}</span>
          <button type="button" onClick={() => setArmed(false)} className="text-[13px] text-white/55 hover:text-white">
            Cancel
          </button>
        </>
      )}
      <Result state={state} />
    </div>
  );
}

export function ServerPicker({ guilds, current, action = pickServer }: { guilds: { id: string; name: string }[]; current: string | null; action?: (id: string) => Promise<ActionResult> }) {
  const [pick, setPick] = useState(current ?? guilds[0]?.id ?? "");
  const { state, run } = useRun();
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Server" className={cn(input, "h-10 w-auto min-w-56 flex-1 text-[16px] sm:max-w-80 sm:text-[14px]")}>
          {guilds.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <button type="button" disabled={!pick || pick === current || state.busy} onClick={() => run(() => action(pick))} className={cn(primaryBtn, "h-10")}>
          {state.busy ? "Connecting…" : current ? "Switch server" : "Use this server"}
        </button>
      </div>
      <Result state={state} />
    </div>
  );
}

export const StaffLogSwitch = ({ on, disabled }: { on: boolean; disabled?: boolean }) => (
  <SwitchRow label="Post admin panel changes to #mod-log" on={on} disabled={disabled} toggle={(next) => toggleStaffLog(next)} />
);

/** D2 ke switches: join on login, roles from the website, new title posts */
export const DiscordSwitch = ({ name, label, on, disabled }: { name: SwitchKey; label: string; on: boolean; disabled?: boolean }) => (
  <SwitchRow label={label} on={on} disabled={disabled} toggle={(next) => toggleDiscord(name, next)} />
);

/** `toggle`: server action (on / off) */
export function SwitchRow({ label, on, disabled, toggle }: { label: string; on: boolean; disabled?: boolean; toggle: (next: boolean) => Promise<ActionResult> }) {
  const { state, run } = useRun();
  return (
    <div className="grid gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={disabled || state.busy}
        onClick={() => run(() => toggle(!on))}
        className="flex min-h-11 w-full items-center justify-between gap-4 text-left text-[13.5px] text-white/85 disabled:opacity-50"
      >
        <span>{label}</span>
        <span aria-hidden className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-accent-400" : "bg-white/15")}>
          <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full transition-transform duration-200", on ? "translate-x-4 bg-[#0b0c0d]" : "bg-white")} />
        </span>
      </button>
      <Result state={state} />
    </div>
  );
}

/** #rules ka text: ek line = ek rule */
export function RulesEditor({ value, placeholder, max, action = updateRules }: { value: string; placeholder: string; max: number; action?: (text: string) => Promise<ActionResult> }) {
  const [text, setText] = useState(value);
  const { state, run } = useRun();
  const lines = text.split("\n").filter((l) => l.trim()).length;
  return (
    <div className="grid gap-2.5">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={max}
        rows={8}
        placeholder={placeholder}
        aria-label="Server rules"
        className={cn(input, "min-h-40 py-2.5 text-[16px] leading-relaxed sm:text-[13.5px]")}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={state.busy || text === value} onClick={() => run(() => action(text))} className={outline}>
          {state.busy ? "Saving…" : "Save rules"}
        </button>
        <span className="text-[12px] text-white/45 tabular-nums">{text.trim() ? `${lines} ${lines === 1 ? "rule" : "rules"}` : "Default rules"}</span>
        <Result state={state} />
      </div>
    </div>
  );
}
