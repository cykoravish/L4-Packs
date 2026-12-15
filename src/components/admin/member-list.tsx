import { ChevronRight } from "lucide-react";
import { UserAvatar } from "@/components/layout/user-menu";
import { AdminLink as Link } from "@/components/admin/admin-link";
import type { Member } from "@/db/queries/users";
import { permissionLabels, type Permission } from "@/lib/permissions";
import { formatDay } from "@/lib/utils";
import { RoleTag } from "./admin-bits";

/** Users / Creators / Roles pages ki list. Poori row link hai → us bande ka page. */
export function MemberList({ members, show }: { members: Member[]; show: "joined" | "permissions" }) {
  return (
    <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
      {members.map((m) => (
        <li key={m.id}>
          <Link href={`/admin/users/${m.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.03]">
            <UserAvatar user={m} className="size-9 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate text-[13.5px] font-medium text-white/90">{m.name}</span>
                <RoleTag role={m.role} status={m.status} />
              </span>
              {show === "permissions" ? (
                <PermissionChips permissions={m.permissions} owner={m.role === "owner"} />
              ) : (
                m.discordId && <span className="mt-0.5 block truncate font-mono text-[11px] text-white/45">{m.discordId}</span>
              )}
            </span>
            {show === "joined" && (
              <span className="shrink-0 text-[12px] text-white/50 max-sm:hidden">Joined {formatDay(m.createdAt)}</span>
            )}
            <ChevronRight className="size-4 shrink-0 text-white/30" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function PermissionChips({ permissions, owner }: { permissions: readonly Permission[]; owner: boolean }) {
  if (owner) return <span className="mt-0.5 block text-[12px] text-white/50">Full access</span>;
  if (!permissions.length) return <span className="mt-0.5 block text-[12px] text-amber-200/80">No permissions yet</span>;
  return (
    <span className="mt-1.5 flex flex-wrap gap-1">
      {permissionLabels(permissions).map((label) => (
        <span key={label} className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11.5px] text-white/65">
          {label}
        </span>
      ))}
    </span>
  );
}

export function EmptyState({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/12 px-6 py-12 text-center">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-white/55">{text}</p>
      {children && <div className="mt-5 flex justify-center">{children}</div>}
    </div>
  );
}
