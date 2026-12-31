"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveSettings } from "@/app/admin/gateway/actions";
import { input, primaryBtn, Segmented } from "@/components/site/form-bits";
import {
  COUNTDOWN_MAX,
  COUNTDOWN_MIN,
  FREE_LIMIT_MAX,
  kitTypes,
  perPeriod,
  periodOptions,
  resetText,
  type DownloadSettings,
  type FreePeriod,
  type KitRule,
} from "@/lib/download-rules";
import type { FileKit } from "@/lib/kit-rules";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { DoneNote } from "./user-controls";

type Draft = { gatewayEnabled: boolean; countdown: string; limit: string; period: FreePeriod; kit: Record<FileKit, KitRule> };

const knob = (on: boolean) => (
  <span aria-hidden className={cn("relative block h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-accent-400" : "bg-white/15")}>
    <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full transition-transform duration-200", on ? "translate-x-4 bg-[#0b0c0d]" : "bg-white")} />
  </span>
);

export function Switch({ on, label, text, onChange }: { on: boolean; label: string; text: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-4 text-left">
      <span>
        <span className="block text-[14px] text-white/90">{label}</span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-white/50">{text}</span>
      </span>
      {knob(on)}
    </button>
  );
}

/** Table ke andar ka switch: sirf knob, naam screen reader ke liye */
function CellSwitch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} title={label} onClick={() => onChange(!on)} className="mx-auto grid h-11 w-14 place-items-center">
      {knob(on)}
    </button>
  );
}

function NumberField({ label, unit, value, hint, disabled, onChange }: { label: string; unit: string; value: string; hint: string; disabled?: boolean; onChange: (v: string) => void }) {
  return (
    <label className={cn("flex items-center justify-between gap-4", disabled && "opacity-40")}>
      <span>
        <span className="block text-[14px] text-white/90">{label}</span>
        <span className="mt-0.5 block text-[12.5px] text-white/50">{hint}</span>
      </span>
      <span className="relative w-28 shrink-0">
        <input
          inputMode="numeric"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 3))}
          className={cn(input, "h-10 pr-12 text-right text-[16px] tabular-nums sm:text-[14px]")}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3.5 grid place-items-center text-[12.5px] text-white/50">{unit}</span>
      </span>
    </label>
  );
}

/** Gateway on/off + countdown + free limit + refill. Ek hi Save, ek hi audit row. */
export function DownloadSettingsForm({ settings }: { settings: DownloadSettings }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({
    gatewayEnabled: settings.gatewayEnabled,
    countdown: String(settings.countdownSeconds),
    limit: String(settings.freeLimit),
    period: settings.freePeriod,
    kit: settings.kit,
  });
  const [state, setState] = useState<{ busy?: boolean; dirty?: boolean; error?: string; done?: string }>({});
  const edit = (patch: Partial<Draft>) => {
    setDraft({ ...draft, ...patch });
    setState({ dirty: true });
  };

  const countdown = Number(draft.countdown);
  const limit = Number(draft.limit);
  // Browser mein pehle hi bata do, server phir bhi khud check karta hai
  const problem =
    draft.gatewayEnabled && !(countdown >= COUNTDOWN_MIN && countdown <= COUNTDOWN_MAX)
      ? `The countdown must be ${COUNTDOWN_MIN} to ${COUNTDOWN_MAX} seconds.`
      : !(limit >= 1 && limit <= FREE_LIMIT_MAX)
        ? `Free downloads must be 1 to ${FREE_LIMIT_MAX}.`
        : null;

  async function save() {
    if (state.busy || problem) return;
    setState({ busy: true, dirty: true });
    try {
      const r = await saveSettings({
        gatewayEnabled: draft.gatewayEnabled,
        // Gateway band ho tab bhi countdown yaad rahe (khali ho toh purana)
        countdownSeconds: countdown >= COUNTDOWN_MIN && countdown <= COUNTDOWN_MAX ? countdown : settings.countdownSeconds,
        freeLimit: limit,
        freePeriod: draft.period,
        kit: draft.kit,
      });
      setState(r.ok ? { done: r.message } : { dirty: true, error: r.message });
      if (r.ok) router.refresh();
    } catch {
      setState({ dirty: true, error: "Couldn't reach the server. Check your connection and try again." });
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="grid min-w-0 gap-4"
    >
      <fieldset disabled={state.busy} className="grid min-w-0 gap-4">
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-2">
          <div className="grid min-w-0 gap-4">
            <Panel title="Gateway" text="The page free members see before every download: the sponsor and a short countdown. Premium members always skip it.">
              <div className="grid gap-4">
                <Switch
                  on={draft.gatewayEnabled}
                  label="Show the gateway"
                  text={draft.gatewayEnabled ? "Free members wait for the countdown, then download." : "Off: free members download straight away."}
                  onChange={(v) => edit({ gatewayEnabled: v })}
                />
                <NumberField
                  label="Countdown"
                  unit="sec"
                  hint={`${COUNTDOWN_MIN} to ${COUNTDOWN_MAX} seconds`}
                  value={draft.countdown}
                  disabled={!draft.gatewayEnabled}
                  onChange={(v) => edit({ countdown: v })}
                />
              </div>
            </Panel>

            <Panel title="Free downloads" text="How many downloads a free member gets. Premium members have no limit. A clip ZIP counts as 1 download.">
              <div className="grid gap-4">
                <NumberField label="Free downloads" unit="each" hint={`1 to ${FREE_LIMIT_MAX}`} value={draft.limit} onChange={(v) => edit({ limit: v })} />
                <div>
                  <span className="mb-1.5 block text-[14px] text-white/90">Refill</span>
                  <Segmented value={draft.period} options={periodOptions} onChange={(v) => edit({ period: v as FreePeriod })} />
                  <p className="mt-2 text-[12.5px] text-white/50">{resetText[draft.period]}</p>
                </div>
              </div>
            </Panel>

            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[13px] leading-relaxed text-white/65">
              Free members get{" "}
              <span className="text-white">
                {limit >= 1 ? limit : "…"} downloads {perPeriod[draft.period]}
              </span>
              {draft.gatewayEnabled ? (
                <>
                  {" "}
                  and wait <span className="text-white">{countdown >= COUNTDOWN_MIN ? countdown : "…"} seconds</span> each time.
                </>
              ) : (
                ", with no wait."
              )}{" "}
              The Premium and Terms pages show the same numbers.
            </div>
          </div>

          <Panel title="Creator Kit downloads" text="Members always need to log in. With both off, a file is free, unlimited and downloads straight away. You and Premium members skip both.">
            <table className="w-full table-fixed text-left">
              <thead>
                <tr className="align-bottom text-[12px] leading-snug text-white/50">
                  <th scope="col" className="pb-2 font-medium">Type</th>
                  <th scope="col" className="w-[30%] px-1 pb-2 text-center font-medium">Uses a free download</th>
                  <th scope="col" className="w-[30%] px-1 pb-2 text-center font-medium">Shows the gateway</th>
                </tr>
              </thead>
              <tbody>
                {kitTypes.map(([k, label]) => {
                  const rule = draft.kit[k];
                  const set = (patch: Partial<KitRule>) => edit({ kit: { ...draft.kit, [k]: { ...rule, ...patch } } });
                  return (
                    <tr key={k} className="border-t border-white/[0.06]">
                      <th scope="row" className="py-1 text-[14px] font-normal text-white/90">{label}</th>
                      <td>
                        <CellSwitch on={rule.counted} label={`${label}: each file uses 1 free download`} onChange={(v) => set({ counted: v })} />
                      </td>
                      <td>
                        <CellSwitch on={rule.gateway} label={`${label}: goes through the gateway`} onChange={(v) => set({ gateway: v })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!draft.gatewayEnabled && kitTypes.some(([k]) => draft.kit[k].gateway) && (
              <p className="mt-3 text-[12.5px] text-amber-200">The gateway is off right now, so these files download straight away too.</p>
            )}
          </Panel>
        </div>

        <div className="flex min-h-10 flex-wrap items-center gap-3">
          <button type="submit" disabled={!state.dirty || state.busy || !!problem} className={cn(primaryBtn, "h-10")}>
            {state.busy ? "Saving…" : "Save"}
          </button>
          {problem && state.dirty ? (
            <p className="text-[13px] text-amber-200">{problem}</p>
          ) : state.error ? (
            <p role="alert" className="text-[13px] text-rose-200">
              {state.error}
            </p>
          ) : (
            <DoneNote text={state.done ?? null} />
          )}
        </div>
      </fieldset>
    </form>
  );
}
