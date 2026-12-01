"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Download } from "lucide-react";
import { getCategory, type CategoryId } from "@/lib/mock-data";
import { pictures } from "@/lib/mock-resources";
import { FilterChip } from "@/components/browse/filter-chip";
import { cn, formatCount } from "@/lib/utils";

/** /pictures: category chips + square tiles. Tile pe click = download (demo: bas tick dikhata hai) */
export function PictureGrid() {
  const [category, setCategory] = useState<"all" | CategoryId>("all");
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (!saved) return;
    const t = window.setTimeout(() => setSaved(null), 1600);
    return () => window.clearTimeout(t);
  }, [saved]);

  const cats = [...new Set(pictures.map((p) => p.category))];
  const list = pictures.filter((p) => category === "all" || p.category === category);

  return (
    <div className="shell mt-8">
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 sm:flex-wrap">
        <FilterChip active={category === "all"} count={pictures.length} onClick={() => setCategory("all")}>
          All
        </FilterChip>
        {cats.map((c) => (
          <FilterChip
            key={c}
            active={category === c}
            count={pictures.filter((p) => p.category === c).length}
            onClick={() => setCategory(c)}
          >
            {getCategory(c).plural}
          </FilterChip>
        ))}
      </div>

      <ul className="scroll-reveal mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
        {list.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => setSaved(p.id)}
              aria-label={`Download ${p.title} picture`}
              className="group/pic relative block aspect-square w-full overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.08] transition-[translate,box-shadow] duration-500 ease-(--ease-out-expo) outline-none hover:-translate-y-1 hover:shadow-[0_22px_40px_-22px_rgb(0_0_0/0.95)] hover:ring-white/25 focus-visible:ring-2 focus-visible:ring-accent-400"
            >
              <Image
                src={p.image}
                alt=""
                fill
                // 16:9 image square tile mein crop hoti hai, isliye tile se ~1.8x chaudi image chahiye
                sizes="(min-width: 1536px) 26vw, (min-width: 1280px) 30vw, (min-width: 1024px) 36vw, (min-width: 640px) 60vw, 90vw"
                quality={70}
                className="object-cover transition-transform duration-700 ease-(--ease-out-expo) group-hover/pic:scale-[1.07]"
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-70 transition-opacity duration-500 group-hover/pic:opacity-100" />
              <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[10.5px] text-white/90 backdrop-blur-sm">
                ↓ {formatCount(p.downloads)}
              </span>
              <span className="absolute right-2 bottom-2 left-14 truncate text-right text-[11.5px] font-medium text-white/90 opacity-0 transition-opacity duration-500 group-hover/pic:opacity-100">
                {p.title}
              </span>
              <span
                className={cn(
                  "absolute top-2 right-2 grid size-8 place-items-center rounded-full transition-all duration-300",
                  saved === p.id
                    ? "scale-100 bg-accent-400 text-on-accent opacity-100"
                    : "scale-90 bg-white text-ink-950 opacity-0 group-hover/pic:scale-100 group-hover/pic:opacity-100",
                )}
              >
                {saved === p.id ? <Check className="size-4" /> : <Download className="size-4" />}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="mt-4 min-h-5 text-center text-[12.5px] text-white/40">
        {saved ? "Demo build: pictures download here once files are uploaded." : "Tap any picture to download it."}
      </p>
    </div>
  );
}
