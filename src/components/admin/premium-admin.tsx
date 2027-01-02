"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { givePremium, removePremium, savePremiumSettings } from "@/app/admin/premium/actions";
import { input, primaryBtn } from "@/components/site/form-bits";
import { MAX_BENEFITS, type PremiumSettings, type PremiumState } from "@/lib/premium-rules";
import { cn, formatDay } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { ConfirmDialog } from "./confirm-dialog";
import { Switch } from "./download-settings-form";
import { DoneNote } from "./user-controls";

/** Plan: kaunse Patreon tiers = Premium, dikhane wale daam, fayde, aur site pe khula ya nahi */
export function PremiumPlanForm({ settings, fresh }: { settings: PremiumSettings; fresh: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState({ open: settings.open, usd: settings.usd, inr: settings.inr, period: settings.period, benefits: settings.benefits.join("\n"), tierIds: settings.tierIds });
  const [state, setState] = useState<{ busy?: boolean; dirty?: boolean; error?: string; done?: string }>({});
  const edit = (patch: Partial<typeof draft>) => {
    setDraft({ ...draft, ...patch });
    setState({ dirty: true });
  };
  const tiers = settings.page?.tiers ?? [];
  // Page dobara juda ho toh jo tier ab nahi hai woh chuna hua na maana jaaye
  const chosen = draft.tierIds.filter((id) => tiers.some((t) => t.id === id));
  const benefits = draft.benefits.split("\n").map((b) => b.trim()).filter(Boolean);
  const problem =
    draft.open && !chosen.length ? "Choose at least one Premium tier before you open Premium." : benefits.length > MAX_BENEFITS ? `Up to ${MAX_BENEFITS} benefits.` : !benefits.length ? "Write at least one benefit." : null;

  async function save() {
    if (state.busy || problem) return;
    setState({ busy: true, dirty: true });
    try {
      const r = await savePremiumSettings({ open: draft.open, usd: draft.usd, inr: draft.inr, period: draft.period, benefits, tierIds: chosen });
      setState(r.ok ? { done: r.message } : { dirty: true, error: r.message });
      if (r.ok) router.refresh();
    } catch {
      setState({ dirty: true, error: "Couldn't reach the server. Check your connection and try again." });
    }
  }

  const priceField = (key: "usd" | "inr" | "period", label: string) => (
    <label className="grid gap-1.5 text-[12.5px] text-white/60">
      {label}
      <input value={draft[key]} maxLength={12} required onChange={(e) => edit({ [key]: e.target.value })} className={cn(input, "h-10 text-[16px] sm:text-[14px]")} />
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="min-w-0"
    >
      <Panel title="Plan" text="What visitors see on the Premium page, and which Patreon tiers give Premium.">
        <fieldset disabled={!fresh || state.busy} className="grid min-w-0 gap-5 disabled:opacity-60">
          <Switch on={draft.open} label="Premium is open" text={draft.open ? "The site shows the Join on Patreon button." : "The site says launching soon."} onChange={(open) => edit({ open })} />
          <fieldset className="min-w-0">
            <legend className="mb-2 text-[12.5px] text-white/60">Patreon tiers that give Premium</legend>
            {tiers.length ? (
              <div className="grid gap-1.5">
                {tiers.map((t) => (
                  <label key={t.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-white/10 px-3.5 text-[13.5px] hover:border-white/25">
                    <input
                      type="checkbox"
                      checked={chosen.includes(t.id)}
                      onChange={(e) => edit({ tierIds: e.target.checked ? [...chosen, t.id] : chosen.filter((x) => x !== t.id) })}
                      className="size-4 accent-(--color-accent-400)"
                    />
                    <span className="min-w-0 flex-1 truncate text-white/90">{t.title}</span>
                    <span className="font-mono text-[12px] text-white/50">{(t.cents / 100).toFixed(2)}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-white/50">{settings.page ? "The page has no paid tier yet. Add one on Patreon, then connect again." : "Connect the Patreon page to see its tiers."}</p>
            )}
          </fieldset>
          <div>
            <div className="grid grid-cols-3 gap-3">
              {priceField("usd", "Price")}
              {priceField("inr", "Price in India")}
              {priceField("period", "Per")}
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-white/45">Only the text on the site. Patreon charges the price set on the tier, so keep them the same.</p>
          </div>
          <label className="grid gap-1.5 text-[12.5px] text-white/60">
            Benefits, one per line
            <textarea
              rows={7}
              value={draft.benefits}
              onChange={(e) => edit({ benefits: e.target.value })}
              className={cn(input, "h-auto resize-y py-2.5 text-[16px] leading-relaxed sm:text-[14px]")}
            />
          </label>
        </fieldset>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!fresh || state.busy || !state.dirty || !!problem} className={cn(primaryBtn, "h-10")}>
            {state.busy ? "Saving…" : "Save"}
          </button>
          {state.error || (state.dirty && problem) ? (
            <p role="alert" className="text-[13px] text-rose-300">
              {state.error ?? problem}
            </p>
          ) : (
            <DoneNote text={state.done ?? null} />
          )}
        </div>
      </Panel>
    </form>
  );
}

const lengths: [days: number | null, label: string][] = [
  [30, "30 days"],
  [90, "90 days"],
  [365, "1 year"],
  [null, "No end date"],
];
const outline =
  "h-10 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:border-white/[0.06] disabled:text-white/35";

/** User page (owner): Patreon ka haal + haath se Premium dena / hatana */
export function PremiumControls({ userId, name, state, fresh }: { userId: string; name: string; state: PremiumState & { gift: { until: string | null; note: string } | null }; fresh: boolean }) {
  const [dialog, setDialog] = useState<"give" | "remove" | null>(null);
  const [days, setDays] = useState<number | null>(30);
  const [note, setNote] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const { patreon, gift } = state;
  const close = () => setDialog(null);
  return (
    <Panel title="Premium">
      <div className="space-y-1.5 text-[13px] leading-relaxed text-white/65">
        <p>{state.premium ? "They have Premium." : "They are on the free plan."}</p>
        {patreon && (
          <p className="wrap-anywhere">
            Patreon: {patreon.name || "connected"}, {patreon.tier || "no tier"}
            {patreon.status === "declined_patron" && ", payment declined"}
            {patreon.active && patreon.nextCharge && `, ${patreon.cancelled ? "cancelled, access expires on" : "next payment"} ${formatDay(patreon.nextCharge)}`}
          </p>
        )}
        {gift && (
          <p className="wrap-anywhere">
            Given by you {gift.until ? `until ${formatDay(gift.until)}` : "with no end date"}
            {gift.note && `: ${gift.note}`}
          </p>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" disabled={!fresh} onClick={() => setDialog("give")} className={outline}>
          {gift ? "Change end date" : "Give Premium"}
        </button>
        {gift && (
          <button type="button" disabled={!fresh} onClick={() => setDialog("remove")} className={outline}>
            Remove
          </button>
        )}
        <DoneNote text={done} />
      </div>
      {dialog === "give" && (
        <ConfirmDialog title={`Give ${name} Premium?`} confirmLabel="Give Premium" action={() => givePremium(userId, days, note)} onClose={close} onDone={setDone}>
          <p>Unlimited downloads and no sponsor page, without Patreon. It ends by itself on the last day.</p>
          <fieldset>
            <legend className="mb-1.5 text-[12.5px] font-medium text-white/75">How long, from today</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {lengths.map(([d, label]) => (
                <label
                  key={label}
                  className={cn(
                    "flex h-11 cursor-pointer items-center justify-center rounded-xl border text-[13.5px] transition-colors has-focus-visible:outline-2 has-focus-visible:outline-accent-400",
                    days === d ? "border-accent-400/70 bg-accent-400/[0.08] font-medium text-white" : "border-white/10 text-white/65 hover:border-white/25",
                  )}
                >
                  <input type="radio" name="premium-length" checked={days === d} onChange={() => setDays(d)} className="sr-only" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-white/75">Note (only you see it)</span>
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Like: giveaway winner" className={cn(input, "h-10 text-[16px] sm:text-[14px]")} />
          </label>
        </ConfirmDialog>
      )}
      {dialog === "remove" && (
        <ConfirmDialog title={`Remove the Premium you gave ${name}?`} confirmLabel="Remove" danger action={() => removePremium(userId)} onClose={close} onDone={setDone}>
          <p>{patreon?.active ? "They keep Premium through their Patreon tier." : "They go back to the free plan right away."}</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}
