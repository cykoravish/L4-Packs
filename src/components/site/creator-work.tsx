"use client";

import type { Pack } from "@/lib/catalog";
import { kitTabs, type KitItems } from "@/lib/kit-pages";
import { cn } from "@/lib/utils";
import { EmptyList, ShowMore } from "./empty-list";
import { KitResults } from "./kit-results";
import { PackLibrary } from "./pack-library";
import { oneOf, pageOf, useUrlState } from "./use-url-state";

const PAGE = 24;
const defaults = { show: "", page: "1" };

/** Creator profile (client, 27 Dec: "resource tabs"): Packs, Music, SFX… sirf wahi tabs jinme unka kaam hai */
export function CreatorWork({ name, packs, kit }: { name: string; packs: Pack[]; kit: KitItems }) {
  const { values, set } = useUrlState(defaults);
  const tabs = [{ id: "packs" as const, label: "Packs", count: packs.length }, ...kitTabs.map((k) => ({ id: k.id, label: k.label, count: kit[k.id].length }))].filter((t) => t.count > 0);
  if (!tabs.length) return <EmptyList title={`${name} hasn't published anything yet`} text="Need something now? Request it." />;
  const show = oneOf(values.show, tabs.map((t) => t.id), tabs[0].id);
  const limit = PAGE * pageOf(values.page);
  const tab = tabs.find((t) => t.id === show)!;

  return (
    <div>
      {tabs.length > 1 && (
        <div role="group" aria-label="What to show" className="cfs-chips no-scrollbar -mx-(--gutter) mb-4 overflow-x-auto border-b border-white/[0.09] px-(--gutter)">
          <div className="flex w-max gap-6">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={show === t.id}
                onClick={() => set({ show: t.id })}
                className={cn("-mb-px flex h-11 items-center gap-2 border-b-2 text-[14px] whitespace-nowrap transition-colors", show === t.id ? "border-accent-400 font-semibold text-white" : "border-transparent text-white/60 hover:text-white")}
              >
                {t.label} <span className={cn("text-[12px] tabular-nums", show === t.id ? "text-accent-300" : "text-white/45")}>{t.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {show === "packs" ? (
        <PackLibrary packs={packs} name={name} />
      ) : (
        <>
          <KitResults id={show} items={kit} limit={limit} />
          <ShowMore left={tab.count - limit} onMore={() => set({ page: String(limit / PAGE + 1) })} />
        </>
      )}
    </div>
  );
}
