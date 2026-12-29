import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AccessEditor } from "@/components/admin/access-editor";
import { ActivityList, Panel, RoleTag } from "@/components/admin/admin-bits";
import { PremiumControls } from "@/components/admin/premium-admin";
import { DiscordRoleControls, FreshNotice, SessionControls, StatusControls } from "@/components/admin/user-controls";
import { UserAvatar } from "@/components/layout/user-menu";
import { AdminLink as Link } from "@/components/admin/admin-link";
import { listAudit } from "@/db/queries/audit";
import { premiumState } from "@/db/queries/premium";
import { getUserDetail } from "@/db/queries/users";
import { isFresh, requireAdmin } from "@/lib/guard";
import { canModerate, isOwner } from "@/lib/permissions";
import { formatDay } from "@/lib/utils";

// Discord pe inse sirf Audio Creator milta hai (lib/discord/roles.ts)
const audioUploads: string[] = ["upload.music", "upload.sfx", "upload.voice-line"];

export const metadata: Metadata = { title: "User" };

/**
 * Ek user: kaun hai, kya kar sakta hai (sirf owner badal sakta hai), suspend / ban, logout, history.
 * Jo controls is admin ke haq mein nahi, woh dikhte hi nahi; asli rok db/queries/users.ts mein.
 */
export default async function UserPage({ params }: PageProps<"/admin/users/[id]">) {
  const actor = await requireAdmin("user.manage");
  const { id } = await params;
  const owner = isOwner(actor);
  const [user, history, premium] = await Promise.all([getUserDetail(id), owner ? listAudit({ userId: id, limit: 10 }) : null, owner ? premiumState(id) : null]);
  if (!user) notFound();

  const self = actor.id === user.id;
  const moderate = canModerate(actor, user);
  const editAccess = owner && user.role !== "owner";
  const fresh = isFresh(actor);

  const facts: [string, React.ReactNode][] = [
    ["Discord ID", user.discordId ? <span className="font-mono text-[12px] select-all">{user.discordId}</span> : "Not linked"],
    ...(owner ? [["Email", <span key="e" className="select-all wrap-anywhere">{user.email}</span>] as [string, React.ReactNode]] : []),
    ["Joined", formatDay(user.createdAt)],
    ["Last active", user.lastSeen ?? "Not logged in"],
    ["Devices logged in", user.devices],
  ];

  return (
    <>
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-[13px] text-white/55 transition-colors hover:text-white">
        <ArrowLeft className="size-4" /> Users
      </Link>

      <header className="mt-4 flex items-center gap-4">
        <UserAvatar user={user} className="size-14 shrink-0 text-[20px]" />
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.4rem,2.4vw,1.8rem)] leading-tight font-bold tracking-[-0.03em] wrap-anywhere">{user.name}</h1>
          {user.publicName && <p className="mt-0.5 text-[13px] text-white/60">Shown on the site as {user.publicName}</p>}
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-white/55">
            {user.role === "user" ? "Member" : <RoleTag role={user.role} />}
            {user.status !== "active" && <RoleTag role={user.role} status={user.status} />}
            {self && "This is you"}
          </p>
        </div>
      </header>

      {!fresh && (editAccess || moderate || self) && <FreshNotice />}

      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          {editAccess && (
            <AccessEditor
              userId={user.id}
              name={user.name}
              role={user.role}
              permissions={user.permissions}
              fresh={fresh}
            />
          )}
          {editAccess && (
            <DiscordRoleControls
              userId={user.id}
              title={user.discordTitle}
              plan={user.creatorPlan}
              staff={user.role === "staff"}
              creator={user.permissions.some((p) => p.startsWith("upload.") && !audioUploads.includes(p))}
              audio={user.permissions.some((p) => audioUploads.includes(p))}
              fresh={fresh}
            />
          )}
          {user.role === "owner" && (
            <Panel title="Role and permissions">
              <p className="text-[13px] leading-relaxed text-white/60">
                The owner has full access. For safety it can&apos;t be changed, suspended or banned from this panel.
              </p>
            </Panel>
          )}
          {!owner && !moderate && (
            <Panel title="Managed by the owner">
              <p className="text-[13px] leading-relaxed text-white/60">Only the owner can change staff and creator accounts.</p>
            </Panel>
          )}
          {history && (
            <Panel
              title="History"
              text="Latest changes made to this account."
              action={
                history.total > history.items.length && (
                  <Link href={`/admin/audit?user=${user.id}`} className="shrink-0 text-[12.5px] text-white/60 underline-offset-2 hover:text-white hover:underline">
                    See all {history.total}
                  </Link>
                )
              }
            >
              <ActivityList items={history.items} showTarget={false} empty="No changes yet." />
            </Panel>
          )}
        </div>

        <div className="grid min-w-0 gap-4 xl:order-none max-xl:order-first">
          <Panel title="Account">
            <dl className="space-y-2.5 text-[13px]">
              {facts.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4">
                  <dt className="shrink-0 text-white/55">{label}</dt>
                  <dd className="min-w-0 text-right text-white/90">{value}</dd>
                </div>
              ))}
            </dl>
            {(moderate || self) && <SessionControls userId={user.id} name={user.name} self={self} fresh={fresh} />}
          </Panel>
          {premium && user.role !== "owner" && <PremiumControls userId={user.id} name={user.name} state={premium} fresh={fresh} />}
          {moderate && (
            <StatusControls
              userId={user.id}
              name={user.name}
              status={user.status}
              reason={user.statusReason}
              until={user.suspendedUntil && formatDay(user.suspendedUntil)}
              fresh={fresh}
            />
          )}
        </div>
      </div>
    </>
  );
}
