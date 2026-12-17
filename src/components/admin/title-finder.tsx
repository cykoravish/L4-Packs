"use client";

import { useState } from "react";
import { LoaderCircle, Search } from "lucide-react";
import { findExisting, findTitles, gameDetails } from "@/app/admin/sources/actions";
import { searchAniList } from "@/lib/anilist";
import { providerFor, providerName, type FoundTitle } from "@/lib/source-info";
import { AdminLink as Link } from "./admin-link";

/**
 * Title dhundho (AniList / TMDB / Steam) → form apne aap bharta hai. Chunte hi dekhta hai ki yeh title
 * pehle se toh nahi hai, taaki poora form bharne ke baad pata na chale.
 */
export function TitleFinder({ categoryId, start = "", onPick }: { categoryId: string; start?: string; onPick: (t: FoundTitle) => void }) {
  const [q, setQ] = useState(start);
  const [busy, setBusy] = useState<"search" | string | null>(null); // ya chune hue title ka ref
  const [items, setItems] = useState<FoundTitle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exists, setExists] = useState<Awaited<ReturnType<typeof findExisting>>>(null);
  const provider = providerFor(categoryId);

  async function search() {
    const query = q.trim();
    if (!query || busy) return;
    setBusy("search");
    setError(null);
    setExists(null);
    try {
      const r =
        categoryId === "anime" || categoryId === "manga"
          ? await searchAniList(query, categoryId)
          : await findTitles(query, categoryId === "game" ? "game" : categoryId === "movie" ? "movie" : categoryId === "series" ? "tv" : "person");
      setItems(r.ok ? r.items : null);
      if (!r.ok) setError(r.message);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(null);
  }

  async function pick(t: FoundTitle) {
    if (busy) return;
    setBusy(t.ref);
    setError(null);
    try {
      const found = await findExisting(t.ref);
      setExists(found);
      if (!found) {
        const extra = provider === "steam" ? await gameDetails(t.ref) : null;
        onPick({ ...t, ...extra });
        setItems(null);
      }
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    setBusy(null);
  }

  return (
    <div>
      <div className="flex gap-2">
        <input
          type="text"
          enterKeyHint="search"
          aria-label={`Search ${providerName[provider]}`}
          placeholder={`Search ${providerName[provider]}`}
          maxLength={100}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault(); // bahar wala form save na ho
            search();
          }}
          className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0f1011] px-3.5 text-[16px] outline-none transition-colors placeholder:text-white/40 focus:border-accent-400/60 sm:text-[14px]"
        />
        <button
          type="button"
          onClick={search}
          disabled={!q.trim() || busy !== null}
          className="flex h-11 shrink-0 items-center gap-2 rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-40"
        >
          {busy === "search" ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}
          Search
        </button>
      </div>

      <div aria-live="polite">
        {error && <p className="mt-3 text-[13px] text-amber-200">{error}</p>}
        {exists && (
          <p className="mt-3 text-[13px] text-amber-200">
            Already added as{" "}
            {exists.slug ? (
              <>
                <Link href={`/admin/sources/${exists.slug}`} className="font-medium underline underline-offset-2">
                  {exists.title}
                </Link>
                .
              </>
            ) : (
              `${exists.title}. ${exists.hidden ? "It's hidden, so ask the owner to show it." : "Search for it in the upload form."}`
            )}
          </p>
        )}
        {items?.length === 0 && <p className="mt-3 text-[13px] text-white/55">Nothing found. Try another spelling, or fill it in by hand.</p>}
      </div>

      {items && items.length > 0 && (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {items.map((t) => (
            <li key={t.ref}>
              <button
                type="button"
                onClick={() => pick(t)}
                disabled={busy !== null}
                className="flex w-full items-center gap-3 rounded-xl border border-white/[0.07] p-2 text-left transition-colors hover:border-white/25 disabled:opacity-60"
              >
                <span className="relative grid h-[66px] w-11 shrink-0 place-items-center overflow-hidden rounded-md bg-white/[0.05]">
                  {t.poster && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.poster} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
                  )}
                  {busy === t.ref && <LoaderCircle className="relative size-5 animate-spin text-white" />}
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[13.5px] font-medium text-white/90">{t.title}</span>
                  {t.year && <span className="mt-0.5 block text-[12px] text-white/50">{t.year}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
