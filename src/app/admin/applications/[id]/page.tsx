import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ApplicationDecision } from "@/components/admin/application-decision";
import { Panel, RoleTag } from "@/components/admin/admin-bits";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { FreshNotice } from "@/components/admin/user-controls";
import { UserAvatar } from "@/components/layout/user-menu";
import { getApplication } from "@/db/queries/applications";
import { getUserDetail } from "@/db/queries/users";
import { paceLabel, suggestedPermissions } from "@/lib/application-rules";
import { isFresh, requireAdmin } from "@/lib/guard";
import { packPermissions, permissionLabels, staffPermissions, uploadPermissions } from "@/lib/permissions";
import { cn, formatDay } from "@/lib/utils";

export const metadata: Metadata = { title: "Application" };

const catName = (id: string) => packPermissions[`upload.pack.${id}` as keyof typeof packPermissions] ?? id;
const statusText = { pending: "Waiting", approved: "Approved", rejected: "Rejected" } as const;
const statusTone = { pending: "bg-amber-300/12 text-amber-100", approved: "bg-accent-400/12 text-accent-200", rejected: "bg-rose-400/12 text-rose-200" } as const;

/** Ek application: unka kaam (links, sample), account, purani applications, aur approve / reject */
export default async function ApplicationPage({ params }: PageProps<"/admin/applications/[id]">) {
  const actor = await requireAdmin("owner");
  const { id } = await params;
  const app = /^\d+$/.test(id) ? await getApplication(actor, Number(id)) : null;
  if (!app) notFound();
  const user = await getUserDetail(app.user.id);
  const mod = app.kind === "moderator";
  const has = app.user.permissions.filter((p) => p in (mod ? staffPermissions : uploadPermissions));
  const fresh = isFresh(actor);

  const facts: [string, React.ReactNode][] = [
    [mod ? "Applies as" : "Makes", app.kindLabel],
    ...(app.categories.length ? [["Categories", app.categories.map(catName).join(", ")] as [string, React.ReactNode]] : []),
    ...(mod && app.answers ? [["Timezone", app.answers.timezone] as [string, React.ReactNode]] : []),
    [mod ? "Active" : "Uploads", paceLabel(app.kind, app.pace)],
    ["Applied", `${formatDay(app.at)}${app.fromDiscord ? ", from Discord" : ""}`],
  ];

  return (
    <>
      <Link href="/admin/applications" className="inline-flex items-center gap-1.5 text-[13px] text-white/55 transition-colors hover:text-white">
        <ArrowLeft className="size-4" /> Applications
      </Link>

      <header className="mt-4 flex items-center gap-4">
        <UserAvatar user={app.user} className="size-14 shrink-0 text-[20px]" />
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.4rem,2.4vw,1.8rem)] leading-tight font-bold tracking-[-0.03em] wrap-anywhere">{app.user.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-white/55">
            <span className={cn("rounded-md px-2 py-0.5 text-[12px] font-medium", statusTone[app.status])}>{statusText[app.status]}</span>
            {app.user.role !== "user" && <RoleTag role={app.user.role} status={app.user.status} />}
            {app.user.status !== "active" && app.user.role === "user" && <RoleTag role="user" status={app.user.status} />}
          </p>
        </div>
      </header>

      {app.status === "pending" && !fresh && <FreshNotice />}

      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          <Panel title="Their application">
            <dl className="grid gap-x-6 gap-y-3 text-[13px] sm:grid-cols-2">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-white/50">{label}</dt>
                  <dd className="mt-0.5 text-white/90">{value}</dd>
                </div>
              ))}
            </dl>
            {app.sample && (
              <>
                <h3 className="mt-5 text-[12.5px] font-medium text-white/55">Sample</h3>
                <OutLink href={app.sample} strong />
              </>
            )}
            {mod && app.answers && (
              <>
                <h3 className="mt-5 text-[12.5px] font-medium text-white/55">Moderation experience</h3>
                <p className="mt-1 max-w-3xl text-[13.5px] leading-relaxed whitespace-pre-wrap wrap-anywhere text-white/85">{app.answers.experience}</p>
                <h3 className="mt-4 text-[12.5px] font-medium text-white/55">Why they want to help</h3>
                <p className="mt-1 max-w-3xl text-[13.5px] leading-relaxed whitespace-pre-wrap wrap-anywhere text-white/85">{app.answers.why}</p>
              </>
            )}
            {app.links.length > 0 && (
              <>
                <h3 className="mt-4 text-[12.5px] font-medium text-white/55">{mod ? "Links" : "Where they post"}</h3>
                <ul className="space-y-1">
                  {app.links.map((l) => (
                    <li key={l}>
                      <OutLink href={l} />
                    </li>
                  ))}
                </ul>
              </>
            )}
            {app.about && (
              <>
                <h3 className="mt-4 text-[12.5px] font-medium text-white/55">About them</h3>
                <p className="mt-1 max-w-3xl text-[13.5px] leading-relaxed whitespace-pre-wrap wrap-anywhere text-white/85">{app.about}</p>
              </>
            )}
          </Panel>

          {app.status === "pending" ? (
            app.user.status === "banned" ? (
              <Panel title="Your decision">
                <p className="text-[13px] text-white/60">This account is banned. Unban it on their Users page before approving.</p>
              </Panel>
            ) : (
              <ApplicationDecision id={app.id} name={app.user.name} role={app.user.role} has={has} suggested={suggestedPermissions(app.kind, app.categories)} fresh={fresh} moderator={mod} />
            )
          ) : (
            <Panel title={app.status === "approved" ? "Approved" : "Rejected"}>
              <p className="text-[13px] leading-relaxed text-white/65">
                {app.decidedBy ? `By ${app.decidedBy}` : "Decided"}
                {app.decidedAt && ` on ${formatDay(app.decidedAt)}`}.
              </p>
              {app.status === "approved" && app.granted.length > 0 && <p className="mt-2 text-[13px] text-white/85">Gave: {permissionLabels(app.granted).join(", ")}</p>}
              {app.reason && <p className="mt-2 rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-[13px] text-white/80">“{app.reason}”</p>}
              <p className="mt-3 text-[12.5px] text-white/50">To change what they can upload now, open their Users page.</p>
            </Panel>
          )}
        </div>

        <div className="grid min-w-0 gap-4 max-xl:order-first">
          <Panel
            title="Account"
            action={
              <Link href={`/admin/users/${app.user.id}`} className="shrink-0 text-[12.5px] text-white/60 underline-offset-2 hover:text-white hover:underline">
                Users page
              </Link>
            }
          >
            <dl className="space-y-2.5 text-[13px]">
              {(
                [
                  ["Discord ID", user?.discordId ? <span className="font-mono text-[12px] select-all">{user.discordId}</span> : "Not linked"],
                  ["Joined", user ? formatDay(user.createdAt) : "—"],
                  ["Last active", user?.lastSeen ?? "Not logged in"],
                  [mod ? "Staff permissions" : "Can upload", has.length ? permissionLabels(has).join(", ") : "Nothing yet"],
                ] as [string, React.ReactNode][]
              ).map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-white/55">{label}</dt>
                  <dd className="min-w-0 text-right text-white/90">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          {app.earlier.length > 0 && (
            <Panel title="Earlier applications">
              <ul className="divide-y divide-white/[0.06]">
                {app.earlier.map((e) => (
                  <li key={e.id}>
                    <Link href={`/admin/applications/${e.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 text-[13px] transition-colors hover:bg-white/[0.04]">
                      <span className="min-w-0 flex-1 truncate text-white/85">{e.kindLabel}</span>
                      <span className={cn("rounded-md px-2 py-0.5 text-[11.5px]", statusTone[e.status])}>{statusText[e.status]}</span>
                      <span className="w-20 shrink-0 text-right text-[12px] text-white/50">{formatDay(e.at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

/** Applicant ka link: naye tab mein, bina referrer, nofollow */
function OutLink({ href, strong = false }: { href: string; strong?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={cn("mt-1 inline-flex max-w-full items-center gap-1.5 text-[13.5px] underline-offset-2 hover:underline", strong ? "text-accent-300" : "text-white/80")}
    >
      <span className="truncate">{href}</span>
      <ExternalLink className="size-3.5 shrink-0 opacity-60" />
    </a>
  );
}
