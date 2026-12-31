import { Check, ChevronRight } from "lucide-react";
import type { Waiting } from "@/lib/admin-nav";
import { AdminLink as Link } from "./admin-link";

// Sabse zaroori pehle. [key, ek, zyada, link]
const kinds: [keyof Waiting, string, string, string][] = [
  ["reports", "open report", "open reports", "/admin/reports"],
  ["tickets", "open ticket", "open tickets", "/admin/tickets"],
  ["approvals", "upload to approve", "uploads to approve", "/admin/approvals"],
  ["sources", "new title to approve", "new titles to approve", "/admin/sources?view=waiting"],
  ["applications", "application", "applications", "/admin/applications"],
  ["creators", "flagged download", "flagged downloads", "/admin/creators/flagged"],
  ["messages", "new message", "new messages", "/admin/messages"],
  ["requests", "request in the queue", "requests in the queue", "/admin/requests"],
];

/** Overview ke upar: jo cheezein is bande ka intezaar kar rahi hain, ek hi jagah. Khaali ho toh ek chhoti line. */
export function NeedsYou({ counts }: { counts: Waiting }) {
  const items = kinds.flatMap(([key, one, many, href]) => (counts[key] ? [{ key, n: counts[key], label: counts[key] === 1 ? one : many, href }] : []));
  return (
    <section aria-label="Waiting for you" className="mt-6">
      {items.length ? (
        <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-accent-400/20 bg-white/[0.07] lg:flex lg:flex-wrap">
          {items.map((i) => (
            <li key={i.key} className="grow bg-[#0f110c] last:odd:col-span-2">
              <Link href={i.href} className="group flex h-full min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-accent-400/[0.06]">
                <span className="font-display text-[1.35rem] leading-none font-bold text-accent-300 tabular-nums">{i.n.toLocaleString("en-US")}</span>
                <span className="min-w-0 flex-1 text-[13px] leading-snug text-white/75 group-hover:text-white">{i.label}</span>
                <ChevronRight aria-hidden className="size-4 shrink-0 text-white/30 transition-transform max-sm:hidden group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 text-[13.5px] text-white/55">
          <Check aria-hidden className="size-4 text-accent-300" /> Nothing is waiting for you.
        </p>
      )}
    </section>
  );
}
