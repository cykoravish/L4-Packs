// L4Packs Discord server ka dhaancha. Admin → Discord ka "Set up the server" isse bana deta hai: jo pehle se hai (id ya
// same naam) use rakhta hai, baaki banata hai.
// Layout 2 (22 Dec, client: "proper channel categories, consistent channel names, dedicated channels for each purpose"):
// har channel "<emoji>│<naam>", har kaam ka apna channel, #requests ab forum (tags ke saath).
// Ek baar layout 2 lag gaya, uske baad owner ke Discord mein badle naam bot nahi chhedta (ids yaad rakhte hain).
// Browser + server dono: koi import nahi jo next maange.

export const LAYOUT = 2;

export type RoleKey = "staff" | "creator" | "premium" | "member" | "drops" | "updates";
export type ChannelKey =
  | "info"
  | "welcome"
  | "rules"
  | "announcements"
  | "newSources"
  | "libraryCat"
  | "packSearch"
  | "kitSearch"
  | "requests"
  | "community"
  | "general"
  | "showcase"
  | "help"
  | "supportCat"
  | "support"
  | "apply"
  | "creatorsCat"
  | "creators"
  | "uploadGuide"
  | "staffCat"
  | "staffChat"
  | "staffLog"
  | "tickets";

/**
 * Kaun dekh / likh sakta hai.
 * readonly = sab dekhein, sirf staff + bot likhein. commands = sab dekhein + slash commands, chat band.
 * forum = sab padhein + posts mein reply, naya post sirf bot (form se). creators / staff = baaki se chhupa.
 */
export type Access = "public" | "readonly" | "commands" | "forum" | "creators" | "staff";
export type ChannelKind = "category" | "text" | "forum";

export type BlueprintRole = { key: RoleKey; name: string; color: number; hoist: boolean; text: string };
export type BlueprintChannel = { key: ChannelKey; name: string; kind: ChannelKind; parent: ChannelKey | null; access: Access; topic: string; text: string };

export const blueprintRoles: BlueprintRole[] = [
  { key: "staff", name: "Staff", color: 0xc3ef2e, hoist: true, text: "Team members. Sees the staff channels and tickets." },
  { key: "creator", name: "Creator", color: 0x7dd3fc, hoist: true, text: "Approved uploaders. Given by the website." },
  { key: "premium", name: "Premium", color: 0xf5c542, hoist: true, text: "L4 Premium members. Given by the website (Patreon)." },
  { key: "member", name: "Member", color: 0, hoist: false, text: "Linked their L4Packs account. Given by the website." },
  { key: "drops", name: "Drops ping", color: 0, hoist: false, text: "Pinged when a new title goes live. Members pick it themselves." },
  { key: "updates", name: "Updates ping", color: 0, hoist: false, text: "Pinged for site news. Members pick it themselves." },
];

const cat = (key: ChannelKey, name: string, access: Access, text: string): BlueprintChannel => ({ key, name, kind: "category", parent: null, access, topic: "", text });
const ch = (key: ChannelKey, name: string, parent: ChannelKey, access: Access, topic: string, text: string, kind: ChannelKind = "text"): BlueprintChannel => ({
  key,
  name,
  kind,
  parent,
  access,
  topic,
  text,
});

export const blueprintChannels: BlueprintChannel[] = [
  cat("info", "Start here", "readonly", "Read-only for members."),
  ch("welcome", "👋│welcome", "info", "readonly", "What L4Packs is. Pick your pings and get your roles here.", "About L4Packs + the ping picker."),
  ch("rules", "📜│rules", "info", "readonly", "Server rules. Read them once.", "The rules (editable below)."),
  ch("announcements", "📣│announcements", "info", "readonly", "News from L4Packs.", "Posted by hand."),
  ch("newSources", "🎬│new-sources", "info", "readonly", "Every new title on l4packs.com, posted automatically.", "The bot posts every new title."),

  cat("libraryCat", "Library", "public", "Find packs and ask for new ones."),
  ch("packSearch", "🔍│pack-search", "libraryCat", "commands", "Use /search to find scenepacks and clip packs by character or title.", "Slash commands only, no chat."),
  ch("kitSearch", "🎧│kit-search", "libraryCat", "commands", "Use /music, /sfx, /voiceline, /pictures and /tutorials.", "Slash commands only, no chat."),
  ch("requests", "📝│requests", "libraryCat", "forum", "Ask for a pack with the Request button. Same queue as l4packs.com/request.", "Forum: one post per request, with tags.", "forum"),

  cat("community", "Community", "public", "Open to everyone."),
  ch("general", "💬│general", "community", "public", "Talk about edits, packs and everything else.", "Main chat."),
  ch("showcase", "🎞│edit-showcase", "community", "public", "Share edits you made with L4 packs.", "Members share their edits."),
  ch("help", "❓│help", "community", "public", "Quick questions about the site and downloads. Private problems: open a ticket in #support.", "Quick questions."),

  cat("supportCat", "Support", "readonly", "Tickets and creator applications."),
  ch("support", "🎫│support", "supportCat", "readonly", "Open a private ticket with the team.", "Ticket panel (pick a topic)."),
  ch("apply", "✍│apply", "supportCat", "readonly", "Become an L4 creator.", "Creator application panel."),

  cat("creatorsCat", "Creators", "creators", "Creators + staff only."),
  ch("creators", "🛠│creators-chat", "creatorsCat", "creators", "For L4 creators.", "Creator chat."),
  ch("uploadGuide", "📘│upload-guide", "creatorsCat", "creators", "How to upload on l4packs.com.", "Upload steps + standards."),

  cat("staffCat", "Staff", "staff", "Staff only."),
  ch("staffChat", "🔒│staff-chat", "staffCat", "staff", "Team chat.", "Team chat."),
  ch("staffLog", "🧾│staff-log", "staffCat", "staff", "Admin panel changes, tickets and AutoMod alerts, posted by the bot.", "Admin activity, tickets, AutoMod."),

  cat("tickets", "Tickets", "staff", "Private ticket channels (opened from #support)."),
];

export const roleKeys = blueprintRoles.map((r) => r.key);
export const channelKeys = blueprintChannels.map((c) => c.key);

/** "👋│welcome" → "welcome" (purane / owner ke naam se milane ke liye) */
export const bareName = (name: string) =>
  name
    .toLowerCase()
    .replace(/^.*[│|・┃]/u, "")
    .replace(/^[^a-z0-9]+/, "")
    .trim();

/* ---------------- #requests forum ke tags ---------------- */

/** Status tags sirf bot / staff laga sakte hain (moderated) */
export type ForumTag = { key: string; name: string; emoji: string; moderated: boolean };

export const statusTags: Record<"open" | "in-progress" | "done" | "rejected", ForumTag> = {
  open: { key: "s:open", name: "Queued", emoji: "🕒", moderated: true },
  "in-progress": { key: "s:in-progress", name: "Cutting", emoji: "✂️", moderated: true },
  done: { key: "s:done", name: "Up on L4", emoji: "✅", moderated: true },
  rejected: { key: "s:rejected", name: "Can't do", emoji: "⛔", moderated: true },
};
export const kindTags: Record<"scenepack" | "clippack", ForumTag> = {
  scenepack: { key: "k:scenepack", name: "Scenepack", emoji: "🎞️", moderated: true },
  clippack: { key: "k:clippack", name: "Clip pack", emoji: "🎬", moderated: true },
};
export const priorityTag: ForumTag = { key: "priority", name: "Priority", emoji: "⭐", moderated: true };

/** Category tags (Anime, Movies…): categories ki list se banti hain. Discord: ek forum mein max 20 tags */
export const categoryTag = (id: string, label: string): ForumTag => ({ key: `c:${id}`, name: label.slice(0, 20), emoji: "", moderated: true });
