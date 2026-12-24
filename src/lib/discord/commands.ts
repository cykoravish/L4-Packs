// Bot ke slash commands (Discord ko register: Admin → Discord → "Update commands").
// Layout 3 (client, 22 Dec): koi public command nahi. Members ke liye sab buttons, forms, onboarding aur (gateway ke baad)
// "l4 <naam>" se. Sirf staff ke commands: moderation, security, management.
//
// default_member_permissions = Timeout Members: bina is permission wale members ko commands dikhte hi nahi (Moderator role
// aur upar ke paas hai). Asli rok mod.ts mein: website account + "Discord moderation" / "Discord management" permission.
// contexts [0] = sirf server mein, integration_types [0] = server install.

import { P } from "./api";

const staffOnly = { contexts: [0], integration_types: [0], default_member_permissions: String(P.MODERATE_MEMBERS) };

const user = (description = "The member", required = true) => ({ type: 6, name: "user", description, required });
const reason = (required = true) => ({ type: 3, name: "reason", description: "Why (saved in the mod log)", required, max_length: 300 });
const channel = { type: 7, name: "channel", description: "Which channel (default: this one)", required: false, channel_types: [0, 5, 15] };
const choices = (list: [string, number][]) => list.map(([name, value]) => ({ name, value }));

/** Timeout ke options, minutes mein (Discord ki had 28 din) */
export const timeoutChoices: [string, number][] = [
  ["5 minutes", 5],
  ["10 minutes", 10],
  ["1 hour", 60],
  ["6 hours", 360],
  ["1 day", 1440],
  ["1 week", 10080],
];

export type CommandGroup = "moderation" | "security" | "management";

/** Admin page + /health ke liye: kaunsa command kis group mein */
export const commandGroups: Record<string, CommandGroup> = {};

const cmd = (group: CommandGroup, name: string, description: string, options: unknown[] = []) => {
  commandGroups[name] = group;
  return { name, description, type: 1, options, ...staffOnly };
};

/** User context menu command (type 2): naam ke saath space, description nahi */
export const REMOVE_TIMEOUT = "Remove timeout";
const userCmd = (group: CommandGroup, name: string) => {
  commandGroups[name] = group;
  return { name, type: 2, ...staffOnly };
};

export const commandList = [
  // Moderation
  cmd("moderation", "ban", "Ban a member (asks to confirm)", [
    user(),
    reason(),
    {
      type: 4,
      name: "delete_messages",
      description: "Also delete their recent messages",
      required: false,
      choices: choices([
        ["Don't delete", 0],
        ["Last hour", 3600],
        ["Last day", 86400],
        ["Last week", 604800],
      ]),
    },
  ]),
  cmd("moderation", "unban", "Unban someone by their Discord user id", [{ type: 3, name: "user_id", description: "Their Discord user id", required: true, min_length: 15, max_length: 22 }, reason()]),
  cmd("moderation", "kick", "Kick a member from the server (asks to confirm)", [user(), reason()]),
  cmd("moderation", "timeout", "Stop a member from talking for a while", [user(), { type: 4, name: "duration", description: "How long", required: true, choices: choices(timeoutChoices) }, reason()]),
  cmd("moderation", "untimeout", "Remove a member's timeout", [user(), reason(false)]),
  cmd("moderation", "warn", "Warn a member (they get a DM, saved in the mod log)", [user(), reason()]),
  cmd("moderation", "warnings", "See a member's warnings", [user()]),
  cmd("moderation", "clearwarn", "Clear warnings (one case, or all of them)", [user(), { type: 4, name: "case", description: "Case number (leave empty for all)", required: false, min_value: 1 }]),
  cmd("moderation", "purge", "Delete recent messages in this channel", [
    { type: 4, name: "count", description: "How many (1-100, up to 2 weeks old)", required: true, min_value: 1, max_value: 100 },
    user("Only messages from this member", false),
  ]),
  cmd("moderation", "lock", "Stop members from sending messages in a channel", [channel, reason(false)]),
  cmd("moderation", "unlock", "Let members send messages in a channel again", [channel]),
  cmd("moderation", "slowmode", "Set slowmode in a channel", [
    {
      type: 4,
      name: "seconds",
      description: "Time between messages",
      required: true,
      choices: choices([
        ["Off", 0],
        ["5 seconds", 5],
        ["10 seconds", 10],
        ["30 seconds", 30],
        ["1 minute", 60],
        ["5 minutes", 300],
        ["15 minutes", 900],
        ["1 hour", 3600],
      ]),
    },
    channel,
  ]),
  // Security
  cmd("security", "lockdown", "Stop all members from sending messages anywhere (asks to confirm)", [reason()]),
  cmd("security", "unlockdown", "End the lockdown"),
  cmd("security", "antiraid", "Pause invites and DMs between members during a raid", [
    {
      type: 3,
      name: "mode",
      description: "Turn it on or off",
      required: true,
      choices: [
        { name: "On", value: "on" },
        { name: "Off", value: "off" },
      ],
    },
    {
      type: 4,
      name: "hours",
      description: "How long (default 6 hours, at most 24)",
      required: false,
      choices: choices([
        ["1 hour", 1],
        ["6 hours", 6],
        ["12 hours", 12],
        ["24 hours", 24],
      ]),
    },
  ]),
  cmd("security", "userinfo", "A member's account, roles, website account and warnings", [user()]),
  cmd("security", "modlogs", "Everything the team did to a member", [user()]),
  // Management
  cmd("management", "syncroles", "Fix a member's roles from the website (leave empty for everyone)", [user("Only this member", false)]),
  cmd("management", "announce", "Post in #announcements (opens a form, then a preview)", [{ type: 5, name: "ping", description: "Ping the Announcements role", required: false }]),
  cmd("management", "health", "Is the bot working? Queues, Discord, website"),
  // Right-click → Apps (client, 23 Dec: "authorized staff can reverse accidental timeouts"): #mod-log ke AutoMod alert
  // mein member ke naam pe right-click, ek click mein timeout hata
  userCmd("moderation", REMOVE_TIMEOUT),
];
