import { IntentLink as Link } from "@/components/ui/intent-link";
import { Logo } from "@/components/ui/logo";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { discordLink } from "@/lib/site-settings";
import { getSiteNav } from "@/db/queries/site";
import { companyLinks, discoverLinks, legalLinks, type NavLink } from "./site-nav";
import { SocialLinks } from "./social-links";

/**
 * Site footer (12 Dec, client point 11: "organised, not too big").
 * Brand + Discord / Instagram, phir 4 columns: Packs (10 categories, 2 sub-columns), Discover,
 * Creator kit, L4. Neeche patti: © + Terms / Privacy / DMCA + data credit.
 * Pack page ka download dock neeche fixed hota hai, isliye footer ke neeche thodi jagah (pb-16).
 */
export async function SiteFooter() {
  const { categories, kits: resources, site } = await getSiteNav();
  // site-data.tsx client file hai, uska function yahan nahi chal sakta: wahi rule
  const shown = site.hideEmpty ? categories.filter((c) => c.packs > 0) : categories;
  const discord = discordLink(site.social);
  const packs: NavLink[] = shown.map((c) => ({ label: c.plural, href: c.href }));
  const kit: NavLink[] = [{ label: "Overview", href: "/resources" }, ...resources.map((r) => ({ label: r.label, href: r.href }))];
  const discover: NavLink[] = [...discoverLinks, { label: "Request a pack", href: "/request" }];

  return (
    <footer className="mt-24 border-t border-white/[0.06] bg-[#08090a]/60 pb-16">
      <div className="shell grid grid-cols-2 gap-x-6 gap-y-8 py-12 sm:grid-cols-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1.3fr)_repeat(3,minmax(0,1fr))] lg:gap-x-10">
        <div className="col-span-2 sm:col-span-4 lg:col-span-1">
          <Logo />
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-white/45">
            Free scenepacks, clip packs and a creator kit for video editors. Sorted by character, cut clean.
          </p>
          <div className="mt-5 flex items-center gap-2">
            <Link
              href={discord.href}
              {...(discord.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="flex h-9 items-center gap-2 rounded-xl border border-[#5865f2]/40 bg-[#5865f2]/12 px-3.5 text-[12.5px] font-medium text-[#c3c8ff] transition-colors hover:bg-[#5865f2]/25 hover:text-white"
            >
              <DiscordIcon className="size-4" />
              Join the Discord
            </Link>
            <SocialLinks social={site.social} className="size-9 rounded-xl border border-white/10 text-white/55 transition-colors hover:border-white/25 hover:text-white" />
          </div>
        </div>

        <Column title="Packs" links={packs} className="col-span-2 lg:col-span-1" twoCols />
        <Column title="Discover" links={discover} />
        <Column title="Creator kit" links={kit} />
        {/* lg se neeche akela column lamba lagta tha: wahan ek wrap hoti line */}
        <Column title="L4" links={companyLinks} className="col-span-2 sm:col-span-4 lg:col-span-1" inlineOnPhone />
      </div>

      <div className="shell">
        <div className="flex flex-col gap-3 border-t border-white/[0.06] pt-5 text-[12px] text-white/35 md:flex-row md:items-center md:gap-6">
          <p>© 2026 L4PACKS</p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-2">
            {legalLinks.map((l) => (
              <Link key={l.href} href={l.href} className="transition-colors hover:text-white">
                {l.label}
              </Link>
            ))}
          </nav>
          <p className="md:ml-auto">Metadata and images from TMDB, AniList and Steam.</p>
        </div>
      </div>
    </footer>
  );
}

function Column({
  title,
  links,
  className,
  twoCols,
  inlineOnPhone,
}: {
  title: string;
  links: NavLink[];
  className?: string;
  twoCols?: boolean;
  inlineOnPhone?: boolean;
}) {
  return (
    <nav aria-label={title} className={className}>
      <h2 className="eyebrow text-[10.5px] text-white/35">{title}</h2>
      <ul
        className={
          twoCols
            ? "mt-3.5 grid grid-cols-2 gap-x-6 gap-y-2"
            : inlineOnPhone
              ? "mt-3.5 flex flex-wrap gap-x-5 gap-y-2 lg:block lg:space-y-2"
              : "mt-3.5 space-y-2"
        }
      >
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="text-[13px] text-white/60 transition-colors hover:text-white">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
