import { Check, Download, Gem, Minus, MousePointerClick, Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Premium page ke pieces (12 Dec). Prices abhi nahi (client): sirf Free vs Premium ka farq.
 * `DownloadPaths` = editing timeline jaisa visual: Free mein sponsor clip beech mein, Premium mein seedha file.
 */
export function DownloadPaths({ countdown }: { countdown: number }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d0e]/80 p-5 backdrop-blur-xl">
      <div className="flex items-center justify-between font-mono text-[10px] text-white/35">
        {["00:00", "00:02", "00:04", "00:06", "00:08", "00:10"].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <div className="mt-1.5 h-px bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.25)_0_1px,transparent_1px_10%)]" />

      <Lane label="Free" tone="free">
        <Clip icon={<MousePointerClick />} label="Click" w="20%" />
        <Clip icon={<Megaphone />} label={`Sponsor · ${countdown}s`} w="58%" muted />
        <Clip icon={<Download />} label="File" w="22%" />
      </Lane>
      <Lane label="Premium" tone="premium">
        <Clip icon={<MousePointerClick />} label="Click" w="20%" accent />
        <Clip icon={<Download />} label="File" w="22%" accent />
      </Lane>
      <p className="mt-4 text-[12px] text-white/45">
        Same files, same quality. Premium just skips the wait.
      </p>
    </div>
  );
}

function Lane({ label, tone, children }: { label: string; tone: "free" | "premium"; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <p className={cn("eyebrow mb-1.5 text-[10px]", tone === "premium" ? "text-accent-300" : "text-white/45")}>{label}</p>
      <div className="flex h-10 gap-1 rounded-xl bg-black/30 p-1">{children}</div>
    </div>
  );
}

function Clip({ icon, label, w, muted, accent }: { icon: React.ReactNode; label: string; w: string; muted?: boolean; accent?: boolean }) {
  return (
    <span
      style={{ width: w }}
      className={cn(
        "flex min-w-0 items-center gap-1.5 overflow-hidden rounded-lg px-2 text-[11px] whitespace-nowrap [&>svg]:size-3.5 [&>svg]:shrink-0",
        accent
          ? "bg-accent-400 font-semibold text-on-accent"
          : muted
            ? "border border-dashed border-white/15 bg-[repeating-linear-gradient(135deg,rgb(255_255_255/0.04)_0_6px,transparent_6px_12px)] text-white/55"
            : "bg-white/[0.08] text-white/80",
      )}
    >
      {icon}
      {label}
    </span>
  );
}

export type PlanRow = { label: string; free: string | boolean; premium: string | boolean };

/** Free vs Premium ki table. true = ✓, false = —, string = jaisa likha */
export function CompareTable({ rows }: { rows: PlanRow[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.08]">
      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] bg-white/[0.03] px-4 py-3 text-[12px] sm:px-6">
        <span className="eyebrow text-[10px] text-white/40">Feature</span>
        <span className="eyebrow text-[10px] text-white/55">Free</span>
        <span className="eyebrow flex items-center gap-1.5 text-[10px] text-accent-300">
          <Gem className="size-3" />
          Premium
        </span>
      </div>
      {rows.map((r) => (
        <div
          key={r.label}
          className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] items-center border-t border-white/[0.06] px-4 py-3.5 text-[13.5px] sm:px-6"
        >
          <span className="pr-3 text-white/80">{r.label}</span>
          <Cell v={r.free} />
          <Cell v={r.premium} premium />
        </div>
      ))}
    </div>
  );
}

function Cell({ v, premium }: { v: string | boolean; premium?: boolean }) {
  if (v === true) return <Check className={cn("size-4", premium ? "text-accent-300" : "text-white/70")} aria-label="Included" />;
  if (v === false) return <Minus className="size-4 text-white/25" aria-label="Not included" />;
  return <span className={cn("text-[13px]", premium ? "font-medium text-accent-200" : "text-white/60")}>{v}</span>;
}
