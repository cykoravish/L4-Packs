"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Play, X } from "lucide-react";
import type { KitTutorial } from "@/lib/kit-pages";
import type { KitGroup } from "@/lib/kit-rules";

type Tutorial = KitTutorial;
import { filterText } from "@/lib/text-match";
import { cn } from "@/lib/utils";
import { countView } from "./view-beacon";
import { KitChip, KitToolbar } from "./kit";
import { Row } from "./row";
import { ToolbarSearch, ToolbarSelect } from "./toolbar";
import { ClearFilters } from "./empty-list";
import { oneOf, useUrlState } from "./use-url-state";

const levels: Tutorial["level"][] = ["Beginner", "Intermediate", "Advanced"];
const defaults = { q: "", app: "all", topic: "all", level: "all" };

/**
 * /tutorials: YouTube tutorials ke 16:9 cards (thumbnail + title + app + level). Admin link daalta hai,
 * title + thumbnail YouTube se aate hain (Phase D). Click = popup player (asli mein YouTube embed).
 */
export function TutorialGrid({ tutorials, topics: allTopics = [], limit }: { tutorials: Tutorial[]; topics?: KitGroup[]; limit?: number }) {
  const { values, set, active, clear } = useUrlState(defaults);
  const [open, setOpen] = useState<Tutorial | null>(null);

  const apps = [...new Set(tutorials.map((t) => t.app).filter(Boolean))];
  const app = oneOf(values.app, apps, "all");
  const topics = allTopics.filter((g) => tutorials.some((t) => t.topic?.id === g.id));
  const topic = oneOf(values.topic, topics.map((g) => g.id), "all");
  // Sirf wahi levels jinke tutorials hain; ek hi level ho toh filter bekaar
  const usedLevels = levels.filter((l) => tutorials.some((t) => t.level === l));
  const level = oneOf(values.level, usedLevels, "all" as Tutorial["level"] | "all");
  const list = limit
    ? tutorials.slice(0, limit)
    : filterText(tutorials, values.q, (t) => `${t.title} ${t.app} ${t.topic?.label ?? ""} ${t.channel}`).filter((t) => (app === "all" || t.app === app) && (topic === "all" || t.topic?.id === topic) && (level === "all" || t.level === level));

  return (
    <div>
      {!limit && (
        <div className="mb-6">
          <KitToolbar
            search={<ToolbarSearch className={cn(topics.length > 0 && usedLevels.length > 1 && "max-sm:basis-full")} value={values.q} onChange={(q) => set({ q })} placeholder="Search tutorials…" />}
            controls={
              <>
              {topics.length > 0 && (
                <ToolbarSelect
                  label="Topic"
                  value={topic}
                  onChange={(v) => set({ topic: v })}
                  options={[["all", "All topics"], ...topics.map((g) => [g.id, g.label] as [string, string])]}
                  className={cn("flex max-sm:flex-1", topic !== "all" && "ring-accent-400/50")}
                />
              )}
              {usedLevels.length > 1 && (
                <ToolbarSelect
                  label="Level"
                  value={level}
                  onChange={(v) => set({ level: v })}
                  options={[["all", "All levels"], ...usedLevels.map((l) => [l, l] as [string, string])]}
                  className={cn("flex max-sm:flex-1", level !== "all" && "ring-accent-400/50")}
                />
              )}
              </>
            }
            chips={
              <>
                <KitChip on={app === "all"} onClick={() => set({ app: "all" })} label="All apps" count={tutorials.length} />
                {apps.map((a) => (
                  <KitChip key={a} on={app === a} onClick={() => set({ app: a })} label={a} count={tutorials.filter((t) => t.app === a).length} />
                ))}
                {active > 0 && <ClearFilters count={active} onClear={clear} />}
              </>
            }
          />
        </div>
      )}

      {list.length > 0 ? (
        <ul className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {list.map((t, i) => (
            <li key={t.id} className={cn("cft-card", limit === 4 && "lg:max-2xl:nth-[4]:hidden")} style={{ ["--i" as string]: Math.min(i, 12) }}>
              <TutorialCard t={t} onOpen={setOpen} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
          {/* Abhi ek bhi file nahi: filter ka button bekaar hai */}
          <p className="font-display text-[18px] font-bold text-white">{tutorials.length === 0 ? "Nothing here yet" : "No tutorials match"}</p>
          {tutorials.length === 0 && <p className="mt-1.5 text-[13.5px] text-white/50">New videos drop here soon.</p>}
          {tutorials.length > 0 && (<button
            type="button"
            onClick={clear}
            className="mt-5 inline-flex h-9 items-center rounded-xl border border-white/12 px-4 text-[13px] text-white/80 hover:border-white/25 hover:text-white"
          >
            Clear filters
          </button>)}
        </div>
      )}

      <TutorialDialog tutorial={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function TutorialCard({ t, onOpen }: { t: Tutorial; onOpen: (t: Tutorial) => void }) {
  return (
    <button type="button" data-tilt onClick={() => {
        onOpen(t);
        countView("resource", t.id);
      }} className="group block w-full text-left outline-none">
      <span suppressHydrationWarning className="poster-frame img-skeleton relative block aspect-video overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.07] group-focus-visible:ring-2 group-focus-visible:ring-accent-400">
        <Image src={t.image} alt="" fill sizes="(min-width: 1536px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="poster-img object-cover" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <span aria-hidden className="poster-glare" />
        <span aria-hidden className="poster-edge" />
        <span className="absolute top-1/2 left-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white ring-1 ring-white/20 backdrop-blur-sm transition-[scale,background-color,color] duration-300 group-hover:scale-110 group-hover:bg-accent-400 group-hover:text-on-accent">
          <Play className="ml-0.5 size-5 fill-current" />
        </span>
        <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-white/90">{t.app}</span>
        {t.duration && <span className="absolute right-2 bottom-2 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10px] text-white/90">{t.duration}</span>}
      </span>
      <span className="mt-3 line-clamp-2 block text-[14.5px] leading-snug font-semibold text-white/90 transition-colors group-hover:text-accent-200">{t.title}</span>
      <span className="mt-1 flex items-center gap-2 text-[12px] text-white/55">
        <Level level={t.level} />
        {[t.topic?.label, t.channel, t.ago].filter(Boolean).join(" · ")}
      </span>
    </button>
  );
}

/** Homepage ki row: Beginner se Advanced (page khud chunta hai) */
export function TutorialRow({ tutorials }: { tutorials: Tutorial[] }) {
  const [open, setOpen] = useState<Tutorial | null>(null);
  return (
    <>
      <Row title="Tutorials" text="From your first cut to advanced effects." href="/tutorials" linkLabel="All tutorials">
        {tutorials.map((t) => (
          <li key={t.id} className="w-[clamp(248px,24vw,350px)] shrink-0 snap-start">
            <TutorialCard t={t} onOpen={setOpen} />
          </li>
        ))}
      </Row>
      <TutorialDialog tutorial={open} onClose={() => setOpen(null)} />
    </>
  );
}

function Level({ level }: { level: Tutorial["level"] }) {
  return (
    <span className={cn("rounded px-1.5 py-px text-[11px]", level === "Beginner" ? "bg-accent-400/12 text-accent-300" : level === "Intermediate" ? "bg-sky-400/10 text-sky-200" : "bg-rose-400/10 text-rose-200")}>
      {level}
    </span>
  );
}

/** Popup player: YouTube embed (youtube-nocookie), sirf popup khulne pe load hota hai. Khud play nahi hota (client, 27 Dec) */
function TutorialDialog({ tutorial, onClose }: { tutorial: Tutorial | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (tutorial && !d.open) d.showModal();
    if (!tutorial && d.open) d.close();
  }, [tutorial]);

  const t = tutorial;
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="cfs-modal m-auto w-[min(100%-1.5rem,980px)] max-w-none overflow-visible bg-transparent p-0 text-white outline-none"
    >
      {t && (
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0e0f10]">
          <div className="relative aspect-video bg-black">
            <Image src={t.image} alt="" fill sizes="980px" className="object-cover opacity-45" />
            {t.videoId ? (
              <iframe
                key={t.videoId}
                src={`https://www.youtube-nocookie.com/embed/${t.videoId}?rel=0`}
                title={t.title}
                allow="encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="absolute inset-0 size-full"
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-center">
                <span className="cfs-play mx-auto grid size-16 place-items-center rounded-full bg-accent-400 text-on-accent">
                  <Play className="ml-1 size-7 fill-current" />
                </span>
              </div>
            )}
            <button type="button" onClick={onClose} aria-label="Close" className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-black/60 text-white/80 backdrop-blur-sm hover:text-white">
              <X className="size-4" />
            </button>
          </div>
          <div className="p-4 sm:px-5">
            <p className="font-display text-[17px] font-bold tracking-[-0.015em]">{t.title}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-white/55">
              <Level level={t.level} /> {[t.app, t.duration, t.channel].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      )}
    </dialog>
  );
}
