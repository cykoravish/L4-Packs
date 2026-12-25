import type { Metadata } from "next";
import { Check, CircleAlert, ExternalLink } from "lucide-react";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { AdminLink } from "@/components/admin/admin-link";
import { DiscordAction, RulesEditor, ServerPicker, SwitchRow } from "@/components/admin/discord-controls";
import { DiscordTabs } from "@/components/admin/discord-tabs";
import { getTeamOverview } from "@/db/queries/team";
import { RULES_MAX } from "@/lib/discord/settings";
import { defaultTeamRules } from "@/lib/discord/team";
import { requireAdmin } from "@/lib/guard";
import { cn, countOf } from "@/lib/utils";
import { pickTeamServer, postPanels, setUpTeam, toggleTeam, updateTeamRules } from "./actions";

export const metadata: Metadata = { title: "Team server" };

const note = "rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-[13px] leading-relaxed text-amber-100";
const small = "text-[12.5px] leading-relaxed text-white/55";
const link = "inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-300 hover:text-accent-200";
const who = { all: "Whole team", read: "Whole team reads, management writes", pay: "Paid Creators read, management writes", staff: "Staff and management", leads: "Management" } as const;

function Row({ ok, name, text, warn }: { ok: boolean; name: string; text: string; warn?: string | false }) {
  return (
    <li className="flex gap-3 py-2">
      <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", ok ? "bg-accent-400/15 text-accent-300" : "bg-white/[0.07] text-white/40")}>
        {ok ? <Check className="size-3.5" /> : <span className="size-1.5 rounded-full bg-current" />}
      </span>
      <span className="min-w-0">
        <span className="block text-[13.5px] text-white/90">
          {name} {!ok && <span className="text-[12px] text-white/45">(not created yet)</span>}
        </span>
        <span className="block text-[12px] leading-snug text-white/50">{text}</span>
        {warn && <span className="mt-0.5 block text-[12px] leading-snug text-amber-200">{warn}</span>}
      </span>
    </li>
  );
}

/** Admin → Discord → Team server (owner only): private server ka setup, access, bot ke posts, kaun andar hai */
export default async function TeamPage() {
  await requireAdmin("owner");
  const o = await getTeamOverview();
  const t = o.team;
  const st = o.status;
  const set = Boolean(st && st.roles.every((r) => r.exists) && st.channels.every((c) => c.exists && !c.changed));
  const started = Boolean(st && st.roles.some((r) => r.exists));
  const above = (st?.roles ?? []).filter((r) => !r.manual && !r.belowBot);
  const inside = o.people.filter((p) => p.here).length;

  return (
    <>
      <AdminHeading title="Discord" text="The private server for creators, staff and management. Who gets in, and what they see, comes from the website." />
      <DiscordTabs active="team" />

      {!o.ready && <p className={cn(note, "mt-6")}>Not connected: the DISCORD_BOT_TOKEN secret is missing.</p>}
      {o.error && <p className={cn(note, "mt-6")}>{o.error}</p>}
      {st?.missingPermissions && o.reinvite && (
        <p className={cn(note, "mt-6 flex flex-wrap items-center gap-x-3 gap-y-1")}>
          <CircleAlert className="size-4 shrink-0" />
          The bot is missing permissions on this server.
          <a href={o.reinvite} target="_blank" rel="noreferrer" className={link}>
            Update the bot&apos;s permissions <ExternalLink className="size-3.5" />
          </a>
        </p>
      )}

      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          <Panel title="Server" text={t.guildName ? `Connected to ${t.guildName}.` : "Choose the private team server."}>
            {o.guilds.length ? <ServerPicker guilds={o.guilds} current={t.guildId} action={pickTeamServer} /> : <p className="text-[13px] text-white/60">The bot isn&apos;t on a second server yet.</p>}
            {o.invite && (
              <a href={o.invite} target="_blank" rel="noreferrer" className={cn(link, "mt-4")}>
                Add the bot to a server <ExternalLink className="size-3.5" />
              </a>
            )}
          </Panel>

          {st && (
            <Panel
              title="Channels and roles"
              text={set ? "Everything is in place. Check again puts changed channel permissions back." : "Creates what's missing. It takes 2 clicks, because Discord allows about 40 changes per click."}
              action={<DiscordAction label={set ? "Check again" : started ? "Continue setup" : "Set up the server"} busyLabel="Setting up…" action={setUpTeam} primary={!set} />}
            >
              {above.length > 0 && (
                <p className={cn(note, "mb-3")}>Move the L4Packs role above {above.map((r) => `@${r.name}`).join(", ")} in Server Settings → Roles. Otherwise the bot can&apos;t give these roles.</p>
              )}
              {st.open.length > 0 && (
                <p className={cn(note, "mb-3")}>
                  Anyone who joins can see {st.open.map((c) => `#${c}`).join(", ")}. {st.open.length === 1 ? "It isn't" : "They aren't"} part of this setup: delete {st.open.length === 1 ? "it" : "them"} or make {st.open.length === 1 ? "it" : "them"} private in Discord.
                </p>
              )}
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-[11.5px] tracking-wide text-white/45 uppercase">Roles</p>
                  <ul className="divide-y divide-white/[0.05]">
                    {st.roles.map((r) => (
                      <Row key={r.key} ok={r.exists} name={`@${r.name}`} text={r.text} warn={r.manual && r.exists && r.belowBot && "Drag it above the L4Packs role in Discord."} />
                    ))}
                  </ul>
                </div>
                <div className="min-w-0">
                  <p className="text-[11.5px] tracking-wide text-white/45 uppercase">Channels</p>
                  <ul>
                    {st.channels.map((c) =>
                      c.parent ? (
                        <Row key={c.key} ok={c.exists} name={`#${c.name}`} text={`${c.text} ${who[c.access]}.`} warn={c.changed && "Permissions were changed in Discord."} />
                      ) : (
                        <li key={c.key} className="pt-3 text-[12px] font-medium tracking-wide text-white/75 uppercase">
                          {c.name}
                        </li>
                      ),
                    )}
                  </ul>
                </div>
              </div>
            </Panel>
          )}
        </div>

        <div className="grid min-w-0 gap-4">
          <Panel title="Access" text="Creators and staff get in and get their roles from the website. Everyone else sees no channels, even with an invite link.">
            {!o.roleSync && <p className={cn(note, "mb-3")}>Turn on &quot;Give roles from the website&quot; on the Public server tab first.</p>}
            <SwitchRow label="Give access from the website" on={t.access} disabled={!set && !t.access} toggle={toggleTeam.bind(null, "access")} />
            <p className={small}>
              Creators and staff see a Join button in their account settings and creator panel, and Discord asks them before they join. Permission changes, suspensions and bans reach Discord within minutes. Roles given by hand are put back to what the website says.
            </p>
            <div className="mt-4 border-t border-white/[0.06] pt-3">
              <SwitchRow label="Also remove people who lost access" on={t.kick} disabled={!t.access && !t.kick} toggle={toggleTeam.bind(null, "kick")} />
              <p className={small}>Off: they lose their roles and see nothing, but stay in the member list. On: the bot also removes them from the server. Someone with a role given by hand is never removed.</p>
            </div>
          </Panel>

          <Panel title="Bot posts" text="Automatic posts for the team.">
            <SwitchRow label="Post automatically" on={t.posts} disabled={!set && !t.posts} toggle={toggleTeam.bind(null, "posts")} />
            <ul className={cn(small, "mt-1 list-disc space-y-1 pl-4")}>
              <li>#applications: new creator and moderator applications</li>
              <li>#upload-confirmations: every upload that goes live</li>
              <li>#activity-logs: changes in this admin panel</li>
              <li>#bot-logs: joins, removed access and role problems</li>
            </ul>
            <div className="mt-4 border-t border-white/[0.06] pt-4">
              <DiscordAction label={Object.keys(t.panels).length ? "Update the guide messages" : "Post the guide messages"} busyLabel="Posting…" action={postPanels} disabled={!set} />
              <p className={cn(small, "mt-2")}>#about, #team-rules and #upload-guide. Pay rates and updates are written by management in Discord.</p>
            </div>
            <div className="mt-4 border-t border-white/[0.06] pt-4">
              <p className="text-[13.5px] font-medium">Team rules</p>
              <p className={cn(small, "mt-0.5 mb-2.5")}>One rule per line, numbers are added for you. Empty = the default rules.</p>
              <RulesEditor key={t.rules} value={t.rules} placeholder={defaultTeamRules.join("\n")} max={RULES_MAX} action={updateTeamRules} />
            </div>
          </Panel>

          {t.guildId && (
            <Panel title="People" text={`${countOf(o.people.length, "person", "people")} with access or in the server, ${inside} in the server.`}>
              {o.people.length ? (
                <ul className="max-h-[28rem] divide-y divide-white/[0.05] overflow-y-auto">
                  {o.people.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-4 py-2.5">
                      <span className="min-w-0">
                        <AdminLink href={`/admin/users/${p.id}`} className="block truncate text-[13.5px] text-white/90 hover:text-white">
                          {p.name}
                        </AdminLink>
                        <span className="block text-[12px] text-white/50">
                          {p.roles.length ? p.roles.join(", ") : "No access on the website"}
                          {p.categories > 0 && ` · ${countOf(p.categories, "category", "categories")}`}
                        </span>
                      </span>
                      <span className={cn("shrink-0 text-[12px]", p.failed ? "text-rose-300" : p.here ? "text-accent-300" : "text-white/45")}>{p.failed ? "Role problem" : p.here ? "In the server" : p.left ? "Left" : "Not joined"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-white/60">No creators or staff yet.</p>
              )}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
