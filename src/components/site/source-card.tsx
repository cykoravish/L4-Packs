import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { StatusBadge } from "@/components/ui/badges";
import { posterFrameClass } from "@/components/ui/poster-card";
import { getCategory, type Source } from "@/lib/mock-data";
import { cn, formatCount } from "@/lib/utils";

// Pack page ka source section (client, 12 Dec): poster, naam, year, category + "View all packs" button.
// "aside" = 2xl+ pe left column (sticky), "strip" = chhote screens pe ek patli horizontal card.
// Morph name yahan nahi lagate: dono layouts ek saath DOM mein hain (ek hidden), duplicate naam transition tod deta.
export function SourceCard({
  source,
  packs,
  layout,
  className,
}: {
  source: Source;
  packs: number;
  layout: "aside" | "strip";
  className?: string;
}) {
  const category = getCategory(source.category);
  const href = `/source/${source.slug}`;
  const facts = [
    { label: "Category", value: category.label },
    {
      label: category.people ? "Active since" : "Released",
      value: String(source.year),
    },
    { label: category.groupLabel, value: String(source.characters.length) },
    { label: "Downloads", value: formatCount(source.downloads) },
  ];

  const poster = (
    <div
      data-tilt
      className={layout === "aside" ? "w-full" : "w-16 shrink-0 sm:w-20"}
    >
      <Link
        href={href}
        aria-label={`${source.title}: all packs`}
        suppressHydrationWarning
        className={cn(
          posterFrameClass("card"),
          "block rounded-xl shadow-[0_24px_50px_-24px_rgb(0_0_0/0.9)]",
        )}
      >
        <Image
          src={source.poster}
          alt={`${source.title} poster`}
          fill
          sizes={layout === "aside" ? "240px" : "80px"}
          className={cn(
            "poster-img object-cover",
            category.people && "object-top",
          )}
        />
        <div className="poster-glare" />
        <div className="poster-edge" />
        {layout === "aside" && source.status && (
          <StatusBadge
            status={source.status}
            className="poster-badge absolute top-2 left-2"
          />
        )}
      </Link>
    </div>
  );

  const button = (
    <Link
      href={href}
      className={cn(
        "group inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors",
        layout === "aside"
          ? "h-10 w-full bg-white/[0.06] text-[13px] text-white ring-1 ring-white/10 hover:bg-accent-400 hover:text-on-accent hover:ring-accent-400"
          : "h-9 shrink-0 px-3.5 text-[12.5px] text-accent-300 ring-1 ring-accent-400/30 hover:bg-accent-400/10",
      )}
    >
      {layout === "aside" ? (
        `All ${packs} packs`
      ) : (
        <>
          <span className="max-sm:hidden">All {packs} packs</span>
          <span className="sm:hidden">All packs</span>
        </>
      )}
      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );

  if (layout === "strip") {
    return (
      <div
        className={cn(
          "flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 pr-4",
          className,
        )}
      >
        {poster}
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[9.5px] tracking-[0.16em] text-white/40 uppercase">
            From the{" "}
            {category.people ? "profile" : category.label.toLowerCase()}
          </p>
          <Link
            href={href}
            className="mt-1 block truncate font-display text-[17px] leading-tight font-bold tracking-[-0.02em] hover:text-accent-300"
          >
            {source.title}
          </Link>
          <p className="mt-1 truncate font-mono text-[11px] text-white/45">
            {category.label} · {source.year} · {packs} packs
          </p>
        </div>
        {button}
      </div>
    );
  }

  return (
    <div className={cn("cfh-in [animation-delay:40ms]", className)}>
      <p className="mb-2.5 font-mono text-[9.5px] tracking-[0.16em] text-white/40 uppercase">
        From the {category.people ? "profile" : category.label.toLowerCase()}
      </p>
      {poster}
      <Link
        href={href}
        className="mt-4 block font-display text-[19px] leading-[1.1] font-bold tracking-[-0.02em] text-balance hover:text-accent-300"
      >
        {source.title}
      </Link>
      <dl className="mt-3 divide-y divide-white/[0.06] text-[12.5px]">
        {facts.map((f) => (
          <div
            key={f.label}
            className="flex items-baseline justify-between gap-3 py-1.5"
          >
            <dt className="text-white/45">{f.label}</dt>
            <dd className="truncate text-right text-white/85">{f.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">{button}</div>
    </div>
  );
}
