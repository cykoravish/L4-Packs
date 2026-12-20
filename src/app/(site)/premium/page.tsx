import type { Metadata } from "next";
import { ArrowRight, Check, Gem } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { DiscordIcon } from "@/components/ui/brand-icons";
import { PageHeader } from "@/components/site/page-header";
import { Faq, InfoSection } from "@/components/site/info";
import { PolicyLink } from "@/components/site/policy-bits";
import { CompareTable, DownloadPaths, type PlanRow } from "@/components/site/premium-bits";
import { getSiteSettings } from "@/db/queries/site-settings";
import { discordLink } from "@/lib/site-settings";
import { premiumPlan } from "@/lib/business";
import { getDownloadSettings } from "@/db/queries/site";
import { perPeriod } from "@/lib/download-rules";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "L4 Premium",
  description: `Unlimited downloads, no sponsor wait and direct files for ${premiumPlan.usd} a ${premiumPlan.period} (${premiumPlan.inr} in India).`,
  path: "/premium",
});

/**
 * /premium (12 Dec, client point 6): Free vs Premium. Price 17 Dec se lib/business.ts mein, baad mein
 * admin se (Phase 8). Free limit / countdown admin settings se (getDownloadSettings), taaki admin badle toh yahan bhi badle.
 */
// Free limit / countdown admin se badalte hain: catalog tag ke saath naye
export const revalidate = 3600;

export default async function PremiumPage() {
  const discord = discordLink((await getSiteSettings()).social);
  const { freeLimit, countdownSeconds, freePeriod, gatewayEnabled } = await getDownloadSettings();
  const per = perPeriod[freePeriod];

  const free = [
    "Browse and search every pack",
    "Watch pack previews",
    `${freeLimit} downloads ${per}`,
    "Your download history",
    "Downloads through a short sponsor page",
  ];
  const premium = [
    "Everything in Free",
    "Unlimited downloads",
    "No sponsor page, no countdown",
    "Direct downloads, straight to the file",
    "Selected-clip ZIPs without limits",
  ];
  const rows: PlanRow[] = [
    { label: "Browse, search and previews", free: true, premium: true },
    { label: "Downloads", free: `${freeLimit} ${per}`, premium: "Unlimited" },
    { label: "Download history", free: true, premium: true },
    { label: "Sponsor page before a download", free: "When enabled", premium: "Skipped" },
    { label: "Wait before the file", free: gatewayEnabled ? `Up to ${countdownSeconds}s` : "None right now", premium: "None" },
    { label: "Direct downloads", free: false, premium: true },
    { label: "Full and selected-clip ZIPs", free: "Counts toward the limit", premium: "Unlimited" },
  ];

  return (
    <div className="pt-14">
      <PageHeader
        crumb="L4 Premium"
        icon={<Gem />}
        title={
          <>
            L4 <span className="text-accent-300">Premium</span>
          </>
        }
        text="Unlimited downloads, no sponsor wait, straight to the file. Free stays free: Premium is for editors who download every day."
        aside={<DownloadPaths countdown={countdownSeconds} />}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex h-8 items-center gap-2 rounded-full border border-accent-400/30 bg-accent-400/10 px-3 font-mono text-[11px] tracking-wide text-accent-200 uppercase">
              <span className="size-1.5 rounded-full bg-accent-400" />
              Launching soon
            </span>
            <a href="#plans" className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent">
              Compare plans <ArrowRight className="size-4" />
            </a>
            <Link
              href={discord.href}
              {...(discord.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-4 text-[13.5px] text-white/80 hover:border-white/25 hover:text-white"
            >
              <DiscordIcon className="size-4" />
              Get launch news
            </Link>
          </div>
        }
      />

      {/* Phone pe header ka aside chhupa hai, isliye timeline yahan */}
      <div className="shell mt-8 lg:hidden">
        <DownloadPaths countdown={countdownSeconds} />
      </div>

      <InfoSection id="plans" eyebrow="Plans" title="Free or Premium" text="One plan, one price. Here is exactly what you get.">
        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
            <p className="eyebrow text-[10.5px] text-white/45">Free</p>
            <h3 className="mt-2 font-display text-[1.6rem] font-bold tracking-[-0.02em]">For everyone</h3>
            <p className="mt-1 text-[13px] text-white/50">Log in with Discord and start downloading.</p>
            <p className="mt-5 font-display text-[2.9rem] leading-none font-extrabold tracking-[-0.045em]">$0</p>
            <p className="mt-2.5 text-[13px] text-white/50">No card needed</p>
            <ul className="mt-6 space-y-2.5">
              {free.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-[13.5px] text-white/75">
                  <Check className="mt-0.5 size-4 shrink-0 text-white/50" />
                  {f}
                </li>
              ))}
            </ul>
            <p className="mt-7 rounded-xl border border-white/[0.07] bg-black/20 px-4 py-3 text-[12.5px] text-white/50">
              Free forever.
            </p>
          </article>

          <article className="cfm-premium-card relative overflow-hidden rounded-2xl p-6">
            <span aria-hidden className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-accent-400/15 blur-3xl" />
            <p className="eyebrow flex items-center gap-1.5 text-[10.5px] text-accent-300">
              <Gem className="size-3.5" /> Premium
            </p>
            <h3 className="mt-2 font-display text-[1.6rem] font-bold tracking-[-0.02em]">For daily editors</h3>
            <p className="mt-1 text-[13px] text-white/55">No limits, no waiting, nothing between you and the file.</p>
            {/* Client, 17 Dec: $5 main price (bada), India ka ₹399 uske neeche chhota */}
            <p className="mt-5 flex items-baseline gap-1.5">
              <span className="font-display text-[2.9rem] leading-none font-extrabold tracking-[-0.045em] text-accent-300">{premiumPlan.usd}</span>
              <span className="text-[15px] font-medium text-white/70">/{premiumPlan.period}</span>
            </p>
            <p className="mt-2.5 text-[13px] text-white/55">
              <b className="font-semibold text-white/85">{premiumPlan.inr}</b>/{premiumPlan.period} in India
            </p>
            <ul className="mt-6 space-y-2.5">
              {premium.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-[13.5px] text-white/85">
                  <Check className="mt-0.5 size-4 shrink-0 text-accent-300" />
                  {f}
                </li>
              ))}
            </ul>
            <p className="mt-7 flex items-center justify-between gap-3 rounded-xl bg-accent-400/10 px-4 py-3 text-[12.5px] text-accent-100 ring-1 ring-accent-400/25">
              Payments open at launch
              <span className="font-mono text-[10.5px] tracking-wide text-accent-300 uppercase">Soon</span>
            </p>
          </article>
        </div>
      </InfoSection>

      <InfoSection eyebrow="Side by side" title="What changes when you go Premium">
        <CompareTable rows={rows} />
      </InfoSection>

      <InfoSection eyebrow="FAQ" title="Questions">
        <div className="max-w-3xl">
          <Faq
            items={[
              {
                q: "How do I get Premium after I pay?",
                a: (
                  <>
                    It is added to the account you are logged in with, normally within a few minutes. See our{" "}
                    <PolicyLink href="/delivery">delivery policy</PolicyLink>.
                  </>
                ),
              },
              {
                q: "Can I get a refund?",
                a: (
                  <>
                    Not after a successful purchase. If you were charged twice, a payment failed or you didn&apos;t get access, we fix it or
                    refund you. See our <PolicyLink href="/refunds">refund policy</PolicyLink>.
                  </>
                ),
              },
              {
                q: "Can I cancel?",
                a: "Yes, at any time. You keep Premium until the end of the period you paid for.",
              },
              {
                q: "Will the free plan stay free?",
                a: `Yes. Browsing, previews and ${freeLimit} downloads ${per} stay free. Premium only removes the limit and the wait.`,
              },
              {
                q: "When does my free limit reset?",
                a: `Your free downloads refill every ${freePeriod} (midnight India time). The account menu shows how many you have left.`,
              },
              {
                q: "Does a ZIP of 20 clips count as 20 downloads?",
                a: "No. One download request is one download, whether it is a single video, a full ZIP or the clips you picked.",
              },
              {
                q: "Is the quality any different on Premium?",
                a: "No. Everyone gets the same original files. Premium changes how fast you get them, not what you get.",
              },
              {
                q: "Do I need an account?",
                a: "You can browse, search and watch previews without one. Downloading needs a free Discord login, so we can keep the limits fair.",
              },
            ]}
          />
        </div>
      </InfoSection>
    </div>
  );
}
