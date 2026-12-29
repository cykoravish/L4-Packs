import type { Metadata } from "next";
import { Check, CircleAlert, ExternalLink } from "lucide-react";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { DiscordTabs } from "@/components/admin/discord-tabs";
import { DiscordAction, DiscordSwitch, RulesEditor, ServerPicker, StaffLogSwitch } from "@/components/admin/discord-controls";
import { AdminLink } from "@/components/admin/admin-link";
import { LAYOUT, type RoleKind } from "@/lib/discord/blueprint";
import { defaultRules } from "@/lib/discord/panels";
import { RULES_MAX } from "@/lib/discord/settings";
import { TRAP_TIMEOUT_HOURS } from "@/lib/discord/setup";
import { commandGroups, commandList } from "@/lib/discord/commands";
import { getDiscordOverview, getMemberSync } from "@/db/queries/discord";
import { parseDbTime } from "@/db/types";
import { requireAdmin } from "@/lib/guard";
import { cn, formatDay, formatTime } from "@/lib/utils";
import { postPanels, removeOld, retryMembers, retryPackPost, setUpAutoMod, setUpOnboarding, setUpServer, syncAllMembers, updateCommands, useLogoAvatar } from "./actions";

export const metadata: Metadata = { title: "Discord" };

const note = "rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-[13px] leading-relaxed text-amber-100";
const small = "text-[12.5px] leading-relaxed text-white/55";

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
const roleGroups: { kind: RoleKind; title: string }[] = [
  { kind: "manual", title: "Given by hand" },
  { kind: "synced", title: "From the website" },
  { kind: "pick", title: "Picked by members" },
];
const groupTitles = { moderation: "Moderation", security: "Security", management: "Management" } as const;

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

/** Admin → Discord (owner only): public server ka setup, roles, panels, forums, tickets, staff commands, suraksha */
export default async function DiscordPage() {
  await requireAdmin("owner");
  const [o, m] = await Promise.all([getDiscordOverview(), getMemberSync()]);
  const s = o.settings;
  const st = o.status;
  const set = Boolean(st && st.channels.every((c) => c.exists) && st.roles.every((r) => r.exists) && s.layout >= LAYOUT);
  const started = Boolean(st && s.layout < LAYOUT && (st.channels.some((c) => c.exists) || st.roles.some((r) => r.exists)));
  const groups = (st?.channels ?? []).filter((c) => c.kind === "category").map((c) => ({ cat: c, items: st!.channels.filter((x) => x.parent === c.key) }));
  const panelCount = Object.keys(s.panels).length;
  // Bot sirf apne se neeche wale roles de sakta hai (haath wale roles upar hi rehne chahiye)
  const roleProblem = (st?.roles ?? []).filter((r) => r.kind !== "manual" && r.exists && !r.belowBot);
  const automodMissing = st?.automod.filter((r) => !r.exists).length ?? 0;
  const commandsBy = (g: keyof typeof groupTitles) => commandList.filter((c) => commandGroups[c.name] === g).map((c) => ("type" in c && c.type === 2 ? `${c.name} (right-click a member → Apps)` : `/${c.name}`)).join(", ");

  return (
    <>
      <AdminHeading title="Discord" text="The L4Packs bot and how the public server is set up. Members' downloads always happen on the website." />
      <DiscordTabs active="public" />

      {!o.ready && <p className={cn(note, "mt-6")}>Not connected: the DISCORD_BOT_TOKEN secret is missing.</p>}
      {o.error && <p className={cn(note, "mt-6")}>{o.error}</p>}
      {st?.missingPermissions && o.reinvite && (
        <p className={cn(note, "mt-6 flex flex-wrap items-center gap-x-3 gap-y-1")}>
          <CircleAlert className="size-4 shrink-0" />
          The bot needs new permissions for the staff commands (kick, ban, timeout, audit log).
          <a href={o.reinvite} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-accent-300 hover:text-accent-200">
            Update the bot&apos;s permissions <ExternalLink className="size-3.5" />
          </a>
        </p>
      )}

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
            <div className="mt-4 border-t border-white/[0.06] pt-4">
              <p className="text-[13.5px] font-medium">Bot and server picture</p>
              <p className={cn(small, "mt-0.5 mb-2.5")}>Uses the lime L4 logo as the bot&apos;s profile picture and as the connected server&apos;s icon. Discord allows a few changes an hour.</p>
              <DiscordAction label="Use the L4 logo" busyLabel="Uploading…" action={useLogoAvatar} disabled={!o.ready} />
            </div>
          </Panel>

          {st && (
            <Panel
              title="Channels and roles"
              text={
                set
                  ? "Everything is in place. Names can be changed in Discord, the bot keeps track of them."
                  : started
                    ? "New layout: plain names, 7 categories, the anti-spam trap at the top, Premium, Partners and Activities. Existing channels are renamed, moved and get new permissions once. Discord allows about 40 changes per click, so it can take 2 clicks."
                    : "Creates what's missing. Anything already there is kept as it is."
              }
              action={<DiscordAction label={set ? "Check again" : started ? "Continue setup" : "Set up the server"} busyLabel="Setting up…" action={setUpServer} primary={!set} />}
            >
              {roleProblem.length > 0 && (
                <p className={cn(note, "mb-3 flex gap-2")}>
                  <CircleAlert className="mt-0.5 size-4 shrink-0" />
                  Move the L4Packs role above {roleProblem.map((r) => `@${r.name}`).join(", ")} in Server Settings → Roles. Otherwise the bot can&apos;t give these roles.
                </p>
              )}
              <div className="grid gap-x-6 md:grid-cols-2">
                <div>
                  {roleGroups.map((g) => (
                    <div key={g.kind} className="mt-1 mb-2">
                      <h3 className="text-[12px] font-medium tracking-wide text-white/45 uppercase">{g.title}</h3>
                      <ul className="divide-y divide-white/[0.06]">
                        {st.roles
                          .filter((r) => r.kind === g.kind)
                          .map((r) => (
                            <Item key={r.key} ok={r.exists} name={`@${r.name}`} text={r.text} warn={r.kind === "manual" && r.exists && r.belowBot ? "Give it its permissions in Discord and drag it above L4Packs." : undefined} />
                          ))}
                      </ul>
                    </div>
                  ))}
                  <p className="mt-1 text-[12px] leading-snug text-white/45">Server Booster is Discord&apos;s own role and is given when someone boosts.</p>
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
              {st.oldItems.length > 0 && (
                <div className="mt-5 border-t border-white/[0.06] pt-4">
                  <p className="text-[13.5px] font-medium">Old channels and roles</p>
                  <p className={cn(small, "mt-0.5 mb-2.5")}>
                    From the previous layout, not needed on the public server anymore: {st.oldItems.join(", ")}. Creator and staff chat move to the L4Packs Team server. Removing deletes them in Discord.
                  </p>
                  <DiscordAction label="Remove old channels and roles" busyLabel="Removing…" action={removeOld} disabled={!set} confirm="Their messages are deleted for good." />
                </div>
              )}
            </Panel>
          )}

          {st && (
            <Panel title="Members and roles" text="The website gives and removes the website roles by itself. Roles members pick and Discord's own roles are never touched.">
              <div className="grid gap-1">
                <DiscordSwitch name="roleSync" label="Give roles from the website" on={s.roleSync} disabled={!set} />
                <p className={small}>
                  Member: everyone who logged in on l4packs.com. Moderator or Creator Manager: staff, by the Discord title on their user page. Paid or Volunteer Creator: can upload
                  packs, pictures or tutorials (creator plan on the user page). Audio Creator: music, SFX or voice lines. L4 Premium: comes with Premium. Banned or suspended accounts
                  lose them. Changes reach Discord within minutes, without anyone pressing a button.
                </p>
              </div>
              <div className="mt-4 grid gap-1">
                <DiscordSwitch name="autoJoin" label="Add members to the server when they log in" on={s.autoJoin} disabled={!set} />
                <p className={small}>
                  Only with their permission: the login card has a &quot;Join the L4Packs Discord&quot; tick, and Discord shows &quot;Join servers for you&quot; before they agree.
                  Members who join by themselves get their roles within 10 minutes (needs Server Members Intent on in the Developer Portal → Bot), or as soon as they press any
                  bot button.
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
            </Panel>
          )}

          {st && (
            <Panel title="Staff commands" text="Members don't see any slash commands. Staff use these, everything else works with buttons, forms and onboarding.">
              <ul className="grid gap-2 text-[12.5px] leading-relaxed">
                {(Object.keys(groupTitles) as (keyof typeof groupTitles)[]).map((g) => (
                  <li key={g}>
                    <span className="font-medium text-white/85">{groupTitles[g]}:</span> <span className="text-white/60">{commandsBy(g)}</span>
                  </li>
                ))}
              </ul>
              <p className={cn(small, "mt-3")}>
                Who can use them: the owner, and staff with &quot;Discord moderation&quot; (moderation + security) or &quot;Discord management&quot; on their user page. They must
                have logged in on the website once. Ban, kick, lockdown, anti-raid, big purges, clearing all warnings and announcements ask to confirm first. Every action is saved
                and posted in #mod-log. Staff can&apos;t use them on other staff, only the owner can.
              </p>
              <div className="mt-3">
                <DiscordAction label="Update commands" busyLabel="Updating…" action={updateCommands} disabled={!o.ready} />
                <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">Press after a deploy that changes commands. This also removes the old public commands.</p>
              </div>
              {m.cases.length > 0 && (
                <ul className="mt-4 divide-y divide-white/[0.06]">
                  {m.cases.map((c) => (
                    <li key={c.id} className="py-2 text-[12.5px]">
                      <span className="text-white/85">
                        #{c.id} {c.action}
                        {c.target && ` · ${c.target}`}
                      </span>{" "}
                      <span className="text-white/40">
                        · {c.moderator} · {when(c.at)}
                      </span>
                      {c.reason && <span className="block leading-snug text-white/55">{c.reason}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </div>

        <div className="grid min-w-0 gap-4">
          {st && (
            <Panel title="Onboarding" text="Discord's own Channels & Roles: when someone joins, Discord asks which editing software they use and which pings they want. No roles channel needed.">
              {!st.community && (
                <p className={cn(note, "mb-3")}>
                  Needs Community: in Discord open Server Settings → Enable Community, pick #rules as the rules channel and #mod-log for community updates. Then press Set up
                  onboarding.
                </p>
              )}
              <p className={cn(small, "mb-2.5")}>
                {st.onboarding ? "Onboarding is on." : "Not set up yet."} Questions: editing software with their logos (After Effects, Premiere Pro, CapCut, Alight Motion, DaVinci Resolve, Other,
                I don&apos;t edit) and pings (New Scenepacks, New Audios, Announcements, Events). None of these roles gives any access. The logos are added as server
                emojis (the bot needs the newest permissions for that).
              </p>
              <DiscordAction label={st.onboarding ? "Set it up again" : "Set up onboarding"} busyLabel="Setting up…" action={setUpOnboarding} disabled={!set || !st.community} primary={set && st.community && !st.onboarding} />
            </Panel>
          )}

          {st && (
            <Panel title="Voice rooms" text="Joining the Join to Create voice channel gives a member their own room and moves them into it. The room is deleted when the last person leaves.">
              <DiscordSwitch name="voiceRooms" label="Join to Create" on={s.voiceRooms} disabled={!s.channels.voiceCreate} />
              <p className={cn(small, "mt-1")}>
                {s.channels.voiceCreate
                  ? "The owner of a room can rename it, set a member limit and disconnect people, only in their own room. Up to 25 rooms at once."
                  : "The channel isn't there yet: press the button in Channels and roles first."}
              </p>
              {s.voiceRooms && o.gateway && <p className={cn("mt-2 text-[12.5px]", o.gateway.ok ? "text-accent-300" : "text-amber-200/90")}>{o.gateway.text}</p>}
            </Panel>
          )}

          {st && (
            <Panel title="Typed search" text="Members type l4 and a character or a title in #pack-search, or mention the bot. The bot replies with the packs and the links to the website.">
              <DiscordSwitch name="textSearch" label="Search by typing l4" on={s.textSearch} disabled={!s.channels.packSearch} />
              <p className={cn(small, "mt-1")}>
                Example: l4 ada wong. Works only in #pack-search, other messages there are ignored. The Search packs button keeps working. Needs &quot;Message Content Intent&quot; in the Discord
                Developer Portal.
              </p>
              {s.textSearch && o.gateway && <p className={cn("mt-2 text-[12.5px]", o.gateway.ok ? "text-accent-300" : "text-amber-200/90")}>{o.gateway.text}</p>}
            </Panel>
          )}

          {st && (
            <Panel title="Protection" text="Discord's AutoMod, set up by the bot. Alerts go to #mod-log. Staff are never filtered.">
              <ul className="grid gap-1 text-[12.5px]">
                {st.automod.map((r) => (
                  <li key={r.name} className={r.exists ? "text-white/75" : "text-white/45"}>
                    {r.exists ? "On" : "Not set up"}: {r.name.replace("L4: ", "")}
                  </li>
                ))}
              </ul>
              <p className={cn(small, "mt-2.5")}>
                Spam bot trap: any message in #dont-type is blocked, the sender gets a {TRAP_TIMEOUT_HOURS} hour timeout (not a ban, so a real member can be helped) and staff get an
                alert. Scam links and mass mentions also give a short timeout. Setting up also turns on verification Medium (accounts older than 5 minutes) and the media filter.
                Raids: /antiraid pauses invites and DMs, /lockdown stops all chat.
              </p>
              <div className="mt-3">
                <DiscordAction label={automodMissing ? "Set up protection" : "Check again"} busyLabel="Setting up…" action={setUpAutoMod} disabled={!set} primary={set && automodMissing > 0} />
              </div>
              <div className="mt-5 border-t border-white/[0.06] pt-4">
                <DiscordSwitch name="spamGuard" label="Stop repeated message spam" on={s.spamGuard} disabled={!set} />
                <p className={cn(small, "mt-1")}>
                  The same message 4 times in 45 seconds, in 3 channels, or 9 messages in 8 seconds: the messages are deleted, the member gets a 10 minute timeout and #mod-log gets a
                  case. Staff are never filtered. Needs &quot;Message Content Intent&quot; in the Discord Developer Portal.
                </p>
                {s.spamGuard && o.gateway && <p className={cn("mt-2 text-[12.5px]", o.gateway.ok ? "text-accent-300" : "text-amber-200/90")}>{o.gateway.text}</p>}
              </div>
              <div className="mt-5 border-t border-white/[0.06] pt-4">
                <StaffLogSwitch on={s.staffLog} disabled={!s.channels.staffLog} />
                <p className={cn(small, "mt-1")}>Every change in this admin panel (the audit log) is posted there too. Only staff can read #mod-log.</p>
              </div>
            </Panel>
          )}

          {st && (
            <Panel title="New pack and music posts" text="Every new pack is posted in #new-scenepacks: title, season and quality, a ping for @New Scenepacks, the title's poster and a link. New music goes in #new-audios with a ping for @New Audios.">
              <DiscordSwitch name="announce" label="Post new packs automatically" on={s.announce} disabled={!s.channels.newSources} />
              <div className="mt-2">
                <DiscordSwitch name="announceAudio" label="Post new music automatically" on={s.announceAudio} disabled={!s.channels.newAudios} />
              </div>
              <p className={cn(small, "mt-1")}>
                What is already on the site when you turn it on is never posted. Several packs of the same title come as one post with one ping, 5 to 15 minutes after the last one. Music comes as one post too (up to 10 tracks). SFX, voice lines and pictures are not announced. Other news goes in #announcements (by hand or with /announce).
              </p>
              {m.posts.length > 0 && (
                <ul className="mt-3 divide-y divide-white/[0.06]">
                  {m.posts.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[12.5px]">
                      <span className="min-w-0 flex-1 truncate text-white/85">{p.title}</span>
                      <span className={cn(p.status === "failed" ? "text-rose-300" : p.status === "posting" ? "text-amber-200" : "text-accent-300")}>{postState[p.status]}</span>
                      <span className="text-white/40">{when(p.at)}</span>
                      {p.status !== "posted" && <DiscordAction label="Try again" busyLabel="Posting…" action={retryPackPost.bind(null, p.id)} />}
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
              text="The bot's messages: about, rules, pack search, music search, premium info, support (tickets), apply, the anti-spam warning, and the pinned guide posts in both request forums. Pressing it again updates the same messages and removes the old welcome panel."
            >
              <DiscordAction label={panelCount ? "Update all panels" : "Post all panels"} busyLabel="Posting…" action={postPanels} disabled={!set} primary={set && !panelCount} />
              <div className="mt-5 border-t border-white/[0.06] pt-4">
                <p className="text-[13.5px] font-medium">Server rules</p>
                <p className={cn(small, "mt-0.5 mb-2.5")}>One rule per line, numbers are added for you. Leave it empty for our default rules. Saving updates #rules right away.</p>
                <RulesEditor value={s.rules} placeholder={defaultRules} max={RULES_MAX} />
              </div>
            </Panel>
          )}

          {st && (
            <Panel
              title="Request forums"
              text="Every request (website or Discord) gets its own post with tags: status, pack type and category. Priority requests (L4 Premium, server boosters) go to #priority-requests, the rest to #requests. Done and rejected posts are closed."
            >
              <DiscordSwitch name="forum" label="Post requests in the forums" on={s.forum} disabled={!set} />
              <p className={cn(small, "mt-1")}>Members can&apos;t make posts themselves, only through the request buttons, so every post looks the same. They can reply inside posts.</p>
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
                <p className={cn(small, "mt-1")}>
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
              text="The #support panel has a topic list. Picking one opens a short form, then a private channel in Tickets that only the member and staff (Owner, Server Manager, Administrator, Moderator) can see. Closing saves the whole chat here."
            >
              <DiscordSwitch name="tickets" label="Let members open tickets" on={s.tickets} disabled={!set} />
              <p className={cn(small, "mt-1")}>One open ticket per member, 5 a day. New and closed tickets are posted in #mod-log.</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Stat n={m.tickets?.open ?? 0} label="Open now" tone="warn" />
                <Stat n={m.tickets?.week ?? 0} label="Opened (7 days)" />
              </div>
              <AdminLink href="/admin/tickets" className="mt-3 inline-flex text-[13px] font-medium text-accent-300 hover:text-accent-200">
                See all tickets
              </AdminLink>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
