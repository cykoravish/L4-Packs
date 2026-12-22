import type { Metadata } from "next";
import { Check, CircleAlert, ExternalLink } from "lucide-react";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { DiscordAction, DiscordSwitch, RulesEditor, ServerPicker, StaffLogSwitch } from "@/components/admin/discord-controls";
import { AdminLink } from "@/components/admin/admin-link";
import { LAYOUT } from "@/lib/discord/blueprint";
import { defaultRules } from "@/lib/discord/panels";
import { RULES_MAX } from "@/lib/discord/settings";
import { getDiscordOverview, getMemberSync } from "@/db/queries/discord";
import { parseDbTime } from "@/db/types";
import { commandList } from "@/lib/discord/commands";
import { requireAdmin } from "@/lib/guard";
import { cn, formatDay, formatTime } from "@/lib/utils";
import { addCategoryRoles, postPanels, retryMembers, retryTitlePost, setUpAutoMod, setUpServer, syncAllMembers, updateCommands } from "./actions";

export const metadata: Metadata = { title: "Discord" };

const note = "rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-[13px] leading-relaxed text-amber-100";

const when = (at: string) => {
  const iso = parseDbTime(at).toISOString();
  return `${formatDay(iso)}, ${formatTime(iso)}`;
};

function Stat({ n, label, tone }: { n: number; label: string; tone?: "warn" | "bad" }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5">
      <p className={cn("text-[18px] font-semibold tabular-nums", tone === "bad" && n ? "text-rose-300" : tone === "warn" && n ? "text-amber-200" : "text-white")}>{n}</p>
      <p className="text-[11.5px] leading-snug text-white/50">{label}</p>
    </div>
  );
}

const postState = { posting: "Posting", posted: "Posted", failed: "Failed" } as const;

function Item({ ok, name, text, warn }: { ok: boolean; name: string; text: string; warn?: string }) {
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

/** Discord D1: bot kis server pe, server ka setup, AutoMod, ping picker, commands, staff log (owner only) */
export default async function DiscordPage() {
  await requireAdmin("owner");
  const [o, m] = await Promise.all([getDiscordOverview(), getMemberSync()]);
  const s = o.settings;
  const st = o.status;
  const set = Boolean(st && st.channels.every((c) => c.exists) && st.roles.every((r) => r.exists) && s.layout >= LAYOUT);
  const oldLayout = Boolean(st && s.layout < LAYOUT && st.channels.some((c) => c.exists));
  const groups = (st?.channels ?? []).filter((c) => c.kind === "category").map((c) => ({ cat: c, items: st!.channels.filter((x) => x.parent === c.key) }));
  const panelCount = Object.keys(s.panels).length;
  const roleProblem = [...(st?.roles ?? []), ...(st?.categoryRoles ?? [])].filter((r) => r.exists && !r.belowBot);
  const catRoles = st?.categoryRoles.filter((r) => r.exists).length ?? 0;

  return (
    <>
      <AdminHeading title="Discord" text="The L4Packs bot and how the server is set up. Members' downloads always happen on the website." />

      {!o.ready && <p className={cn(note, "mt-6")}>Not connected: the DISCORD_BOT_TOKEN secret is missing.</p>}
      {o.error && <p className={cn(note, "mt-6")}>{o.error}</p>}

      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          <Panel title="Server" text={s.guildName ? `Connected to ${s.guildName}.` : "Choose the server the bot works on."}>
            {o.guilds.length ? (
              <ServerPicker guilds={o.guilds.map((g) => ({ id: g.id, name: g.name }))} current={s.guildId} />
            ) : (
              <p className="text-[13px] text-white/60">The bot isn&apos;t on any server yet.</p>
            )}
            {o.invite && (
              <a href={o.invite} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-300 hover:text-accent-200">
                Add the bot to a server <ExternalLink className="size-3.5" />
              </a>
            )}
            <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">Only members of the L4Packs app team can add it, and only to a server where they have Manage Server.</p>
          </Panel>

          {st && (
            <Panel
              title="Channels and roles"
              text={
                set
                  ? "Everything is in place. Names can be changed in Discord, the bot keeps track of them."
                  : oldLayout
                    ? "New layout: categories, one channel per purpose and a requests forum. Setting up renames and moves the current channels once, and adds the new ones. Nothing is deleted."
                    : "Creates what's missing. Anything already there is kept as it is."
              }
              action={<DiscordAction label={set ? "Check again" : oldLayout ? "Move to the new layout" : "Set up the server"} busyLabel="Setting up…" action={setUpServer} primary={!set} />}
            >
              {roleProblem.length > 0 && (
                <p className={cn(note, "mb-3 flex gap-2")}>
                  <CircleAlert className="mt-0.5 size-4 shrink-0" />
                  Move the L4Packs role above {roleProblem.map((r) => `@${r.name}`).join(", ")} in Server Settings → Roles. Otherwise the bot can&apos;t give these roles.
                </p>
              )}
              <div className="grid gap-x-6 md:grid-cols-2">
                <div>
                  <h3 className="mt-1 text-[12px] font-medium tracking-wide text-white/45 uppercase">Roles</h3>
                  <ul className="divide-y divide-white/[0.06]">
                    {st.roles.map((r) => (
                      <Item key={r.key} ok={r.exists} name={`@${r.name}`} text={r.text} />
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="mt-1 text-[12px] font-medium tracking-wide text-white/45 uppercase">Channels</h3>
                  {groups.map((g) => (
                    <div key={g.cat.key} className="mt-2">
                      <p className={cn("flex items-center gap-1.5 text-[12px] font-semibold tracking-wide uppercase", g.cat.exists ? "text-white/70" : "text-white/40")}>
                        {g.cat.name} {!g.cat.exists && <span className="font-normal tracking-normal normal-case">(not created yet)</span>}
                      </p>
                      <ul className="divide-y divide-white/[0.06] border-l border-white/[0.06] pl-3">
                        {g.items.length ? (
                          g.items.map((c) => <Item key={c.key} ok={c.exists} name={c.kind === "forum" ? `${c.name} (forum)` : `#${c.name}`} text={c.text} />)
                        ) : (
                          <li className="py-2 text-[12px] text-white/45">{g.cat.text}</li>
                        )}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          )}

          {st && (
            <Panel title="Members and roles" text="The website gives and removes these roles by itself. Ping roles and Discord's own roles are never touched.">
              <div className="grid gap-1">
                <DiscordSwitch name="roleSync" label="Give roles from the website" on={s.roleSync} disabled={!set} />
                <p className="text-[12.5px] leading-relaxed text-white/55">
                  Member: everyone who logged in on l4packs.com. Creator: can upload anything. Staff: owner and staff. Premium: comes with L4 Premium. Banned or
                  suspended accounts lose them. Changes reach Discord within a few minutes, and failed ones are tried again automatically.
                </p>
              </div>
              <div className="mt-4 grid gap-1">
                <DiscordSwitch name="autoJoin" label="Add members to the server when they log in" on={s.autoJoin} disabled={!set} />
                <p className="text-[12.5px] leading-relaxed text-white/55">
                  Only with their permission: the login card has a &quot;Join the L4Packs Discord&quot; tick, and Discord shows &quot;Join servers for you&quot; before
                  they agree. Members already on the server can press &quot;Get my roles&quot; in #welcome.
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Stat n={m.linked} label="Logged in with Discord" />
                <Stat n={m.done} label="Have their roles" />
                <Stat n={m.away} label="Not in the server" />
                <Stat n={m.joined} label="Joined from the website" />
                <Stat n={m.pending} label="Waiting" tone="warn" />
                <Stat n={m.failed} label="Failed" tone="bad" />
              </div>

              {m.problems.length > 0 && (
                <ul className="mt-4 divide-y divide-white/[0.06] rounded-xl border border-rose-300/15 bg-rose-300/[0.04] px-3">
                  {m.problems.map((p) => (
                    <li key={p.id} className="py-2 text-[12.5px]">
                      <span className="text-white/85">{p.name}</span> <span className="text-white/40">· {when(p.at)}</span>
                      {p.error && <span className="block leading-snug text-rose-200/80">{p.error}</span>}
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                <DiscordAction label="Sync everyone now" busyLabel="Syncing…" action={syncAllMembers} disabled={!s.roleSync} />
                {m.failed > 0 && <DiscordAction label="Retry failed" busyLabel="Retrying…" action={retryMembers} />}
              </div>

              <div className="mt-5 border-t border-white/[0.06] pt-4">
                <p className="text-[13.5px] font-medium">Category creator roles</p>
                <p className="mt-0.5 mb-2.5 text-[12.5px] leading-relaxed text-white/55">
                  Optional: &quot;Anime creator&quot;, &quot;Movies creator&quot;… for each pack category a creator can upload to.{" "}
                  {catRoles ? `${catRoles} of ${st.categoryRoles.length} are on the server.` : "Not created yet."}
                </p>
                <DiscordAction
                  label={catRoles === st.categoryRoles.length ? "Check again" : "Create category roles"}
                  busyLabel="Creating…"
                  action={addCategoryRoles}
                  disabled={!set}
                />
              </div>
            </Panel>
          )}
        </div>

        <div className="grid min-w-0 gap-4">
          {st && (
            <Panel
              title="New title posts"
              text="When a title gets its first pack on the site, the bot posts it in #new-sources with its picture, a ping for @Drops ping and a button to the title page."
            >
              <DiscordSwitch name="announce" label="Post new titles automatically" on={s.announce} disabled={!s.channels.newSources} />
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
                Titles already on the site when this is turned on are not posted. Other news is posted by hand in #announcements.
              </p>
              {m.posts.length > 0 && (
                <ul className="mt-3 divide-y divide-white/[0.06]">
                  {m.posts.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[12.5px]">
                      <span className="min-w-0 flex-1 truncate text-white/85">{p.title}</span>
                      <span className={cn(p.status === "failed" ? "text-rose-300" : p.status === "posting" ? "text-amber-200" : "text-accent-300")}>{postState[p.status]}</span>
                      <span className="text-white/40">{when(p.at)}</span>
                      {p.status !== "posted" && <DiscordAction label="Try again" busyLabel="Posting…" action={retryTitlePost.bind(null, p.id)} />}
                      {p.error && <span className="basis-full leading-snug text-rose-200/80">{p.error}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {st && (
            <Panel
              title="Panels and rules"
              text="The bot's messages in each channel: welcome + ping picker, rules, pack search, creator kit, support (tickets), apply, upload guide, and the pinned How to request post in the forum. Pressing it again updates the same messages."
            >
              <DiscordAction label={panelCount ? "Update all panels" : "Post all panels"} busyLabel="Posting…" action={postPanels} disabled={!set} primary={set && !panelCount} />
              <div className="mt-5 border-t border-white/[0.06] pt-4">
                <p className="text-[13.5px] font-medium">Server rules</p>
                <p className="mt-0.5 mb-2.5 text-[12.5px] leading-relaxed text-white/55">One rule per line, numbers are added for you. Leave it empty for our default rules. Saving updates #rules right away.</p>
                <RulesEditor value={s.rules} placeholder={defaultRules} max={RULES_MAX} />
              </div>
            </Panel>
          )}

          {st && (
            <Panel
              title="Requests forum"
              text="Every request (website or Discord) gets its own post with tags: status, pack type, category and Priority. +1 works on the post. When the status changes the post updates; done and rejected posts are closed."
            >
              <DiscordSwitch name="forum" label="Post requests in the forum" on={s.forum} disabled={!set} />
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
                Members can&apos;t make posts themselves, only through the Request button or /request, so every post looks the same. They can reply inside posts. Open requests from before are
                posted a few at a time.
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stat n={m.forum.posted} label="Posts" />
                <Stat n={m.forum.waiting} label="Waiting to post" tone="warn" />
                <Stat n={m.forum.failed} label="Failed" tone="bad" />
              </div>
              {m.forum.problems.length > 0 && (
                <ul className="mt-3 divide-y divide-white/[0.06] rounded-xl border border-rose-300/15 bg-rose-300/[0.04] px-3">
                  {m.forum.problems.map((p) => (
                    <li key={p.id} className="py-2 text-[12.5px]">
                      <span className="text-white/85">{p.title ?? `Request ${p.id}`}</span> <span className="text-white/40">· {when(p.at)}</span>
                      {p.error && <span className="block leading-snug text-rose-200/80">{p.error}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 border-t border-white/[0.06] pt-4">
                <DiscordSwitch name="dms" label="DM members when their request or application changes" on={s.dms} disabled={!set} />
                <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
                  Requests: when it is being cut, when it is up (people who pressed +1 too) and when it is rejected, with your reason. Applications: approved or rejected, with your
                  reason. Members can turn DMs off (button in the DM, or Account → Settings).
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <Stat n={m.dms.sent} label="Sent (7 days)" />
                  <Stat n={m.dms.waiting} label="Waiting" tone="warn" />
                  <Stat n={m.dms.failed} label="Not delivered" tone="bad" />
                </div>
                {m.dms.problems.length > 0 && (
                  <ul className="mt-3 divide-y divide-white/[0.06] rounded-xl border border-rose-300/15 bg-rose-300/[0.04] px-3">
                    {m.dms.problems.map((p) => (
                      <li key={p.id} className="py-2 text-[12.5px]">
                        <span className="text-white/85">{p.name}</span> <span className="text-white/40">· {p.kind} · {when(p.at)}</span>
                        {p.error && <span className="block leading-snug text-rose-200/80">{p.error}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Panel>
          )}

          {st && (
            <Panel
              title="Support tickets"
              text="The #support panel has a topic list. Picking one opens a short form, then a private channel in Tickets that only the member and Staff can see. Closing saves the whole chat here."
            >
              <DiscordSwitch name="tickets" label="Let members open tickets" on={s.tickets} disabled={!set} />
              <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
                Topics: download problem, account or login, report a pack, Premium, creator help, business or sponsorship, something else. One open ticket per member, 5 a day. New and
                closed tickets are posted in #staff-log.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Stat n={m.tickets?.open ?? 0} label="Open now" tone="warn" />
                <Stat n={m.tickets?.week ?? 0} label="Opened (7 days)" />
              </div>
              <AdminLink href="/admin/tickets" className="mt-3 inline-flex text-[13px] font-medium text-accent-300 hover:text-accent-200">
                See all tickets
              </AdminLink>
            </Panel>
          )}

          {st && (
            <Panel title="Protection and extras">
              <div className="grid gap-5">
                <div>
                  <p className="text-[13.5px] font-medium">AutoMod</p>
                  <p className="mt-0.5 mb-2.5 text-[12.5px] leading-relaxed text-white/55">
                    Discord&apos;s own filter: blocks spam, mass mentions, slurs and sexual content, and invites to other servers. Alerts go to #staff-log. Staff are not filtered.
                  </p>
                  <DiscordAction label="Set up AutoMod" busyLabel="Setting up…" action={setUpAutoMod} disabled={!set} />
                </div>
                <div>
                  <p className="text-[13.5px] font-medium">Slash commands</p>
                  <p className="mt-0.5 mb-2.5 text-[12.5px] leading-relaxed text-white/55">{commandList.map((c) => `/${c.name}`).join(", ")}. Press this after a deploy that adds commands.</p>
                  <DiscordAction label="Update commands" busyLabel="Updating…" action={updateCommands} disabled={!o.ready} />
                </div>
                <div>
                  <StaffLogSwitch on={s.staffLog} disabled={!s.channels.staffLog} />
                  <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
                    Every change in this admin panel (the audit log) is posted there. Everyone with the Staff role can read it.
                  </p>
                </div>
                <p className="text-[12px] leading-relaxed text-white/45">
                  Onboarding questions are set up in Discord itself (Server Settings → Onboarding, needs Community turned on). The ping roles can be used as answers there.
                </p>
              </div>
            </Panel>
          )}

        </div>
      </div>
    </>
  );
}
