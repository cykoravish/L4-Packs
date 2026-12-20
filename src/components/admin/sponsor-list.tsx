"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Film, Pencil, Timer, Trash2 } from "lucide-react";
import { moveCard, removePromo, togglePromo } from "@/app/admin/sponsors/actions";
import type { AdminGatewaySponsor, AdminSitePromo } from "@/db/queries/promos";
import { sitePlaces, type PromoKind } from "@/lib/promo-rules";
import { cn } from "@/lib/utils";
import { AdminLink } from "./admin-link";
import { ConfirmDialog } from "./confirm-dialog";
import { button, promoState, rate } from "./sponsor-bits";
import { DoneNote } from "./user-controls";

const placeLabel = Object.fromEntries(sitePlaces) as Record<string, string>;
type Item = AdminSitePromo | AdminGatewaySponsor;
const isGateway = (i: Item): i is AdminGatewaySponsor => "weight" in i;

/** Ek list (site cards ya gateway sponsors): preview, kahan / kaise, on-off, views + clicks, edit / order / delete */
export function SponsorList({ k, items, today }: { k: PromoKind; items: Item[]; today: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remove, setRemove] = useState<Item | null>(null);

  const run = (job: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      setDone(null);
      setError(null);
      const r = await job().catch(() => ({ ok: false, message: "Couldn't reach the server. Try again." }));
      if (!r.ok) return setError(r.message);
      setDone(r.message);
      router.refresh();
    });

  if (!items.length) return <p className="text-[13px] text-white/50">{k === "site" ? "No cards yet." : "No sponsors yet. Downloads start without a wait until you add one."}</p>;

  return (
    <>
      <DoneNote text={done} />
      {error && (
        <p role="alert" className="mb-2 text-[13px] text-rose-200">
          {error}
        </p>
      )}
      <ul className="divide-y divide-white/[0.06]">
        {items.map((p, i) => {
          const state = promoState(p, today);
          const g = isGateway(p);
          const name = g ? p.name : p.title;
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5 first:pt-0 last:pb-0">
              <span className="relative grid aspect-video w-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-white/[0.04] ring-1 ring-white/[0.07]">
                {p.image ? <Image src={p.image} alt="" fill sizes="96px" className="object-cover" /> : p.videoKey ? <Film className="size-5 text-white/40" /> : <span className="font-mono text-[10px] text-white/35">{g ? "L4" : "Banner"}</span>}
                {p.videoKey && p.image && <Film className="absolute right-1 bottom-1 size-3.5 text-white drop-shadow" />}
              </span>
              <div className="min-w-0 flex-1 basis-56">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[14.5px] font-semibold wrap-anywhere">{name}</span>
                  <span className={cn("rounded-md px-1.5 py-0.5 font-mono text-[10px] tracking-[0.08em] uppercase", state.live ? "bg-accent-400/12 text-accent-300" : "bg-white/[0.06] text-white/50")}>{state.text}</span>
                </p>
                <p className="mt-0.5 text-[12.5px] text-white/50">
                  {g ? (
                    <span className="inline-flex items-center gap-1">
                      {p.unlock === "video" ? <Film className="size-3" /> : <Timer className="size-3" />}
                      {p.unlock === "video" ? `Unlocks when the ${p.videoSeconds}s video ends` : p.seconds ? `${p.seconds}s countdown` : "Countdown from gateway settings"}
                      {p.weight > 1 && ` · shows ${p.weight}× as often`}
                    </span>
                  ) : (
                    `${p.kind === "sponsor" ? "Sponsor card" : "L4 banner"} · ${placeLabel[p.places]}`
                  )}
                </p>
                <p className="mt-1 font-mono text-[11.5px] text-white/45">
                  7 days: {p.views7} views · {p.clicks7} clicks ({rate(p.clicks7, p.views7)}) <span className="text-white/25">|</span> All: {p.views} · {p.clicks}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" role="switch" aria-checked={p.enabled === 1} aria-label={`Show ${name}`} disabled={pending} onClick={() => run(() => togglePromo(k, p.id, p.enabled !== 1))} className="mr-1 disabled:opacity-50">
                  <span aria-hidden className={cn("relative block h-6 w-10 rounded-full transition-colors", p.enabled ? "bg-accent-400" : "bg-white/15")}>
                    <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full transition-transform duration-200", p.enabled ? "translate-x-4 bg-[#0b0c0d]" : "bg-white")} />
                  </span>
                </button>
                {k === "site" && (
                  <>
                    <button type="button" aria-label="Move up" disabled={pending || i === 0} onClick={() => run(() => moveCard(p.id, "up"))} className={cn(button, "w-9 justify-center px-0")}>
                      <ArrowUp className="size-4" />
                    </button>
                    <button type="button" aria-label="Move down" disabled={pending || i === items.length - 1} onClick={() => run(() => moveCard(p.id, "down"))} className={cn(button, "w-9 justify-center px-0")}>
                      <ArrowDown className="size-4" />
                    </button>
                  </>
                )}
                <AdminLink href={`/admin/sponsors/${k}-${p.id}`} className={button}>
                  <Pencil className="size-4" /> Edit
                </AdminLink>
                <button type="button" aria-label={`Delete ${name}`} onClick={() => setRemove(p)} className={cn(button, "w-9 justify-center px-0")}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {remove && (
        <ConfirmDialog title={`Delete “${isGateway(remove) ? remove.name : remove.title}”?`} confirmLabel="Delete" danger action={() => removePromo(k, remove.id)} onClose={() => setRemove(null)} onDone={setDone}>
          <p>It disappears from the site, together with its views and clicks{remove.videoKey ? " and its video file" : ""}. To pause it, turn it off instead.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
