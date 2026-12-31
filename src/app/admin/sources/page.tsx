import type { Metadata } from "next";
import Image from "next/image";
import { ChevronRight, Plus } from "lucide-react";
import { AdminHeading } from "@/components/admin/admin-bits";
import { AdminLink as Link, LinkPending } from "@/components/admin/admin-link";
import { AdminSearch } from "@/components/admin/admin-search";
import { FilterChips, listHref, ListToolbar, Pager, parsePage, parseQuery } from "@/components/admin/list-controls";
import { EmptyState } from "@/components/admin/member-list";
import { listCategories, listSources, SOURCES_PER_PAGE, type SourceListItem } from "@/db/queries/sources";
import { requireAdmin } from "@/lib/guard";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Sources" };

const PATH = "/admin/sources";
const tagLabel = { new: "New", working: "Working on it", remaking: "Remaking", completed: "Completed" };

export default async function SourcesPage({ searchParams }: PageProps<"/admin/sources">) {
  const actor = await requireAdmin("title.add");
  const params = await searchParams;
  const q = parseQuery(params.q);
  const page = parsePage(params.page);
  if (!can(actor, "content.manage")) return <MyTitles userId={actor.id} q={q} page={page} />;
  const categories = await listCategories();
  const view = params.view === "hidden" || params.view === "waiting" || categories.some((c) => c.id === params.view) ? String(params.view) : "all";
  const { sources, total } = await listSources({ view, q, page });

  const viewParam = (v: string) => (v === "all" ? null : v);
  const sum = (k: "sources" | "hidden" | "waiting") => categories.reduce((n, c) => n + c[k], 0);
  const views = [
    { id: "all", label: "All", count: sum("sources") },
    ...(sum("waiting") || view === "waiting" ? [{ id: "waiting", label: "Waiting for approval", count: sum("waiting") }] : []),
    ...categories.map((c) => ({ id: c.id, label: c.plural, count: c.sources })),
    { id: "hidden", label: "Hidden", count: sum("hidden") },
  ];
  const addHref = listHref(`${PATH}/new`, { category: view === "hidden" || view === "waiting" ? null : viewParam(view) });

  return (
    <>
      <AdminHeading
        title="Sources & categories"
        text="Every title packs can belong to, with its characters."
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={`${PATH}/categories`} className="inline-flex h-10 items-center rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
              Edit categories
            </Link>
            <Link href={`${PATH}/people`} className="inline-flex h-10 items-center rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white">
              Cast & crew
            </Link>
            <Link href={addHref} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300">
              <Plus className="size-4" /> Add title
            </Link>
          </div>
        }
      />

      <ListToolbar
        chips={
          <FilterChips
            label="Filter titles"
            items={views.map((v) => ({ label: v.label, count: v.count, on: v.id === view, href: listHref(PATH, { view: viewParam(v.id), q }) }))}
          />
        }
        search={<AdminSearch q={q} path={PATH} keep={{ view: viewParam(view) }} label="Search titles" placeholder="Title or character" />}
      />

      <div className="mt-4">
        {sources.length ? (
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
            {sources.map((s) => (
              <SourceRow key={s.slug} source={s} />
            ))}
          </ul>
        ) : q ? (
          <EmptyState title={`Nothing matches “${q}”`} text="Check the spelling, or look under All." />
        ) : (
          <EmptyState title="Nothing here" text={view === "waiting" ? "Titles your creators add wait here for you." : view === "hidden" ? "No title is hidden." : "Add the first title to this list."} />
        )}
      </div>

      <Pager page={page} pages={Math.ceil(total / SOURCES_PER_PAGE)} href={(p) => listHref(PATH, { view: viewParam(view), q, page: p > 1 ? p : null })} />
    </>
  );
}

/** Creator ke apne jode titles aur unka haal. Waiting wala khol ke badal sakta hai, approve hone ke baad nahi. */
async function MyTitles({ userId, q, page }: { userId: string; q: string; page: number }) {
  const { sources, total } = await listSources({ view: "all", q, page, userId });
  const add = (
    <Link href={`${PATH}/new`} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent-400 px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-300">
      <Plus className="size-4" /> Add title
    </Link>
  );
  return (
    <>
      <AdminHeading title="My titles" text="Titles you added because L4 didn't have them yet. The owner approves each one." action={(sources.length > 0 || q) && add} />
      {(sources.length > 0 || q) && (
        <div className="mt-6">
          <AdminSearch q={q} path={PATH} keep={{}} label="Search my titles" placeholder="Title or character" />
        </div>
      )}
      <div className={q || sources.length ? "mt-4" : "mt-6"}>
        {sources.length ? (
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
            {sources.map((s) => (
              <SourceRow key={s.slug} source={s} mine />
            ))}
          </ul>
        ) : q ? (
          <EmptyState title={`Nothing matches “${q}”`} text="Check the spelling." />
        ) : (
          <EmptyState title="No titles yet" text="If a movie, show or game is missing in the upload form, add it here.">
            {add}
          </EmptyState>
        )}
      </div>
      <Pager page={page} pages={Math.ceil(total / SOURCES_PER_PAGE)} href={(p) => listHref(PATH, { q, page: p > 1 ? p : null })} />
    </>
  );
}

/** `mine`: creator ki list, jahan approve ho chuka title khulta nahi */
function SourceRow({ source: s, mine = false }: { source: SourceListItem; mine?: boolean }) {
  const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
  const open = !mine || s.pending;
  const look = "relative flex items-center gap-3.5 px-3.5 py-2.5";
  const inner = (
    <>
        <span className="relative h-[60px] w-10 shrink-0 overflow-hidden rounded-md bg-white/[0.05]">
          {s.poster && <Image src={s.poster} alt="" fill sizes="40px" className="object-cover" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[13.5px] font-medium text-white/90">{s.title}</span>
            {s.pending ? (
              <Tag className="bg-amber-300/12 text-amber-200">Waiting for approval</Tag>
            ) : !s.published ? (
              <Tag className="bg-white/[0.08] text-white/70">Hidden</Tag>
            ) : (
              mine && <Tag className="bg-accent-400/12 text-accent-300">Approved</Tag>
            )}
            {s.tag && <Tag className="bg-white/[0.08] text-white/70">{tagLabel[s.tag]}</Tag>}
          </span>
          <span className="mt-0.5 block truncate text-[12px] text-white/50">
            {[s.category, s.year, s.pending && !mine && s.by && `added by ${s.by}`].filter(Boolean).join(", ")}
            <span className="sm:hidden">. {count(s.packs, "pack")}</span>
          </span>
        </span>
        <span className="w-28 shrink-0 text-right text-[12.5px] text-white/50 tabular-nums max-md:hidden">{count(s.characters, "character")}</span>
        <span className="w-20 shrink-0 text-right text-[12.5px] text-white/50 tabular-nums max-sm:hidden">{count(s.packs, "pack")}</span>
        {open && (
          <>
            <ChevronRight className="size-4 shrink-0 text-white/30" />
            <LinkPending />
          </>
        )}
    </>
  );
  return (
    <li>
      {open ? (
        <Link href={`${PATH}/${s.slug}`} className={cn(look, "transition-colors hover:bg-white/[0.03]")}>
          {inner}
        </Link>
      ) : (
        <div className={look}>{inner}</div>
      )}
    </li>
  );
}

const Tag = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${className}`}>{children}</span>
);
