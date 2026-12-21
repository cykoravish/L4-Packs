import { cn } from "@/lib/utils";

export type Bar = { key: string; label: string; value: number; /** Tooltip ki lines, pehli bold */ tip: string[] };

const fmt = (n: number) => n.toLocaleString("en-US");
function niceMax(v: number) {
  if (v <= 1) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 5, 10].find((s) => s * p >= v) ?? 10) * p;
}

/**
 * Ek series ka seedha bar chart (server pe banta, JS nahi). StatsChart jaisa dikhta hai, par buttons ke bina:
 * website traffic jaise ek hi number ke liye. Hover pe us din ka tooltip, screen reader ke liye neeche table.
 */
export function BarChart({ bars, caption, labelEvery = 5, empty = "Nothing yet." }: { bars: Bar[]; caption: string; labelEvery?: number; empty?: string }) {
  const max = niceMax(Math.max(0, ...bars.map((b) => b.value)));
  const last = bars.length - 1;
  return (
    <div>
      <div className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5" aria-hidden>
        <div className="flex h-40 flex-col justify-between text-right font-mono text-[10.5px] text-white/40 tabular-nums">
          <span className="-translate-y-1/2">{fmt(max)}</span>
          <span>{max % 2 === 0 ? fmt(max / 2) : ""}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="relative h-40">
          {[0, 50, 100].map((y) => (
            <span key={y} className={cn("absolute inset-x-0 border-t", y === 100 ? "border-white/20" : "border-white/[0.06]")} style={{ top: `${y}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-0.5">
            {bars.map((b, i) => (
              <div key={b.key} className="group relative flex h-full flex-1 items-end">
                <span
                  className="w-full rounded-t-[4px] bg-accent-400 transition-colors group-hover:bg-accent-200"
                  style={{ height: b.value ? `max(2px, ${(b.value / max) * 100}%)` : 0 }}
                />
                <span
                  className={cn(
                    "pointer-events-none invisible absolute top-1 z-10 w-max rounded-lg bg-[#16181a] px-2.5 py-2 text-[11.5px] leading-relaxed text-white/70 shadow-lg ring-1 ring-white/10 group-hover:visible",
                    i < bars.length / 2 ? "left-0" : "right-0",
                  )}
                >
                  {b.tip.map((t, j) => (j === 0 ? <b key={j} className="block font-semibold text-white">{t}</b> : <span key={j} className="block tabular-nums">{t}</span>))}
                </span>
              </div>
            ))}
          </div>
          {bars.every((b) => b.value === 0) && <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[13px] text-white/45">{empty}</p>}
        </div>
        <span />
        <div className="relative mt-2 flex h-3.5 gap-0.5">
          {bars.map((b, i) => (
            <span key={b.key} className="relative flex-1">
              <span
                className={cn(
                  "absolute top-0 font-mono text-[10px] whitespace-nowrap text-white/40",
                  i === last ? "right-0" : i === 0 ? "left-0" : "left-1/2 -translate-x-1/2",
                  (last - i) % labelEvery !== 0 && "invisible",
                  (last - i) % (labelEvery * 2) !== 0 && "max-sm:invisible",
                )}
              >
                {b.label}
              </span>
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {bars.map((b) => (
            <tr key={b.key}>
              <td>{b.label}</td>
              <td>{b.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Chhoti top-list: naam + number + patli bar (top pages, desh, referrer) */
export function TopList({ items, empty = "Nothing yet." }: { items: { name: string; views: number }[]; empty?: string }) {
  if (!items.length) return <p className="text-[13px] text-white/45">{empty}</p>;
  const max = Math.max(1, ...items.map((i) => i.views));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.name}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate">{i.name}</span>
            <span className="shrink-0 text-white/60 tabular-nums">{fmt(i.views)}</span>
          </div>
          <span className="mt-1 block h-1 overflow-hidden rounded-full bg-white/[0.06]">
            <span className="block h-full rounded-full bg-white/30" style={{ width: `${(i.views / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
