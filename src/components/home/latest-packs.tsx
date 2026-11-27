"use client";

import { useState } from "react";
import { packs, type PackType } from "@/lib/mock-data";
import { PackCard } from "@/components/ui/pack-card";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/lib/utils";

const tabs: { id: "all" | PackType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "scenepack", label: "Scenepacks" },
  { id: "clippack", label: "Clip packs" },
];

export function LatestPacks() {
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("all");
  const activeIndex = tabs.findIndex((t) => t.id === tab);
  const visible = packs.filter((p) => tab === "all" || p.type === tab).slice(0, 8);

  return (
    <section id="latest" className="mx-auto max-w-6xl scroll-mt-24 px-5 sm:px-8">
      <SectionHeading
        eyebrow="Just uploaded"
        title="Latest packs"
        href="/packs"
        actions={
          <div role="tablist" aria-label="Pack type" className="relative grid grid-cols-3 rounded-full border border-white/[0.08] p-0.5 max-sm:flex-1">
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
                  "relative z-10 rounded-full px-3 py-1.5 text-[12px] font-medium whitespace-nowrap transition-colors duration-300",
                  tab === t.id ? "text-white" : "text-white/45 hover:text-white/80",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {visible.map((p, i) => (
          <div
            key={`${tab}-${p.id}`}
            className={cn("animate-fade-up", i >= 4 && "max-sm:hidden")}
            style={{ animationDelay: `${i * 55}ms` }}
          >
            <PackCard pack={p} className="h-full" />
          </div>
        ))}
      </div>
    </section>
  );
}
