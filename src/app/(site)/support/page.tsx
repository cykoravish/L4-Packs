import type { Metadata } from "next";
import { ArrowRight, Check, Film, HeartHandshake, Megaphone, Music, Users } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { PageHeader } from "@/components/site/page-header";
import { InfoSection } from "@/components/site/info";
import { ShareSite } from "@/components/site/share-site";
import { getSiteSettings } from "@/db/queries/site-config";
import { discordLink } from "@/lib/site-settings";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "Support us",
  description: "Help L4PACKS grow: contribute packs and resources, share it with editors, join the Discord or partner with us.",
  path: "/support",
});

/**
 * /support (12 Dec, client point 7): L4 ki madad ke tareeke. Donations / payments NAHI (client).
 * `#discord` anchor zaroori hai: Discord invite milne tak saare Discord buttons yahin aate hain.
 */
export default async function SupportPage() {
  const discord = discordLink((await getSiteSettings()).social);
  return (
    <div className="pt-14">
      <PageHeader
        crumb="Support us"
        icon={<HeartHandshake />}
        title={
          <>
            Help L4 <span className="text-accent-300">grow</span>
          </>
        }
        text="L4 is free for every editor, and it grows because editors pitch in. Here are five ways to help, none of them cost anything."
      />

      <section className="shell mt-12">
        {/* 5 cards: xl pe Discord 2 columns leta hai, md pe aakhri card poori width: koi khaali slot nahi */}
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Way n={1} icon={<Film />} title="Contribute packs" text="Cut clean scenepacks or clip packs? Join as a creator. Your packs get your name and their own download stats.">
            <CardLink href="/creators/apply">Apply as a creator</CardLink>
          </Way>
          <Way n={2} icon={<Music />} title="Contribute resources" text="Music, SFX, voice lines, pictures or a tutorial worth sharing. Send it in and we add it to the creator kit.">
            <CardLink href="/contact#creators">Send resources</CardLink>
          </Way>
          <Way n={3} icon={<Users />} title="Share with editors" text="Most editors find L4 through a friend. Drop the link in your edit captions, group chats or your bio.">
            <ShareSite />
          </Way>
          <Way n={4} id="discord" icon={<DiscordIcon />} title="Join the Discord" text="Request packs, get pinged when they drop, share your edits and help shape what we cut next." highlight className="xl:col-span-2">
            <Link
              href={discord.href}
              {...(discord.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#5865f2] px-3.5 text-[12.5px] font-semibold text-white"
            >
              <DiscordIcon className="size-4" />
              {discord.external ? "Join the Discord" : "Invite link coming soon"}
            </Link>
          </Way>
          <Way n={5} className="md:col-span-2 xl:col-span-1" icon={<Megaphone />} title="Promotions and partnerships" text="Run a brand, an app or a channel editors would love? Sponsorships keep L4 free for everyone.">
            <div className="flex flex-wrap gap-2">
              <CardLink href="/advertise">Advertise on L4</CardLink>
              <CardLink href="/contact#business" quiet>
                Talk to us
              </CardLink>
            </div>
          </Way>
        </ol>
      </section>

      <InfoSection
        eyebrow="For creators"
        title="What makes a pack L4-ready"
        text="A quick checklist before you send a pack in. It keeps every download on the site clean and consistent."
      >
        <ul className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:max-w-4xl">
          {[
            "Original quality, no re-encoding to a lower bitrate",
            "No watermarks, logos or burned-in subtitles",
            "One character per pack, scenes in story order",
            "1080p or higher, with the real frame rate noted",
            "Clean cuts: no fades or transitions added",
            "Clip packs say if they are raw, upscaled or interpolated",
          ].map((t) => (
            <li key={t} className="flex items-start gap-2.5 text-[13.5px] text-white/70">
              <Check className="mt-0.5 size-4 shrink-0 text-accent-300" />
              {t}
            </li>
          ))}
        </ul>
      </InfoSection>
    </div>
  );
}

function Way({
  n,
  id,
  icon,
  title,
  text,
  highlight,
  className,
  children,
}: {
  n: number;
  className?: string;
  id?: string;
  icon: React.ReactNode;
  title: string;
  text: string;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li
      id={id}
      className={cn(
        "cfh-in flex scroll-mt-24 flex-col rounded-2xl border p-6 target:ring-2 target:ring-accent-400/60",
        highlight ? "border-[#5865f2]/35 bg-[#5865f2]/[0.07]" : "border-white/[0.08] bg-white/[0.02]",
        className,
      )}
      style={{ animationDelay: `${n * 50}ms` }}
    >
      <div className="flex items-center justify-between">
        <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-white/80 [&>svg]:size-[18px]">
          {icon}
        </span>
        <span className="font-mono text-[11px] text-white/30">0{n}</span>
      </div>
      <h2 className="mt-5 text-[17px] font-semibold text-white">{title}</h2>
      <p className="mt-1.5 mb-6 text-[13.5px] leading-relaxed text-white/55">{text}</p>
      <div className="mt-auto">{children}</div>
    </li>
  );
}

function CardLink({ href, quiet, children }: { href: string; quiet?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "group/cl inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[12.5px] font-medium transition-colors",
        quiet ? "border border-white/10 text-white/70 hover:border-white/25 hover:text-white" : "bg-white/[0.07] text-white hover:bg-white/[0.12]",
      )}
    >
      {children}
      <ArrowRight className="size-3.5 transition-transform group-hover/cl:translate-x-0.5" />
    </Link>
  );
}
