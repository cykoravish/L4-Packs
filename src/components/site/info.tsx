import { ChevronDown, ChevronRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { policiesUpdated } from "@/lib/business";
import { cn } from "@/lib/utils";
import { legalLinks } from "./site-nav";

/**
 * Info pages (Premium, Support, Advertise, About, Contact, Legal: 12 Dec) ke chhote building blocks.
 * Header ke liye PageHeader hi use hota hai, taaki saari site ek jaisi lage.
 */

export function InfoSection({
  id,
  eyebrow,
  title,
  text,
  className,
  children,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  text?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={cn("shell mt-20 scroll-mt-24", className)}>
      {eyebrow && <p className="eyebrow text-[10.5px] text-accent-300/80">{eyebrow}</p>}
      <h2 className="mt-2 font-display text-[clamp(1.5rem,2.4vw,1.9rem)] leading-tight font-bold tracking-[-0.025em]">
        {title}
      </h2>
      {text && <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-white/55">{text}</p>}
      <div className="mt-7">{children}</div>
    </section>
  );
}

/** Seedha-saadha FAQ: native <details>, JS nahi */
export function Faq({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  return (
    <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.08] bg-white/[0.02]">
      {items.map((it) => (
        <details key={it.q} className="group/faq px-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[14.5px] text-white/90">
            {it.q}
            <ChevronDown className="size-4 shrink-0 text-white/40 transition-transform duration-300 group-open/faq:rotate-180" />
          </summary>
          <div className="-mt-1 pb-5 text-[13.5px] leading-relaxed text-white/55">{it.a}</div>
        </details>
      ))}
    </div>
  );
}

export type LegalSection = { id: string; title: string; body: React.ReactNode };

/**
 * Terms / Privacy / Refunds / Delivery / DMCA ka layout: left mein sticky "On this page" (lg+), right mein
 * article, uske neeche baaki policies ke links.
 */
export function LegalPage({
  title,
  path,
  intro,
  sections,
}: {
  title: string;
  path: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  const related = [...legalLinks.filter((l) => l.href !== path), { label: "Contact", href: "/contact" }];
  return (
    <div className="pt-14 [--shell-max:1180px]">
      <header className="shell cfh-in pt-8 sm:pt-12">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-white/45">
          <Link href="/" className="hover:text-white">Home</Link>
          <ChevronRight className="size-3.5" />
          <span>Legal</span>
          <ChevronRight className="size-3.5" />
          <span className="text-white/70">{title}</span>
        </nav>
        <h1 className="mt-5 font-display text-[clamp(2rem,4.4vw,3.2rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
          {title}
        </h1>
        <p className="mt-4 font-mono text-[11.5px] text-white/45">Last updated {policiesUpdated}</p>
      </header>

      <div className="shell mt-12 grid grid-cols-1 gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <aside className="max-lg:hidden">
          <nav aria-label="On this page" className="sticky top-24">
            <p className="eyebrow text-[10px] text-white/35">On this page</p>
            <ol className="mt-3 space-y-1 border-l border-white/[0.08]">
              {sections.map((s, i) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="-ml-px flex gap-2.5 border-l border-transparent py-1 pl-3.5 text-[12.5px] text-white/50 transition-colors hover:border-accent-400 hover:text-white"
                  >
                    <span className="font-mono text-[10.5px] text-white/30">{String(i + 1).padStart(2, "0")}</span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
            <p className="eyebrow mt-8 text-[10px] text-white/35">Also read</p>
            <ul className="mt-3 space-y-1.5">
              {related.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="text-[12.5px] text-white/50 hover:text-white">
                    {r.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="cfh-in min-w-0 max-w-[720px] [animation-delay:80ms]">
          <div className="text-[15px] leading-relaxed text-white/70">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="mt-12 scroll-mt-24 border-t border-white/[0.07] pt-8">
              <h2 className="flex items-baseline gap-3 font-display text-[1.25rem] font-bold tracking-[-0.02em]">
                <span className="font-mono text-[11px] font-normal text-accent-300/80">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </h2>
              <div className="legal-body mt-4 space-y-3 text-[14px] leading-relaxed text-white/60">{s.body}</div>
            </section>
          ))}
          {/* lg se neeche left column nahi dikhta */}
          <nav aria-label="Also read" className="mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/[0.07] pt-6 text-[13px] lg:hidden">
            {related.map((r) => (
              <Link key={r.href} href={r.href} className="text-white/60 hover:text-white">
                {r.label}
              </Link>
            ))}
          </nav>
        </article>
      </div>
    </div>
  );
}
