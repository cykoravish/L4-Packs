"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MessageSquarePlus } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import type { CategoryId, PackType, Quality } from "@/lib/catalog";
import type { ListPack } from "./pack-bits";
import { useSiteData } from "./site-data";
import { cn } from "@/lib/utils";
import { PackTicket } from "./cf";
import { KitChip } from "./kit";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";

const PAGE = 24;
const qualities: Quality[] = ["4K", "2K", "1080p", "REMUX"];

type Sort = "newest" | "downloads" | "size";
const sortLabels: [Sort, string][] = [
  ["newest", "Newest"],
  ["downloads", "Most downloaded"],
  ["size", "Biggest"],
];

const isType = (v: string | null): v is PackType => v === "scenepack" || v === "clippack";

// Phone pe dono selects aadhi-aadhi width (search upar poori line), badi width pe apne size ke
const sel = "flex flex-1 @min-[560px]:flex-none [&>select]:w-full";

/**
 * /packs: saare packs ek library mein. Toolbar = search (character / title), category, sort, count;
 * neeche chips = type (URL mein `?type=`, taaki "Scenepacks" / "Clip packs" ka link seedha khule) + quality.
 */
export function PackLibrary({ packs }: { packs: ListPack[] }) {
  const { categories } = useSiteData();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const typeParam = params.get("type");
  const type: "all" | PackType = isType(typeParam) ? typeParam : "all";

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | CategoryId>("all");
  const [quality, setQuality] = useState<"all" | Quality>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [visible, setVisible] = useState(PAGE);

  // Ek baar: title + category + ghante (filter / sort ke liye)
  const rows = useMemo(
    () =>
      packs.map((p) => ({ p, title: p.sourceTitle.toLowerCase(), category: p.category, hours: p.hours })),
    [packs],
  );

  const update = (fn: () => void) => {
    fn();
    setVisible(PAGE);
  };
  const setType = (next: "all" | PackType) =>
    update(() => router.replace(next === "all" ? pathname : `${pathname}?type=${next}`, { scroll: false }));

  const q = query.trim().toLowerCase();
  const results = rows
    .filter(
      (r) =>
        (type === "all" || r.p.type === type) &&
        (category === "all" || r.category === category) &&
        (quality === "all" || r.p.quality === quality) &&
        (!q || r.p.character.toLowerCase().includes(q) || r.title.includes(q)),
    )
    .sort((a, b) =>
      sort === "newest" ? a.hours - b.hours || b.p.downloads - a.p.downloads : sort === "downloads" ? b.p.downloads - a.p.downloads : b.p.sizeGb - a.p.sizeGb,
    );
  const shown = results.slice(0, visible);
  const filtered = q !== "" || type !== "all" || category !== "all" || quality !== "all";

  const reset = () => {
    update(() => {
      setQuery("");
      setCategory("all");
      setQuality("all");
    });
    if (type !== "all") setType("all");
  };

  return (
    <div className="shell">
      {/* -------- Toolbar -------- */}
      <div className="@container z-30 -mx-1.5 rounded-2xl border border-white/[0.07] bg-[#0c0d0e]/[0.97] p-1.5 shadow-[0_18px_40px_-26px_rgb(0_0_0/0.9)] backdrop-blur-xl md:sticky md:top-[62px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <ToolbarSearch
            value={query}
            onChange={(v) => update(() => setQuery(v))}
            placeholder="Search a character or title…"
            className="basis-full @min-[560px]:basis-auto"
          />
          <ToolbarSelect
            label="Category"
            value={category}
            onChange={(v) => update(() => setCategory(v as "all" | CategoryId))}
            options={[["all", "All categories"], ...categories.filter((c) => c.titles > 0).map((c) => [c.id, c.plural] as [string, string])]}
            className={cn(sel, category !== "all" && "ring-accent-400/50")}
          />
          <ToolbarSelect label="Sort" value={sort} onChange={(v) => update(() => setSort(v as Sort))} options={sortLabels} className={sel} />
          <span className="hidden px-2 font-mono text-[11px] whitespace-nowrap text-white/40 @min-[640px]:inline">
            <span className="text-white/80">{results.length}</span> {results.length === 1 ? "pack" : "packs"}
          </span>
        </div>
        <div className="cfs-chips no-scrollbar mt-1.5 flex items-center gap-1 overflow-x-auto">
          <KitChip on={type === "all"} onClick={() => setType("all")} label="All packs" />
          <KitChip on={type === "scenepack"} onClick={() => setType("scenepack")} label="Scenepacks" />
          <KitChip on={type === "clippack"} onClick={() => setType("clippack")} label="Clip packs" />
          <span aria-hidden className="mx-1.5 h-4 w-px shrink-0 bg-white/10" />
          {qualities.map((ql) => (
            <KitChip key={ql} on={quality === ql} onClick={() => update(() => setQuality(quality === ql ? "all" : ql))} label={ql} />
          ))}
        </div>
      </div>

      {/* -------- Grid -------- */}
      {shown.length > 0 ? (
        <ul key={`${type}-${category}-${quality}-${sort}`} className="cfs-swap mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 min-[1800px]:grid-cols-6">
          {shown.map(({ p }) => (
            <li key={p.id}>
              <PackTicket p={p} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
          <p className="font-display text-[18px] font-bold text-white">{q ? `No packs for “${query.trim()}” yet` : "No packs match these filters"}</p>
          <p className="mt-1.5 text-[13.5px] text-white/50">Request it and we&apos;ll put it in the next drop.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {q && (
              <Link
                href={`/request?q=${encodeURIComponent(query.trim())}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent-400 px-4 text-[13px] font-semibold text-on-accent"
              >
                <MessageSquarePlus className="size-4" /> Request “{query.trim()}”
              </Link>
            )}
            {filtered && (
              <button type="button" onClick={reset} className="inline-flex h-9 items-center rounded-xl border border-white/12 px-4 text-[13px] text-white/75 hover:border-white/25 hover:text-white">
                Clear filters
              </button>
            )}
          </div>
        </div>
      )}

      {results.length > visible && (
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE)}
            className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-white/12 px-5 text-[13px] font-medium text-white/85 transition-colors hover:border-accent-400/50 hover:text-white"
          >
            Show more
            <span className="font-mono text-[11px] text-white/40">{results.length - visible} left</span>
          </button>
        </div>
      )}
    </div>
  );
}
