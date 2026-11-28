"use client";

import { useState } from "react";
import { latestPacks, type PackType } from "@/lib/mock-data";
import { PackCard } from "@/components/ui/pack-card";
import { Rail } from "@/components/ui/rail";
import { cn } from "@/lib/utils";

const tabs: { id: "all" | PackType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "scenepack", label: "Scenepacks" },
  { id: "clippack", label: "Clip packs" },
];

/** Latest character packs as 2:3 cards, filterable by pack type. */
export function LatestPacks() {
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("all");
  const activeIndex = tabs.findIndex((t) => t.id === tab);
  const visible = latestPacks.filter((p) => tab === "all" || p.type === tab);

  return (
    <section id="latest" className="scroll-mt-24">
      <Rail
        title="Latest packs"
        meta="Characters"
        href="/packs"
        actions={
          <div
            role="tablist"
            aria-label="Pack type"
            className="relative grid grid-cols-3 rounded-full border border-white/[0.08] p-0.5"
          >
            <span
              aria-hidden
              className="absolute inset-y-0.5 left-0.5 w-[calc((100%-0.25rem)/3)] rounded-full bg-white/[0.09] transition-transform duration-300 ease-out"
              style={{ transform: `translateX(${activeIndex * 100}%)` }}
            />
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative z-10 rounded-full px-3 py-1 text-[12px] font-medium whitespace-nowrap transition-colors duration-300",
                  tab === t.id ? "text-white" : "text-white/45 hover:text-white/80",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      >
        {visible.map((p, i) => (
          <div key={`${tab}-${p.id}`} className="shrink-0 snap-start animate-fade-up" style={{ animationDelay: `${i * 40}ms` }}>
            <PackCard pack={p} />
          </div>
        ))}
      </Rail>
    </section>
  );
}
