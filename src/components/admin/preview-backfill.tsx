"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { finishPreview, previewJob } from "@/app/admin/content/actions";
import { primaryBtn } from "@/components/site/button-styles";
import { recordClip, recordMontage, recordPack, storePreview } from "@/lib/preview-maker";
import { cn, countOf } from "@/lib/utils";

/** Bina preview wale purane packs: ek ke baad ek, isi tab mein. Beech mein band karo toh baaki agli baar. */
export function PreviewBackfill({ count }: { count: number }) {
  const router = useRouter();
  const [now, setNow] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const stop = useRef(false);
  useEffect(() => () => void (stop.current = true), []);

  async function run() {
    stop.current = false;
    setReport(null);
    const seen: number[] = [], failed: string[] = [];
    let made = 0, problem: string | null = null;
    while (!stop.current) {
      setNow(`Getting the next pack (${made} of ${count} done)`);
      const r = await previewJob(seen).catch(() => null);
      if (!r?.ok) {
        problem = r?.message ?? "Couldn't reach the server. Try again.";
        break;
      }
      const job = r.value;
      if (!job) break;
      seen.push(job.id);
      const label = `${job.title} (${made + 1} of ${Math.max(count, made + 1)})`;
      setNow(label);
      let clips: { n: number; src: string }[] = [];
      let preview: string | null = null, any = false;
      const save = async () => {
        const saved = await finishPreview(job.id, preview, clips).catch(() => null);
        if (!saved?.ok) problem = saved?.message ?? "Couldn't reach the server. Try again.";
        else [any, preview, clips] = [true, null, []];
        return !problem;
      };
      if (job.file) preview = await storePreview(await recordPack(job.file));
      else {
        if (job.needsPack) preview = await storePreview(await recordMontage(job.clips.map((c) => c.url)));
        for (const c of job.clips) {
          if (c.done || stop.current) continue;
          setNow(`${label}, clip ${c.n} of ${job.clips.length}`);
          const src = await storePreview(await recordClip(c.url));
          if (src) clips.push({ n: c.n, src });
          // Bada pack: beech mein tab band ho toh bana hua kaam na jaaye
          if (clips.length >= 5 && !(await save())) break;
        }
      }
      if (problem || ((preview || clips.length) && !(await save()))) break;
      if (any) made++;
      else failed.push(job.title);
    }
    setNow(null);
    setReport([`${countOf(made, "pack")} done`, failed.length ? `This browser can't play ${[...new Set(failed)].slice(0, 5).join("; ")}${new Set(failed).size > 5 ? ` and ${new Set(failed).size - 5} more` : ""}` : null, problem].filter(Boolean).join(". "));
    router.refresh();
  }

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
      <div className="min-w-0 flex-1 basis-72 text-[13.5px] leading-snug">
        <p className="text-white/90">{countOf(count, "pack")} without a preview video</p>
        <p role="status" className="mt-1 text-[12.5px] text-white/55">
          {now ?? report ?? "Your browser makes a short silent preview from each file, about half a minute per pack. Keep this tab open and in front."}
        </p>
      </div>
      <button type="button" onClick={() => (now ? (stop.current = true) : void run())} className={now ? "h-11 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 hover:border-white/30" : cn(primaryBtn, "h-11")}>
        {now ? "Stop after this one" : "Make previews"}
      </button>
    </div>
  );
}
