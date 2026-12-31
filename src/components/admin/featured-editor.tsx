"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { findFeatured, saveHomepage } from "@/app/admin/content/actions";
import { primaryBtn } from "@/components/site/button-styles";
import { MAX_FEATURED, type FeaturedItem } from "@/lib/content-rules";
import { cn } from "@/lib/utils";
import { Panel } from "./admin-bits";
import { PickBox, PickThumb } from "./pick-box";
import { DoneNote } from "./user-controls";

const small = "grid size-9 place-items-center rounded-lg text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-20 disabled:hover:bg-transparent";

/** Homepage ke titles: jodo, hatao, upar / neeche, phir Save. Save se pehle kuch nahi badalta. */
export function FeaturedEditor({ saved }: { saved: FeaturedItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; items: FeaturedItem[]; failed: boolean } | null>(null);
  const dirty = items.length !== saved.length || items.some((i, n) => i.id !== saved[n].id);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      async () => {
        const r = await findFeatured(query).catch(() => null);
        if (live) setFound({ query, items: (r?.ok && r.value) || [], failed: !r?.ok });
      },
      query ? 250 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query]);

  const change = (next: FeaturedItem[]) => {
    setDone(null);
    setError(null);
    setItems(next);
  };
  const move = (i: number, by: 1 | -1) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    change(next);
  };

  async function save() {
    setBusy(true);
    setError(null);
    const r = await saveHomepage(items.map((i) => i.id)).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(r?.message ?? "Couldn't reach the server. Check your connection and try again.");
    setDone(r.message);
    router.refresh();
  }

  const options = (found?.items ?? []).filter((f) => !items.some((i) => i.id === f.id));
  return (
    <Panel title={`Titles (${items.length})`} text={`Pick up to ${MAX_FEATURED}, in the order you want.`}>
      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 lg:grid-cols-2">
        {items.length > 0 ? (
          <ol className="divide-y divide-white/[0.06]">
            {items.map((i, n) => (
              <li key={i.id} className="flex items-center gap-2.5 py-2">
                <span className="w-5 shrink-0 text-right text-[12.5px] text-white/45 tabular-nums">{n + 1}</span>
                <PickThumb item={i} className="h-12 w-9" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-white/90">{i.title}</span>
                  <span className="block truncate text-[12px] text-white/50">{i.sub}</span>
                  {i.note && <span className="block text-[12px] leading-snug text-amber-200">{i.note}</span>}
                </span>
                <span className="flex shrink-0">
                  <button type="button" aria-label={`Move ${i.title} up`} disabled={n === 0 || busy} onClick={() => move(n, -1)} className={small}>
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" aria-label={`Move ${i.title} down`} disabled={n === items.length - 1 || busy} onClick={() => move(n, 1)} className={small}>
                    <ArrowDown className="size-4" />
                  </button>
                  <button type="button" aria-label={`Remove ${i.title}`} disabled={busy} onClick={() => change(items.filter((x) => x.id !== i.id))} className={small}>
                    <X className="size-4" />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-xl border border-dashed border-white/12 px-4 py-8 text-center text-[13px] text-white/50">No title is picked, so the homepage goes by downloads.</p>
        )}
        <div className="min-w-0 max-lg:order-first">
          {items.length < MAX_FEATURED ? (
            <PickBox
              label="Add a title"
              placeholder="Search a title"
              query={query}
              onQuery={setQuery}
              loading={found?.query !== query}
              items={options.map((o) => ({ key: String(o.id), title: o.title, sub: o.sub, image: o.image }))}
              empty={found?.failed ? "The search didn't work. Type again." : found?.items.length ? "Already in the list." : "Nothing on L4 has this name."}
              onPick={(key) => {
                const item = options.find((o) => String(o.id) === key);
                if (item) change([...items, item]);
                setQuery("");
              }}
            />
          ) : (
            <p className="text-[13px] text-white/55">The list is full. Remove one to add another.</p>
          )}
        </div>
      </div>
      <div className="mt-4 flex min-h-10 flex-wrap items-center gap-3">
        {dirty && (
          <>
            <button type="button" disabled={busy} onClick={save} className={cn(primaryBtn, "h-10")}>
              {busy ? "Saving…" : "Save titles"}
            </button>
            <button type="button" disabled={busy} onClick={() => change(saved)} className="h-10 px-2 text-[13.5px] text-white/65 hover:text-white">
              Discard
            </button>
          </>
        )}
        <DoneNote text={done} />
        {error && (
          <p role="alert" className="text-[13px] text-rose-200">
            {error}
          </p>
        )}
      </div>
    </Panel>
  );
}
