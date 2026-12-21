import type { Metadata } from "next";
import { Check, CircleAlert, ExternalLink } from "lucide-react";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { DiscordAction, DiscordSwitch, ServerPicker, StaffLogSwitch } from "@/components/admin/discord-controls";
import { getDiscordOverview, getMemberSync } from "@/db/queries/discord";
import { parseDbTime } from "@/db/types";
import { commandList } from "@/lib/discord/commands";
import { requireAdmin } from "@/lib/guard";
import { cn, formatDay, formatTime } from "@/lib/utils";
import { addCategoryRoles, postPings, postRequestPanel, retryMembers, retryTitlePost, setUpAutoMod, setUpServer, syncAllMembers, updateCommands } from "./actions";

export const metadata: Metadata = { title: "Discord" };

const note = "rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-[13px] leading-relaxed text-amber-100";

const comingNext: [string, string][] = [
  ["Support tickets", "A ticket panel with topics, private ticket channels, transcripts in the admin panel."],
];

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
  const set = Boolean(st && st.channels.every((c) => c.exists) && st.roles.every((r) => r.exists));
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
              text={set ? "Everything is in place. Names can be changed in Discord, the bot keeps track of them." : "Creates what's missing. Anything already there is kept as it is."}
              action={<DiscordAction label={set ? "Check again" : "Set up the server"} busyLabel="Setting up…" action={setUpServer} primary={!set} />}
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
                  <ul className="divide-y divide-white/[0.06]">
                    {st.channels.map((c) => (
                      <Item key={c.key} ok={c.exists} name={c.category ? c.name : `#${c.name}`} text={c.text} />
                    ))}
                  </ul>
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
              title="Requests and applications"
              text="/request and /apply open a short form in Discord. They land in the same lists as the website (Requests, Applications), marked as from Discord."
            >
              <div className="grid gap-5">
                <div>
                  <p className="text-[13.5px] font-medium">Request panel</p>
                  <p className="mt-0.5 mb-2.5 text-[12.5px] leading-relaxed text-white/55">
                    A message in #requests with &quot;Request a pack&quot; and &quot;Become a creator&quot; buttons. New requests are posted in the channel with a +1 button.
                    Server boosters go to the top of the queue.
                  </p>
                  <DiscordAction
                    label={s.requestMessage ? "Update the request panel" : "Post the request panel"}
                    busyLabel="Posting…"
                    action={postRequestPanel}
                    disabled={!s.channels.requests}
                  />
                </div>
                <div>
                  <DiscordSwitch name="dms" label="DM members when their request or application changes" on={s.dms} disabled={!set} />
                  <p className="mt-1 text-[12.5px] leading-relaxed text-white/55">
                    Requests: when it is being cut, when it is up (people who pressed +1 too) and when it is rejected, with your reason. Applications: approved or
                    rejected, with your reason. Members can turn DMs off (button in the DM, or Account → Settings). Sent within a few minutes.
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
              </div>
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
                  <p className="text-[13.5px] font-medium">Ping picker</p>
                  <p className="mt-0.5 mb-2.5 text-[12.5px] leading-relaxed text-white/55">
                    A message in #welcome with buttons: members choose pings for new titles and site news, and get their website roles. Pressing it again updates the same message.
                  </p>
                  <DiscordAction label={s.pingMessage ? "Update the ping picker" : "Post the ping picker"} busyLabel="Posting…" action={postPings} disabled={!set} />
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

          <Panel title="Coming next" text="Built step by step, in this order.">
            <ol className="grid gap-3">
              {comingNext.map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/[0.06] text-[12px] text-white/60 tabular-nums">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] text-white/90">{t}</span>
                    <span className="block text-[12px] leading-snug text-white/50">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </>
  );
}
