import type { Metadata } from "next";
import { ArrowRight, Briefcase, Film, Handshake, LifeBuoy, Mail, ShieldAlert } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { PageHeader } from "@/components/site/page-header";
import { ContactForm } from "@/components/site/contact-form";
import { InfoSection } from "@/components/site/info";
import { operatorLine } from "@/components/site/policy-bits";
import { CopyEmail } from "@/components/site/copy-email";
import { getSiteSettings } from "@/db/queries/site-config";
import { discordLink } from "@/lib/site-settings";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Contact",
  description: "Contact L4PACKS for support, business and advertising, partnerships, creator applications or copyright requests.",
  path: "/contact",
});

/**
 * /contact (12 Dec, client point 9): support, business, partnerships + official emails + Discord.
 * Anchors (#message, #support, #business, #partnerships, #creators) doosre pages se link hote hain.
 * 17 Dec: asli contact form + kaun chalata hai (client: phone aur ghar ka address public nahi).
 */
export default async function ContactPage() {
  const { emails, social } = await getSiteSettings();
  const discord = discordLink(social);
  return (
    <div className="pt-14">
      <PageHeader
        crumb="Contact"
        icon={<Mail />}
        title={
          <>
            Get in <span className="text-accent-300">touch</span>
          </>
        }
        text="Send us a message with the form, or email the address that fits your topic. We aim to reply within 3 working days."
      />

      <section id="message" className="shell mt-12 grid scroll-mt-24 gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14">
        <div className="min-w-0">
          <h2 className="mb-5 font-display text-[1.5rem] leading-tight font-bold tracking-[-0.025em]">Send a message</h2>
          <ContactForm />
        </div>
        <div className="min-w-0 lg:pt-12">
          <h2 className="text-[16px] font-semibold">Email us</h2>
          <dl className="mt-4 space-y-4 text-[13.5px]">
            <div>
              <dt className="text-white/55">Support and payments</dt>
              <dd className="mt-0.5">
                <CopyEmail email={emails.support} />
              </dd>
            </div>
            <div>
              <dt className="text-white/55">Everything else</dt>
              <dd className="mt-0.5">
                <CopyEmail email={emails.contact} />
              </dd>
            </div>
          </dl>
          <h2 className="mt-9 text-[16px] font-semibold">Who runs L4Packs</h2>
          <p className="mt-2 max-w-sm text-[13.5px] leading-relaxed text-white/60">{operatorLine}</p>
          <div className="mt-4 space-y-1">
            <InlineLink href="/refunds">Refund and cancellation policy</InlineLink>
            <InlineLink href="/delivery">Digital delivery policy</InlineLink>
          </div>
        </div>
      </section>

      <InfoSection title="Find the right place" text="Know your topic already? Write to the right address directly.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Topic id="support" icon={<LifeBuoy />} title="Support" text="Download problems, your account, a broken file or a wrong pack." email={emails.support} />
          <Topic id="business" icon={<Briefcase />} title="Business and advertising" text="Sponsorships and placements on L4." email={emails.contact}>
            <InlineLink href="/advertise">See ad placements</InlineLink>
          </Topic>
          <Topic id="partnerships" icon={<Handshake />} title="Partnerships" text="Channels, apps, tools and communities that want to team up." email={emails.contact} />
          <Topic id="creators" icon={<Film />} title="Creators" text="Want to upload packs or share resources on L4? Tell us what you cut and send a sample." email={emails.contact}>
            <InlineLink href="/support">How to contribute</InlineLink>
          </Topic>
          <Topic id="copyright" icon={<ShieldAlert />} title="Copyright" text="Rights holders can ask us to remove content. Please use the DMCA page so we get every detail we need." email={emails.dmca}>
            <InlineLink href="/dmca">Open the DMCA page</InlineLink>
          </Topic>
          <article className="flex scroll-mt-24 flex-col rounded-2xl border border-[#5865f2]/35 bg-[#5865f2]/[0.07] p-6">
            <span className="grid size-10 place-items-center rounded-xl bg-[#5865f2] text-white">
              <DiscordIcon className="size-[18px]" />
            </span>
            <h2 className="mt-5 text-[16px] font-semibold">Discord community</h2>
            <p className="mt-1.5 mb-6 text-[13.5px] leading-relaxed text-white/55">
              Requests, drop pings and quick help from the team and other editors.
            </p>
            <Link
              href={discord.href}
              {...(discord.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="mt-auto inline-flex h-9 w-fit items-center gap-2 rounded-xl bg-[#5865f2] px-3.5 text-[12.5px] font-semibold text-white"
            >
              <DiscordIcon className="size-4" />
              {discord.external ? "Join the Discord" : "Invite link coming soon"}
            </Link>
          </article>
        </div>
      </InfoSection>

      <InfoSection eyebrow="Before you write" title="Quick answers">
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            { q: "Need a character we don't have?", a: "Request it, or vote for it if someone already did.", href: "/request", l: "Request a pack" },
            { q: "Hit your download limit?", a: "Free downloads refill every day. Premium removes the limit.", href: "/premium", l: "About Premium" },
            { q: "Looking for a specific scene?", a: "Search the character, then filter their packs by season.", href: "/search", l: "Search" },
          ].map((x) => (
            <li key={x.q} className="rounded-2xl border border-white/[0.08] p-5">
              <p className="text-[14px] font-medium text-white/90">{x.q}</p>
              <p className="mt-1 text-[13px] text-white/50">{x.a}</p>
              <InlineLink href={x.href}>{x.l}</InlineLink>
            </li>
          ))}
        </ul>
      </InfoSection>
    </div>
  );
}

function Topic({
  id,
  icon,
  title,
  text,
  email,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  text: string;
  email?: string;
  children?: React.ReactNode;
}) {
  return (
    <article id={id} className="flex scroll-mt-24 flex-col rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 target:ring-2 target:ring-accent-400/60">
      <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-white/80 [&>svg]:size-[18px]">{icon}</span>
      <h2 className="mt-5 text-[16px] font-semibold">{title}</h2>
      <p className="mt-1.5 mb-5 text-[13.5px] leading-relaxed text-white/55">{text}</p>
      <div className="mt-auto space-y-2">
        {email && <CopyEmail email={email} />}
        {children}
      </div>
    </article>
  );
}

function InlineLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group/il mt-2 flex w-fit items-center gap-1.5 text-[12.5px] font-medium text-accent-300 hover:text-accent-200">
      {children}
      <ArrowRight className="size-3.5 transition-transform group-hover/il:translate-x-0.5" />
    </Link>
  );
}
