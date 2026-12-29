import type { Metadata } from "next";
import { ArrowRight, BarChart3, Check, Megaphone, MousePointerClick, Power } from "lucide-react";
import { PageHeader } from "@/components/site/page-header";
import { InfoSection } from "@/components/site/info";
import { AdInquiry } from "@/components/site/ad-inquiry";
import { getSiteSettings } from "@/db/queries/site-config";
import { getAudience } from "@/db/queries/audience";
import { audienceStats } from "@/lib/site-stats";
import { getCatalog } from "@/db/queries/site";
import { pageMeta } from "@/lib/seo";
import { cn, formatCount } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "Advertise",
  description: "Sponsor L4PACKS and reach video editors where they download: pack pages, the download page and homepage placements.",
  path: "/advertise",
});

/**
 * /advertise (12 Dec, client point 8, "important": sponsorships = main kamai).
 * Stats: client ka rule, nakli numbers nahi. Jo source jawab na de woh "Unavailable" dikhata hai
 * (lib/site-stats.ts). Placements ke chhote wireframes asli slots dikhate hain (PromoRail, gateway, home).
 */
export const revalidate = 21600;

export default async function AdvertisePage() {
  const { emails } = await getSiteSettings();
  const [catalog, audience] = await Promise.all([getCatalog(), getAudience()]);
  const stats = audienceStats(catalog, audience);

  return (
    <div className="pt-14">
      <PageHeader
        crumb="Advertise"
        icon={<Megaphone />}
        title={
          <>
            Reach editors <span className="text-accent-300">mid-edit</span>
          </>
        }
        text="Everyone on L4 is making something: edits, AMVs, shorts, trailers. Put your brand in front of them right when they pick their footage."
        actions={
          <div className="flex flex-wrap gap-3">
            <a href="#inquiry" className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent">
              Send an inquiry <ArrowRight className="size-4" />
            </a>
            <a href="#placements" className="inline-flex h-10 items-center rounded-xl border border-white/10 px-4 text-[13.5px] text-white/80 hover:border-white/25 hover:text-white">
              See placements
            </a>
          </div>
        }
      />

      <InfoSection
        eyebrow="Audience"
        title="The numbers"
        text="Measured, never estimated. The page updates a few times a day."
      >
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {stats.map((s) => (
            <div
              key={s.key}
              className={cn(
                "rounded-2xl border p-4",
                s.value === null ? "border-dashed border-white/12 bg-transparent" : "border-white/[0.08] bg-white/[0.03]",
              )}
            >
              <dt className="text-[12px] text-white/50">{s.label}</dt>
              <dd className="mt-2">
                {s.value === null ? (
                  <span className="font-mono text-[12px] tracking-wide text-white/35 uppercase">Unavailable</span>
                ) : (
                  <span className="font-display text-[1.7rem] leading-none font-bold">{formatCount(s.value)}</span>
                )}
                <span className="mt-2 block text-[12px] text-white/60">{s.period}</span>
                <span className="mt-0.5 block text-[11px] text-white/40">{s.source}</span>
              </dd>
            </div>
          ))}
        </dl>
        <ul className="mt-6 flex flex-wrap gap-2">
          {["Video editors", "AMV and edit creators", "Shorts and Reels makers", "Anime, film and gaming fans", "After Effects, Premiere, CapCut users"].map((a) => (
            <li key={a} className="rounded-full border border-white/10 px-3 py-1 text-[12px] text-white/60">
              {a}
            </li>
          ))}
        </ul>
      </InfoSection>

      <InfoSection id="placements" eyebrow="Placements" title="Where your brand shows up" text="Image, video or a simple card with your link. Every placement is tracked, and each one can be switched on or off per campaign.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Placement
            title="Pack page sponsor cards"
            text="A card in the sponsor column next to every pack list, on desktop and as a strip on phones."
            points={["Image or short video", "Shown beside the packs editors browse"]}
          >
            <WirePackPage />
          </Placement>
          <Placement
            title="Download page"
            text="The short sponsor stage free users see before their file. The most focused moment on the site."
            points={["Full-width image or video", "Seen right before every free download"]}
            featured
          >
            <WireGateway />
          </Placement>
          <Placement
            title="Homepage and categories"
            text="A banner on the homepage or inside a category like Anime or Games, for launches and campaigns."
            points={["Banner with headline and link", "Target one category or the whole site"]}
          >
            <WireHome />
          </Placement>
        </div>
      </InfoSection>

      <InfoSection eyebrow="How it works" title="From inquiry to live">
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { icon: <MousePointerClick />, t: "Send an inquiry", d: "Tell us about your brand, your audience and your budget." },
            { icon: <Power />, t: "We plan it together", d: "We suggest placements and dates, you send the creative." },
            { icon: <BarChart3 />, t: "Go live, see results", d: "Impressions and clicks are tracked for every placement." },
          ].map((s, i) => (
            <li key={s.t} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
              <span className="font-mono text-[11px] text-accent-300/80">0{i + 1}</span>
              <div>
                <p className="flex items-center gap-2 text-[15px] font-semibold [&>svg]:size-4 [&>svg]:text-white/50">
                  {s.icon}
                  {s.t}
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </InfoSection>

      <InfoSection id="inquiry" eyebrow="Inquiry" title="Tell us about your brand" text={`Prefer email? Write to ${emails.contact}.`}>
        <div className="max-w-3xl">
          <AdInquiry email={emails.contact} />
        </div>
      </InfoSection>
    </div>
  );
}

function Placement({
  title,
  text,
  points,
  featured,
  children,
}: {
  title: string;
  text: string;
  points: string[];
  featured?: boolean;
  children: React.ReactNode;
}) {
  return (
    <article className={cn("flex flex-col rounded-2xl border p-5", featured ? "cfm-premium-card" : "border-white/[0.08] bg-white/[0.02]")}>
      <div aria-hidden className="aspect-[16/10] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0b0c0d] p-2.5">
        {children}
      </div>
      <h3 className="mt-5 text-[16px] font-semibold">{title}</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">{text}</p>
      <ul className="mt-4 space-y-1.5">
        {points.map((p) => (
          <li key={p} className="flex items-center gap-2 text-[12.5px] text-white/65">
            <Check className="size-3.5 text-accent-300" />
            {p}
          </li>
        ))}
      </ul>
    </article>
  );
}

/* ---- Mini wireframes: grey = page, lime = sponsor slot ---- */
const bar = "rounded-[3px] bg-white/[0.07]";
const slot = "rounded-md bg-accent-400/80 shadow-[0_0_24px_-4px_rgb(195_239_46/0.6)]";

function WirePackPage() {
  return (
    <div className="grid h-full grid-cols-[22%_1fr_24%] gap-2">
      <div className={cn(bar, "h-[70%]")} />
      <div className="space-y-1.5">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex gap-1.5">
            <div className={cn(bar, "h-4 w-7")} />
            <div className={cn(bar, "h-4 flex-1")} />
          </div>
        ))}
      </div>
      <div className="space-y-1.5">
        <div className={cn(slot, "h-[46%]")} />
        <div className={cn(bar, "h-[28%]")} />
      </div>
    </div>
  );
}

function WireGateway() {
  return (
    <div className="grid h-full grid-cols-[1fr_32%] gap-2">
      <div className={cn(slot, "grid place-items-center")}>
        <span className="size-0 border-y-[7px] border-l-[11px] border-y-transparent border-l-black/60" />
      </div>
      <div className="flex flex-col items-center gap-2 rounded-md bg-white/[0.04] p-2">
        <div className="mt-1 size-9 rounded-full border-[3px] border-white/15 border-t-white/50" />
        <div className={cn(bar, "h-2 w-full")} />
        <div className={cn(bar, "h-2 w-3/4")} />
        <div className="mt-auto h-4 w-full rounded-[4px] bg-white/15" />
      </div>
    </div>
  );
}

function WireHome() {
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex h-[38%] gap-2">
        <div className="flex-1 space-y-1.5 pt-1">
          <div className={cn(bar, "h-3 w-4/5")} />
          <div className={cn(bar, "h-3 w-3/5")} />
          <div className={cn(bar, "mt-2 h-4 w-full")} />
        </div>
        <div className={cn(bar, "w-[30%]")} />
      </div>
      <div className={cn(slot, "h-[18%]")} />
      <div className="grid flex-1 grid-cols-5 gap-1.5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className={bar} />
        ))}
      </div>
    </div>
  );
}
