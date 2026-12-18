"use client";

import { useState } from "react";
import type { StatPoint } from "@/lib/stats-rules";
import { cn } from "@/lib/utils";

type Metric = "downloads" | "valid" | "views";
const metrics: [Metric, string][] = [
  ["downloads", "Downloads"],
  ["valid", "Valid downloads"],
  ["views", "Views"],
];

/** 0 → 1, 7 → 10, 130 → 200: axis ki upar wali line ka gol number */
function niceMax(v: number) {
  if (v <= 1) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 5, 10].find((s) => s * p >= v) ?? 10) * p;
}
const fmt = (n: number) => n.toLocaleString("en-US");

/**
 * Creator analytics ka bar chart: ek waqt pe ek hi cheez (dataviz rule: ek axis, ek series, isliye legend nahi).
 * Har column poori height ka hover area hai, tooltip mein us din ke teeno numbers. Screen reader ke liye neeche table.
 */
export function StatsChart({ daily, monthly }: { daily: StatPoint[]; monthly: StatPoint[] }) {
  const [metric, setMetric] = useState<Metric>("downloads");
  const [range, setRange] = useState<"daily" | "monthly">("daily");
  const points = range === "daily" ? daily : monthly;
  const max = niceMax(Math.max(...points.map((p) => p[metric])));
  const empty = points.every((p) => p[metric] === 0);
  // Har label nahi: 30 din mein har 5th (aakhri hamesha), 12 mahine mein phone pe har 2nd
  const showLabel = (i: number) => (range === "daily" ? (points.length - 1 - i) % 5 === 0 : true);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="What to show" value={metric} onChange={setMetric} items={metrics} />
        <Segmented
          label="Time range"
          value={range}
          onChange={setRange}
          items={[
            ["daily", "30 days"],
            ["monthly", "12 months"],
          ]}
        />
      </div>

      <div className="relative mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5" aria-hidden>
        {/* y axis: 0, aadha, poora */}
        <div className="flex h-48 flex-col justify-between text-right font-mono text-[10.5px] text-white/40 tabular-nums">
          <span className="-translate-y-1/2">{fmt(max)}</span>
          <span>{max % 2 === 0 ? fmt(max / 2) : ""}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="relative h-48">
          {[0, 50, 100].map((y) => (
            <span key={y} className={cn("absolute inset-x-0 border-t", y === 100 ? "border-white/20" : "border-white/[0.06]")} style={{ top: `${y}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end gap-0.5">
            {points.map((p, i) => (
              <div key={p.key} className="group relative flex h-full flex-1 items-end">
                <span
                  className="w-full rounded-t-[4px] bg-accent-400 transition-colors group-hover:bg-accent-200"
                  style={{ height: p[metric] ? `max(2px, ${(p[metric] / max) * 100}%)` : 0 }}
                />
                {/* Tooltip plot ke andar upar (bahar jaata toh upar ke buttons dhak leta). Left aadhe mein right ko khulta, right aadhe mein left ko: kabhi chart ke bahar nahi */}
                <span className={cn("pointer-events-none invisible absolute top-1 z-10 w-max rounded-lg bg-[#16181a] px-2.5 py-2 text-[11.5px] leading-relaxed text-white/70 shadow-lg ring-1 ring-white/10 group-hover:visible", i < points.length / 2 ? "left-0" : "right-0")}>
                  <b className="block font-semibold text-white">{p.label}</b>
                  {metrics.map(([m, label]) => (
                    <span key={m} className={cn("block tabular-nums", m === metric && "text-white")}>
                      {label}: {fmt(p[m])}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
          {empty && (
            <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[13px] text-white/45">
              Nothing yet. Numbers show up here day by day.
            </p>
          )}
        </div>
        <span />
        {/* Label column se chaude hain: beech wale centre pe, aakhri right se chipka (warna chart ke bahar nikalta) */}
        <div className="relative mt-2 flex h-3.5 gap-0.5">
          {points.map((p, i) => (
            <span key={p.key} className="relative flex-1">
              <span
                className={cn(
                  "absolute top-0 font-mono text-[10px] whitespace-nowrap text-white/40",
                  i === points.length - 1 ? "right-0" : i === 0 ? "left-0" : "left-1/2 -translate-x-1/2",
                  !showLabel(i) && "invisible",
                  range === "daily" && (points.length - 1 - i) % 10 !== 0 && "max-sm:invisible",
                  range === "monthly" && i % 2 === 0 && "max-sm:invisible",
                )}
              >
                {p.label}
              </span>
            </span>
          ))}
        </div>
      </div>

      <table className="sr-only">
        <caption>{range === "daily" ? "Last 30 days" : "Last 12 months"}</caption>
        <thead>
          <tr>
            <th>{range === "daily" ? "Day" : "Month"}</th>
            {metrics.map(([m, label]) => (
              <th key={m}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.key}>
              <td>{p.label}</td>
              <td>{p.downloads}</td>
              <td>{p.valid}</td>
              <td>{p.views}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Segmented<T extends string>({ label, value, onChange, items }: { label: string; value: T; onChange: (v: T) => void; items: [T, string][] }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl border border-white/10 bg-black/20 p-0.5">
      {items.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={cn(
            "h-8 rounded-[10px] px-3 text-[12.5px] font-medium transition-colors",
            v === value ? "bg-white/[0.1] text-white" : "text-white/55 hover:text-white/85",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
