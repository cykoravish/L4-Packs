import Image from "next/image";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { Logo } from "@/components/ui/logo";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { CategoryIcon } from "@/components/ui/category-icon";
import { getCatalog, getSiteNav } from "@/db/queries/site";
import { categoryArt } from "@/lib/catalog";
import { discordLink } from "@/lib/site-settings";
import { cn } from "@/lib/utils";
import { KitArt } from "./kit-art";
import { PerfToggle } from "./perf-mode";
import { companyLinks, discoverLinks, legalLinks, type NavLink } from "./site-nav";
import { SocialLinks } from "./social-links";
import { WaveText } from "./wave-text";

/**
 * Site footer (client, 27 Dec §03 + §24): categories tasveeron ke saath, Creator Kit alag grid, links, Performance Mode,
 * aur sabse neeche bada L4PACKS.COM jo cursor pe react karta hai. Koi promo nahi.
 */
export async function SiteFooter() {
  const [{ categories, kits, site }, catalog] = await Promise.all([getSiteNav(), getCatalog()]);
  // site-data.tsx client file hai, uska function yahan nahi chal sakta: wahi rule
  const shown = site.hideEmpty ? categories.filter((c) => c.packs > 0) : categories;
  const art = categoryArt(catalog);
  const discord = discordLink(site.social);
  const tile = "group relative flex h-14 items-center gap-2.5 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0e0f10] transition-colors hover:border-accent-400/50";

  return (
    <footer className="mt-24 overflow-x-clip border-t border-white/[0.08] bg-[#08090a]">
      <div className="shell grid grid-cols-1 gap-x-12 gap-y-10 pt-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <nav aria-label="Categories">
          <h2 className={heading}>Browse titles</h2>
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {shown.map((c) => (
              <li key={c.id}>
                <Link href={c.href} className={cn(tile, "px-3")}>
                  {art.has(c.id) && (
                    <Image
                      src={art.get(c.id)!}
                      alt=""
                      fill
                      sizes="256px"
                      className={cn("object-cover opacity-35 transition-opacity duration-500 group-hover:opacity-60", c.people && "object-top")}
                    />
                  )}
                  <CategoryIcon id={c.id} className="relative size-4 shrink-0 text-accent-300" />
                  <span className="relative truncate text-[13px] font-medium text-white">{c.plural}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Creator Kit">
          <h2 className={heading}>Creator Kit</h2>
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {kits.map((k) => (
              <li key={k.id}>
                <Link href={k.href} className={cn(tile, "pr-3")}>
                  <span className="h-full w-11 shrink-0 overflow-hidden">
                    <KitArt id={k.id} className="transition-transform duration-500 group-hover:scale-110" />
                  </span>
                  <span className="truncate text-[13px] font-medium text-white">{k.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="shell mt-12 grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-3 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Logo />
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-white/55">Free scenepacks, clip packs and a Creator Kit for video editors.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href={discord.href}
              {...(discord.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="flex h-10 items-center gap-2 rounded-full bg-[#5865f2] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#6b77ff]"
            >
              <DiscordIcon className="size-4" />
              Join the Discord
            </Link>
            <SocialLinks social={site.social} className="size-10 rounded-full border border-white/12 text-white/70 transition-colors hover:border-white/30 hover:text-white" />
          </div>
          <PerfToggle className="mt-5" />
        </div>
        <Column title="Discover" links={[...discoverLinks, { label: "Request a pack", href: "/request" }]} />
        <Column title="L4Packs" links={companyLinks} />
        <Column title="Legal" links={legalLinks} />
      </div>

      {/* Chaudai screen ke hisaab se: 11 akshar, ek line */}
      <p className="mt-12 text-center font-display text-[13.6vw] leading-[0.95] font-extrabold tracking-[-0.055em] whitespace-nowrap text-[#222527] select-none">
        <WaveText text="L4PACKS.COM" reach={280} />
      </p>
      <div className="shell flex flex-col gap-1.5 pt-3 pb-8 text-[12px] text-white/45 sm:flex-row sm:justify-between">
        <p>© 2026 L4PACKS</p>
        <p>Metadata and images from TMDB, AniList and Steam.</p>
      </div>
    </footer>
  );
}

const heading = "text-[14px] font-semibold text-white";

function Column({ title, links }: { title: string; links: NavLink[] }) {
  return (
    <nav aria-label={title}>
      <h2 className={heading}>{title}</h2>
      <ul className="mt-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex min-h-8 items-center text-[13px] text-white/60 transition-colors hover:text-white pointer-coarse:min-h-10">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
