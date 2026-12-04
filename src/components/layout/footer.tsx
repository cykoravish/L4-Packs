import { IntentLink as Link } from "@/components/ui/intent-link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { DiscordIcon, InstagramIcon } from "@/components/ui/brand-icons";
import { categories } from "@/lib/mock-data";
import { resources } from "@/lib/mock-resources";

const columns = [
  {
    title: "Browse",
    links: categories.map((c) => ({ label: c.plural, href: c.href })),
  },
  {
    title: "Resources",
    links: [
      ...resources.map((r) => ({ label: r.label, href: r.href })),
      { label: "Tools", href: "/tools", soon: true },
    ],
  },
  {
    title: "Explore",
    links: [
      { label: "Trending", href: "/trending" },
      { label: "New this week", href: "/new" },
      { label: "Latest packs", href: "/packs" },
      { label: "Request a pack", href: "/request" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms", href: "/terms" },
      { label: "Privacy", href: "/privacy" },
      { label: "DMCA", href: "/dmca" },
      { label: "Contact", href: "/contact" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-white/[0.06]">
      
      <div className="shell relative pt-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:grid-cols-[1.4fr_repeat(4,1fr)] lg:gap-12">
          <div className="col-span-2 sm:col-span-4 lg:col-span-1">
            <Logo />
            <p className="mt-4 max-w-xs text-[13.5px] leading-relaxed text-white/45">
              Free scenepacks, clip packs, audio and SFX from anime, movies, series, games, sports and more — curated
              for editors who care about every frame.
            </p>
            <div className="mt-6 flex gap-2">
              <a
                href="https://www.instagram.com/l4scenepacks/"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
                className="grid size-9 place-items-center rounded-full border border-white/10 text-white/60 transition-colors duration-300 hover:border-white/25 hover:text-white"
              >
                <InstagramIcon className="size-4" />
              </a>
              <a
                href="#"
                aria-label="Discord"
                className="grid size-9 place-items-center rounded-full border border-white/10 text-white/60 transition-colors duration-300 hover:border-white/25 hover:text-white"
              >
                <DiscordIcon className="size-4" />
              </a>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <p className="eyebrow text-white/40">{col.title}</p>
              <ul className="mt-5 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className="group inline-flex items-center gap-1.5 text-[13.5px] text-white/55 transition-colors hover:text-white"
                    >
                      {l.label}
                      {"soon" in l && l.soon ? (
                        <span className="rounded-full bg-accent-500/20 px-1.5 py-px font-mono text-[9px] tracking-[0.14em] text-accent-200">
                          SOON
                        </span>
                      ) : (
                        <ArrowUpRight className="size-3 -translate-x-1 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 flex flex-col gap-3 border-t border-white/[0.06] py-6 font-mono text-[10.5px] tracking-[0.08em] text-white/35 uppercase sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 L4PACKS — All rights reserved</p>
          <p className="normal-case tracking-normal">
            Posters &amp; artwork via TMDB, AniList and Steam. This product uses the TMDB API but is not endorsed or
            certified by TMDB.
          </p>
        </div>
      </div>

      {/* Giant watermark */}
      <div
        aria-hidden
        className="pointer-events-none relative -mb-[0.22em] text-center font-display text-[clamp(4rem,15vw,12rem)] leading-none font-extrabold tracking-[-0.06em] select-none"
      >
        <span className="bg-gradient-to-b from-white/[0.06] via-white/[0.02] to-transparent bg-clip-text text-transparent">
          L4PACKS
        </span>
      </div>
    </footer>
  );
}
