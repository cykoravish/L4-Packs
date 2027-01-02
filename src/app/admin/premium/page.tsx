import type { Metadata } from "next";
import { Gem, Gift, HeartHandshake, Link2 } from "lucide-react";
import { AdminHeading, Panel, StatCard } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { PremiumPlanForm } from "@/components/admin/premium-admin";
import { FreshNotice } from "@/components/admin/user-controls";
import { UserAvatar } from "@/components/layout/user-menu";
import { getPremiumAdmin, listPremium, premiumTotals, PREMIUM_PAGE, type PremiumMember, type PremiumView } from "@/db/queries/premium";
import { isFresh, requireAdmin } from "@/lib/guard";
import { cn, formatAgo, formatDay } from "@/lib/utils";

export const metadata: Metadata = { title: "Premium" };

const PATH = "/admin/premium";
const views: [PremiumView, string][] = [
  ["active", "Premium now"],
  ["linked", "Everyone connected"],
];

/** Patreon se wapas aane ka nateeja (?patreon=…, /api/patreon/callback) */
const results: Record<string, [ok: boolean, text: string]> = {
  page: [true, "The Patreon page is connected."],
  cancelled: [false, "You cancelled on Patreon. Nothing changed."],
  expired: [false, "That took too long, or you switched accounts. Try again."],
  failed: [false, "Patreon didn't answer correctly. Try again in a minute."],
};

/** Patreon ke aakhri message ka kya hua (lib/patreon.ts HookLast) */
const messages = {
  updated: "member updated",
  "not-connected": "a member who hasn't connected Patreon on the website",
  "other-member": "an old or different membership, nothing changed",
  retry: "Patreon didn't answer our check, we try again in 10 minutes",
};

const outline = "inline-flex h-10 items-center rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white";

/** L4 Premium (client spec §12, Phase 8): Patreon connection, plan, members. Haath se dena: user ke page pe. */
export default async function PremiumAdminPage({ searchParams }: PageProps<"/admin/premium">) {
  const actor = await requireAdmin("owner");
  const params = await searchParams;
  const view: PremiumView = params.view === "linked" ? "linked" : "active";
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  const [{ settings, health }, totals, { items, total }] = await Promise.all([getPremiumAdmin(), premiumTotals(), listPremium({ view, q, page })]);
  const fresh = isFresh(actor);
  const result = typeof params.patreon === "string" ? results[params.patreon] : undefined;
  const v = view === "active" ? null : view;

  return (
    <>
      <AdminHeading title="Premium" text="The plan, the Patreon connection and who has Premium." />
      {result && (
        <p role="status" className={cn("mt-6 rounded-xl px-4 py-3 text-[13.5px]", result[0] ? "bg-accent-400/[0.08] text-accent-100" : "bg-amber-300/10 text-amber-100")}>
          {result[1]}
        </p>
      )}
      {!fresh && <FreshNotice />}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Gem />} label="Premium now" value={totals.premium} note="Patreon and given by you" />
        <StatCard icon={<HeartHandshake />} label="Through Patreon" value={totals.paying} note="On a Premium tier" />
        <StatCard icon={<Gift />} label="Given by you" value={totals.gifts} note="From a member's page" />
        <StatCard icon={<Link2 />} label="Connected Patreon" value={totals.linked} note="With or without a tier" />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Panel title="Patreon" text="Members join on Patreon, connect it on the website, and Premium follows by itself.">
          <ul className="space-y-3 text-[13.5px]">
            <Step ok={health.keys} title="App keys" text={health.keys ? "Saved on the server." : "Your developer adds the client ID and secret of the Patreon app."} />
            <Step
              ok={health.connected && !health.error}
              title={settings.page ? `Your page: ${settings.page.name}` : "Your page"}
              text={health.error ?? (health.connected ? `${settings.page?.tiers.length ?? 0} paid tiers found. Connect again after you change tiers on Patreon.` : "Connect the Patreon account that owns the page.")}
            />
            <Step
              ok={health.live}
              title="Live updates"
              text={health.live ? (health.last ? `Last message from Patreon ${formatAgo(health.last.ms)}: ${messages[health.last.result]}.` : "Joining, paying and cancelling reach the site within minutes.") : health.connected ? `Not on: ${health.hookError ?? "unknown reason"}. Every Premium member is still checked once a day.` : "Turned on when you connect the page."}
            />
          </ul>
          {health.keys && (
            // <a>, Link nahi: yeh Patreon pe le jaata hai, prefetch nahi hona chahiye
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a href="/api/patreon/connect-page" aria-disabled={!fresh} className={cn(outline, "mt-5", !fresh && "pointer-events-none opacity-40")}>
              {health.connected ? "Connect again" : "Connect Patreon page"}
            </a>
          )}
        </Panel>
        <PremiumPlanForm settings={settings} fresh={fresh} />
      </div>

      <section className="mt-8">
        <h2 className="text-[16px] font-semibold">Members</h2>
        <p className="mt-0.5 text-[12.5px] text-white/55">To give or remove Premium yourself, open the member under Users.</p>
        <ListToolbar className="mt-4"
          chips={<FilterChips label="Filter members" items={views.map(([k, label]) => ({ label, href: listHref(PATH, { view: k === "active" ? null : k, q }), on: k === view }))} />}
          search={<AdminSearch q={q} path={PATH} keep={{ view: v }} label="Search members" placeholder="Member or Patreon name" />}
        />
        <div className="mt-5">
          {items.length ? (
            <>
              <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
                {items.map((m) => (
                  <Row key={m.id} m={m} />
                ))}
              </ul>
              <div className="mt-4">
                <Pager page={page} pages={Math.max(1, Math.ceil(total / PREMIUM_PAGE))} href={(p) => listHref(PATH, { view: v, q, page: p })} />
              </div>
            </>
          ) : (
            <EmptyState title={q ? "Nobody matches" : view === "active" ? "Nobody has Premium yet" : "Nobody has connected Patreon yet"} text={q ? "Try another name." : "They show up here once they join."} />
          )}
        </div>
      </section>
    </>
  );
}

function Step({ ok, title, text }: { ok: boolean; title: string; text: string }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", ok ? "bg-accent-400" : "bg-white/20")} />
      <span className="min-w-0">
        <span className="block text-white/90">
          {title}
          <span className="sr-only">{ok ? ": done" : ": not done"}</span>
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-relaxed text-white/55 wrap-anywhere">{text}</span>
      </span>
    </li>
  );
}

function Row({ m }: { m: PremiumMember }) {
  const lines = [
    m.patreon !== null && [m.tier || "No tier", m.status === "declined_patron" && "payment declined", m.active === 1 && m.nextCharge && `${m.cancelled ? "cancelled, access expires on" : "next payment"} ${formatDay(m.nextCharge)}`].filter(Boolean).join(", "),
    m.gift === 1 && (m.giftUntil ? `Given by you until ${formatDay(m.giftUntil)}` : "Given by you, no end date"),
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <UserAvatar user={m} className="size-8 shrink-0" />
      <span className="min-w-0 flex-1">
        <Link href={`/admin/users/${m.id}`} className="block truncate text-[13.5px] font-medium text-white hover:text-accent-200">
          {m.name}
        </Link>
        <span className="block text-[12px] text-white/50 wrap-anywhere">{lines.join(" · ")}</span>
      </span>
      <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-[11px]", m.premium ? "bg-accent-400/12 text-accent-300" : "bg-white/[0.06] text-white/55")}>{m.premium ? "Premium" : "Free"}</span>
    </li>
  );
}
