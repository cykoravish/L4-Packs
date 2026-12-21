// L4Packs Discord server ka suggested dhaancha (roadmap D1: "channels + roles as suggested, names finalised together").
// Admin → Discord ka "Set up the server" isse bana deta hai: jo pehle se hai (id ya same naam) use rakhta hai, baaki banata hai.
// Naam baad mein Discord mein badle ja sakte hain: hum ids yaad rakhte hain, naam nahi.
// Browser + server dono: koi import nahi jo next maange.

export type RoleKey = "staff" | "creator" | "premium" | "member" | "drops" | "updates";
export type ChannelKey =
  | "info"
  | "welcome"
  | "rules"
  | "announcements"
  | "newSources"
  | "community"
  | "general"
  | "showcase"
  | "requests"
  | "help"
  | "creatorsCat"
  | "creators"
  | "staffCat"
  | "staffChat"
  | "staffLog"
  | "tickets";

/** Kaun dekh / likh sakta hai. readonly = sab dekhein, sirf staff + bot likhein */
export type Access = "public" | "readonly" | "creators" | "staff";

export type BlueprintRole = { key: RoleKey; name: string; color: number; hoist: boolean; text: string };
export type BlueprintChannel = { key: ChannelKey; name: string; category: boolean; parent: ChannelKey | null; access: Access; topic: string; text: string };

export const blueprintRoles: BlueprintRole[] = [
  { key: "staff", name: "Staff", color: 0xc3ef2e, hoist: true, text: "Team members. Sees the staff channels and tickets." },
  { key: "creator", name: "Creator", color: 0x7dd3fc, hoist: true, text: "Approved uploaders. Given by the website (D2)." },
  { key: "premium", name: "Premium", color: 0xf5c542, hoist: true, text: "L4 Premium members. Given by the website (D6)." },
  { key: "member", name: "Member", color: 0, hoist: false, text: "Linked their L4Packs account. Given by the website (D2)." },
  { key: "drops", name: "Drops ping", color: 0, hoist: false, text: "Pinged when a new title goes live. Members pick it themselves." },
  { key: "updates", name: "Updates ping", color: 0, hoist: false, text: "Pinged for site news. Members pick it themselves." },
];

export const blueprintChannels: BlueprintChannel[] = [
  { key: "info", name: "Info", category: true, parent: null, access: "readonly", topic: "", text: "Read-only for members." },
  { key: "welcome", name: "welcome", category: false, parent: "info", access: "readonly", topic: "Start here. Pick your pings below.", text: "Welcome text + the ping picker." },
  { key: "rules", name: "rules", category: false, parent: "info", access: "readonly", topic: "Server rules.", text: "Rules (the owner writes them)." },
  { key: "announcements", name: "announcements", category: false, parent: "info", access: "readonly", topic: "News from L4Packs.", text: "Posted by hand." },
  { key: "newSources", name: "new-sources", category: false, parent: "info", access: "readonly", topic: "New titles on l4packs.com, posted automatically.", text: "The bot posts every new title (D2)." },
  { key: "community", name: "Community", category: true, parent: null, access: "public", topic: "", text: "Open to everyone." },
  { key: "general", name: "general", category: false, parent: "community", access: "public", topic: "Talk about edits, packs and everything else.", text: "Main chat." },
  { key: "showcase", name: "edit-showcase", category: false, parent: "community", access: "public", topic: "Share edits you made with L4 packs.", text: "Members share their edits." },
  { key: "requests", name: "requests", category: false, parent: "community", access: "public", topic: "Use /request to ask for a pack. Same list as the website.", text: "Pack requests with /request (D4)." },
  { key: "help", name: "help", category: false, parent: "community", access: "public", topic: "Questions about the site and downloads. Private problems: open a ticket.", text: "Quick questions." },
  { key: "creatorsCat", name: "Creators", category: true, parent: null, access: "creators", topic: "", text: "Creators + staff only." },
  { key: "creators", name: "creators-chat", category: false, parent: "creatorsCat", access: "creators", topic: "For L4 creators.", text: "Creator chat." },
  { key: "staffCat", name: "Staff", category: true, parent: null, access: "staff", topic: "", text: "Staff only." },
  { key: "staffChat", name: "staff-chat", category: false, parent: "staffCat", access: "staff", topic: "Team chat.", text: "Team chat." },
  { key: "staffLog", name: "staff-log", category: false, parent: "staffCat", access: "staff", topic: "Admin panel changes and AutoMod alerts, posted by the bot.", text: "Admin activity + AutoMod alerts." },
  { key: "tickets", name: "Tickets", category: true, parent: null, access: "staff", topic: "", text: "Private support tickets go here (D5)." },
];

export const roleKeys = blueprintRoles.map((r) => r.key);
export const channelKeys = blueprintChannels.map((c) => c.key);
