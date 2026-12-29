"use client";

import type { Pack } from "@/lib/catalog";
import { PackTicket } from "./cf";
import { EmptyList, ShowMore } from "./empty-list";
import { PackToolbar, usePackFilters } from "./pack-filters";

/** Filter hone wali packs ki grid: /packs aur creator profile. `name`: kis creator ke (khaali text ke liye) */
export function PackLibrary({ packs, name }: { packs: Pack[]; name?: string }) {
  const f = usePackFilters(packs);
  const q = f.query.trim();

  return (
    <div>
      {packs.length > 0 && <PackToolbar f={f} placeholder={name ? `Search ${name}'s packs…` : "Search a character, title or tag…"} />}
      {f.results.length > 0 ? (
        <ul key={f.key} className="cfs-swap mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5">
          {f.results.slice(0, f.limit).map((p) => (
            <li key={p.id}>
              <PackTicket p={p} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyList title={!packs.length ? "No packs here yet" : q ? `No packs for “${q}” yet` : "No packs match these filters"} query={q} onClear={f.active ? f.clear : undefined} />
      )}
      <ShowMore left={f.results.length - f.limit} onMore={f.more} />
    </div>
  );
}
