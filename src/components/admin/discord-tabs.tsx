import { cn } from "@/lib/utils";
import { AdminLink } from "./admin-link";

const tabs = [
  { id: "public", label: "Public server", href: "/admin/discord" },
  { id: "team", label: "Team server", href: "/admin/discord/team" },
] as const;

/** Admin → Discord: public server | private team server */
export const DiscordTabs = ({ active }: { active: (typeof tabs)[number]["id"] }) => (
  <nav aria-label="Discord servers" className="mt-5 flex gap-2">
    {tabs.map((t) => (
      <AdminLink
        key={t.id}
        href={t.href}
        aria-current={t.id === active ? "page" : undefined}
        className={cn("inline-flex h-10 items-center rounded-xl px-4 text-[13.5px] transition-colors", t.id === active ? "bg-white/[0.1] font-medium text-white" : "text-white/60 hover:bg-white/[0.05] hover:text-white")}
      >
        {t.label}
      </AdminLink>
    ))}
  </nav>
);
