import { LayoutGrid, MessageSquarePlus } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";

const quiet = "inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/12 px-4 text-[13px] text-white/75 transition-colors hover:border-white/25 hover:text-white";

/**
 * List khaali: aage kya karna hai, hamesha saaf (client 26 Dec: khaali category pe sirf text tha, Request ka button nahi).
 * `query`: jo dhoondha (request form mein pehle se bhara). `onClear`: filters lage hain. `browse`: dusri categories ka link.
 */
export function EmptyList({ title, text, query, onClear, browse }: { title: string; text?: string; query?: string; onClear?: () => void; browse?: boolean }) {
  const q = query?.trim();
  return (
    <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-white/10 px-6 py-14 text-center">
      <p className="max-w-full font-display text-[18px] font-bold break-words text-white">{title}</p>
      <p className="mt-1.5 text-[13.5px] text-white/50">{text ?? "Request it and we'll put it in the next drop."}</p>
      <div className="mt-5 flex max-w-full flex-wrap justify-center gap-2">
        <Link
          href={q ? `/request?q=${encodeURIComponent(q)}` : "/request"}
          className="inline-flex h-10 max-w-full items-center gap-1.5 rounded-xl bg-accent-400 px-4 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-300"
        >
          <MessageSquarePlus className="size-4 shrink-0" /> <span className="truncate">{q ? `Request “${q}”` : "Request a pack"}</span>
        </Link>
        {onClear && (
          <button type="button" onClick={onClear} className={quiet}>
            Clear filters
          </button>
        )}
        {browse && (
          <Link href="/#library" className={quiet}>
            <LayoutGrid className="size-4" /> Browse other categories
          </Link>
        )}
      </div>
    </div>
  );
}

/** List ke neeche "Show more" + kitne baaki. Kuch baaki nahi = kuch nahi dikhta */
export function ShowMore({ left, onMore }: { left: number; onMore: () => void }) {
  if (left <= 0) return null;
  return (
    <div className="mt-8 flex justify-center">
      <button
        type="button"
        onClick={onMore}
        className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/12 px-6 text-[13.5px] font-medium text-white/85 transition-colors hover:border-white/30 hover:text-white"
      >
        Show more <span className="text-[12.5px] font-normal text-white/50">{left} left</span>
      </button>
    </div>
  );
}

/** Toolbar ke neeche: kitne mile + filters hatao (filters lage hon tabhi) */
export function ClearFilters({ count, onClear }: { count: number; onClear: () => void }) {
  return (
    <button type="button" onClick={onClear} className="h-8 shrink-0 rounded-lg px-2.5 text-[12.5px] whitespace-nowrap text-accent-300 transition-colors hover:bg-white/[0.05] hover:text-accent-200">
      Clear {count === 1 ? "filter" : "filters"}
    </button>
  );
}
