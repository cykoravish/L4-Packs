import type { Metadata } from "next";
import { Check, CircleAlert, ExternalLink } from "lucide-react";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { DiscordAction, ServerPicker, StaffLogSwitch } from "@/components/admin/discord-controls";
import { getDiscordOverview } from "@/db/queries/discord";
import { requireAdmin } from "@/lib/guard";
import { cn } from "@/lib/utils";
import { postPings, setUpAutoMod, setUpServer, updateCommands } from "./actions";

export const metadata: Metadata = { title: "Discord" };

const note = "rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-[13px] leading-relaxed text-amber-100";

const comingNext: [string, string][] = [
  ["Roles and auto-join", "Creator, Staff, Member and Premium roles follow the website. Joining the server when logging in (with permission)."],
  ["New title posts", "Every new title on the site is posted in #new-sources with its poster and a button."],
  ["Search", "/search, /music, /sfx, /voiceline, /pictures, /tutorials, plus /trending, /new and /profile."],
  ["Requests and applications", "/request and /apply, in the same lists as the website. DMs when the status changes."],
  ["Support tickets", "A ticket panel with topics, private ticket channels, transcripts in the admin panel."],
];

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
  const o = await getDiscordOverview();
  const s = o.settings;
  const st = o.status;
  const set = Boolean(st && st.channels.every((c) => c.exists) && st.roles.every((r) => r.exists));
  const roleProblem = st?.roles.filter((r) => r.exists && !r.belowBot && ["staff", "creator", "premium", "member", "drops", "updates"].includes(r.key)) ?? [];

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
        </div>

        <div className="grid min-w-0 gap-4">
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
                    A message in #welcome with buttons: members choose pings for new titles and site news. Pressing it again updates the same message.
                  </p>
                  <DiscordAction label={s.pingMessage ? "Update the ping picker" : "Post the ping picker"} busyLabel="Posting…" action={postPings} disabled={!set} />
                </div>
                <div>
                  <p className="text-[13.5px] font-medium">Slash commands</p>
                  <p className="mt-0.5 mb-2.5 text-[12.5px] leading-relaxed text-white/55">Now: /help and /pings. New commands are added here as they are built.</p>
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
