import Image from "next/image";
import { BadgeCheck, CircleCheck, Clock, Download, Eye, Film, Layers, XCircle } from "lucide-react";
import type { CreatorStats, ItemStats } from "@/db/queries/stats";
import { IP_LIMIT, type StatTotals } from "@/lib/stats-rules";
import { cn } from "@/lib/utils";
import { Panel, StatCard } from "./admin-bits";
import { AdminLink as Link } from "./admin-link";
import { Pager } from "./list-controls";
import { EmptyState } from "./member-list";
import { StatsChart } from "./stats-chart";
import { StatusTag } from "./upload-row";

const fmt = (n: number) => n.toLocaleString("en-US");
const periodNote = (today: StatTotals, month: StatTotals, k: keyof StatTotals) => `Today ${fmt(today[k])} · This month ${fmt(month[k])}`;

type Props = {
  stats: CreatorStats;
  items: ItemStats[];
  total: number;
  page: number;
  pages: number;
  pageHref: (page: number) => string;
  /** Owner: valid ke poore rules + har upload ka link. Creator: sirf apna, rules ka seedha sa matlab. */
  owner: boolean;
};

/** Ek creator ke numbers (client, 17 Dec): uploads ka haal, views, downloads, valid downloads, din / mahina / lifetime. */
export function CreatorStatsView({ stats, items, total, page, pages, pageHref, owner }: Props) {
  const { uploads, lifetime, today, month } = stats;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={<Layers />} label="Uploads" value={uploads.total} note={uploads.hidden ? `${fmt(uploads.hidden)} hidden from the site` : "Packs and kit files"} />
        <StatCard icon={<CircleCheck />} label="Published" value={uploads.published} note="Live on the site" />
        <StatCard icon={<Clock />} label="Waiting" value={uploads.pending} note="For the owner's approval" />
        <StatCard icon={<XCircle />} label="Rejected" value={uploads.rejected} note="Can be fixed and sent again" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={<Eye />} label="Views" value={lifetime.views} note={periodNote(today, month, "views")} />
        <StatCard icon={<Download />} label="Downloads" value={lifetime.downloads} note={periodNote(today, month, "downloads")} />
        <StatCard icon={<BadgeCheck />} label="Valid downloads" value={lifetime.valid} note={periodNote(today, month, "valid")} />
      </div>

      <Panel
        title="Over time"
        text={
          owner
            ? `Valid = each member counts once per upload. Not counted: the creator's own downloads, repeat downloads, suspended or banned accounts. More than ${IP_LIMIT} accounts on one network in a day are flagged: they count only if you say so (Creators → Flagged downloads).`
            : "Valid downloads leave out repeat downloads, your own downloads and suspicious ones."
        }
      >
        <StatsChart daily={stats.daily} monthly={stats.monthly} />
      </Panel>

      <Panel title="Each upload" text="Most valid downloads first. Last 7 days = downloads this week.">
        {items.length ? (
          <>
            <ul className="-mx-4 divide-y divide-white/[0.06] border-t border-white/[0.06] sm:-mx-5">
              {items.map((r) => (
                <ItemLine key={r.ref} item={r} href={owner ? `/admin/${r.status === "pending" || r.status === "rejected" ? "approvals" : "content"}/${r.ref}` : null} />
              ))}
            </ul>
            <Pager page={page} pages={pages} href={pageHref} />
            <p className="sr-only">{total} uploads</p>
          </>
        ) : (
          <EmptyState title="No uploads yet" text="Each upload shows its views and downloads here." />
        )}
      </Panel>
    </div>
  );
}

export function ItemLine({ item: r, href }: { item: ItemStats; href: string | null }) {
  const numbers: [string, number][] = [
    ["Views", r.views],
    ["Downloads", r.downloads],
    ["Valid", r.valid],
    ["Last 7 days", r.week],
  ];
  const title = <span className="block truncate text-[14px] font-medium">{r.title}</span>;
  return (
    <li className="@container px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
        <span className="relative grid aspect-square w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-white/[0.06] text-white/25 sm:aspect-video sm:w-20">
          {r.image ? <Image src={r.image} alt="" fill sizes="80px" className="object-cover" /> : <Film className="size-5" />}
        </span>
        <div className="min-w-0 flex-1 basis-40">
          {href ? (
            <Link href={href} className="block hover:text-accent-200">
              {title}
            </Link>
          ) : (
            title
          )}
          <p className="mt-0.5 truncate text-[12.5px] text-white/55">{r.text}</p>
          <p className="mt-1.5">
            <StatusTag status={r.status} />
          </p>
        </div>
        <dl className="grid w-full grid-cols-4 gap-2 @xl:w-auto @xl:gap-5">
          {numbers.map(([label, n]) => (
            <div key={label} className="@xl:w-[4.5rem] @xl:text-right">
              <dt className="text-[11px] whitespace-nowrap text-white/45">{label}</dt>
              <dd className={cn("text-[14px] font-medium tabular-nums", n === 0 && "text-white/35")}>{fmt(n)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </li>
  );
}
