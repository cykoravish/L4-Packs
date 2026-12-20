import { Wrench } from "lucide-react";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { Logo } from "@/components/ui/logo";
import { discordLink, type SiteSettings } from "@/lib/site-settings";

/** Maintenance mode (admin → Settings): poori public site ki jagah yeh. Admin panel chalta rehta hai. */
export function Maintenance({ site }: { site: SiteSettings }) {
  const discord = discordLink(site.social);
  return (
    <main className="grid min-h-svh place-items-center px-5 py-16">
      {/* Google is page ko site ka asli page na samjhe */}
      <meta name="robots" content="noindex" />
      <div className="w-full max-w-md text-center">
        <div className="flex justify-center">
          <Logo />
        </div>
        <span className="mx-auto mt-10 grid size-14 place-items-center rounded-2xl bg-accent-400/12 text-accent-300 ring-1 ring-accent-400/25">
          <Wrench className="size-6" />
        </span>
        <h1 className="mt-5 font-display text-[1.9rem] font-extrabold tracking-[-0.03em]">Back soon</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed whitespace-pre-line text-white/65">{site.maintenance.message}</p>
        {discord.external && (
          <a
            href={discord.href}
            target="_blank"
            rel="noreferrer"
            className="mt-7 inline-flex h-10 items-center gap-2 rounded-xl border border-[#5865f2]/40 bg-[#5865f2]/12 px-4 text-[13px] font-medium text-[#c3c8ff] transition-colors hover:bg-[#5865f2]/25 hover:text-white"
          >
            <DiscordIcon className="size-4" /> Updates on Discord
          </a>
        )}
      </div>
    </main>
  );
}
