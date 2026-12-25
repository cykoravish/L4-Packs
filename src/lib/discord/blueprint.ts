// L4Packs public Discord server ka dhaancha. Admin → Discord ka "Set up the server" isse bana deta hai: jo pehle se hai
// (saved id ya same naam) use rakhta hai, baaki banata hai.
// Layout 3 (client, 22 Dec: docs/client-discord-revision-plan.txt): saade naam (koi emoji nahi), 7 categories + 20 channels,
// sabse upar anti-spam trap, chhupi Staff category (mod-log) + Tickets. Creators / staff chat ab team server pe (step 2).
// Layout 4 (client, 23 Dec): new-sources → new-scenepacks, audio-grabber → audio-search, naya #new-audios, #suggestions =
// forum (votes), #our-ad, Voice category (General + Editing). Software roles ke saath unke logo (onboarding emoji).
// Layout badle toh setup naam / jagah / permissions ek baar naye wale pe laata hai, uske baad owner ke badle naam nahi chhedta.
// Browser + server dono: koi import nahi jo next maange.

export const LAYOUT = 4;

/** Layout ke baad jinki permissions badli: "Check again" inhe bhi theek karta hai (poora upgrade chalaye bina) */
export const accessChanged: ChannelKey[] = ["audioGrabber"];

/**
 * Hamare roles.
 * - manual: Owner, Server Manager, Administrator. Bot sirf banata hai, kabhi deta nahi (client: "protected roles above the bot").
 * - synced: website se (Moderator, Creator Manager, creators, L4 Premium, Member).
 * - pick: member khud chunta hai (Discord onboarding): pings + editing software. Inse koi access nahi milta.
 * Server Booster Discord ka apna role hai (boost karne pe), hum nahi banate.
 */
export type RoleKey =
  | "owner"
  | "serverManager"
  | "administrator"
  | "moderator"
  | "creatorManager"
  | "paidCreator"
  | "volunteerCreator"
  | "audioCreator"
  | "premium"
  | "member"
  | "pingSources"
  | "pingAnnouncements"
  | "pingEvents"
  | "pingAudios"
  | "afterEffects"
  | "premierePro"
  | "capcut"
  | "alightMotion"
  | "davinci"
  | "otherSoftware";

export type RoleKind = "manual" | "synced" | "pick";

export type ChannelKey =
  | "antiSpamCat"
  | "trap"
  | "info"
  | "welcome"
  | "about"
  | "rules"
  | "announcements"
  | "libraryCat"
  | "packSearch"
  | "audioGrabber"
  | "newSources"
  | "newAudios"
  | "requests"
  | "community"
  | "general"
  | "showcase"
  | "help"
  | "premiumCat"
  | "premiumInfo"
  | "priorityRequests"
  | "supportCat"
  | "support"
  | "apply"
  | "suggestions"
  | "partnersCat"
  | "sponsors"
  | "partners"
  | "ourAd"
  | "activitiesCat"
  | "events"
  | "winners"
  | "voiceCat"
  | "voiceCreate"
  | "voiceGeneral"
  | "voiceEditing"
  | "staffCat"
  | "staffLog"
  | "tickets"
  // Layout 2 ke channel jo ab public server pe nahi (ids yaad rakhte hain taaki admin "Remove old channels" se hata sake)
  | "kitSearch"
  | "creatorsCat"
  | "creators"
  | "uploadGuide"
  | "staffChat";

/**
 * Kaun dekh / likh sakta hai.
 * readonly = sab dekhein, sirf staff + bot likhein. search = sab likhein (bot ka search, slowmode).
 * forum = sab padhein + posts mein reply, naya post sirf bot (form se). public = koi rok nahi.
 * trap = sab likh sakte hain (spam bot pakadne ke liye, AutoMod turant rokta hai). staff = baaki se chhupa.
 */
export type Access = "public" | "readonly" | "search" | "forum" | "trap" | "staff";
export type ChannelKind = "category" | "text" | "forum" | "voice";

export type BlueprintRole = { key: RoleKey; name: string; color: number; hoist: boolean; kind: RoleKind; text: string };
export type BlueprintChannel = {
  key: ChannelKey;
  name: string;
  kind: ChannelKind;
  parent: ChannelKey | null;
  access: Access;
  topic: string;
  text: string;
  /** Seconds between messages per member (0 = off) */
  slowmode?: number;
};

/** Upar se neeche = Discord ka kram (client ki list). Pick roles sabse neeche */
export const blueprintRoles: BlueprintRole[] = [
  { key: "owner", name: "Owner", color: 0xc3ef2e, hoist: true, kind: "manual", text: "Given by hand in Discord. Keep it above the L4Packs role." },
  { key: "serverManager", name: "Server Manager", color: 0xa3e635, hoist: true, kind: "manual", text: "Given by hand in Discord. Keep it above the L4Packs role." },
  { key: "administrator", name: "Administrator", color: 0x84cc16, hoist: true, kind: "manual", text: "Given by hand in Discord. Keep it above the L4Packs role." },
  { key: "moderator", name: "Moderator", color: 0x38bdf8, hoist: true, kind: "synced", text: "Staff on the website with the \"Discord moderation\" permission. Can use the moderation commands." },
  { key: "creatorManager", name: "Creator Manager", color: 0x818cf8, hoist: true, kind: "synced", text: "Staff on the website with the title Creator Manager." },
  { key: "paidCreator", name: "Paid Creator", color: 0xf472b6, hoist: true, kind: "synced", text: "Can upload packs, creator plan Paid (set on the user page)." },
  { key: "volunteerCreator", name: "Volunteer Creator", color: 0x7dd3fc, hoist: true, kind: "synced", text: "Can upload packs, creator plan Volunteer." },
  { key: "audioCreator", name: "Audio Creator", color: 0x5eead4, hoist: true, kind: "synced", text: "Can upload music, SFX or voice lines." },
  { key: "premium", name: "L4 Premium", color: 0xf5c542, hoist: true, kind: "synced", text: "L4 Premium members. Given by the website (Patreon, Phase 8)." },
  { key: "member", name: "Member", color: 0, hoist: false, kind: "synced", text: "Linked their L4Packs account by logging in on the website." },
  { key: "pingSources", name: "New Scenepacks", color: 0, hoist: false, kind: "pick", text: "Pinged when a new title goes live. Picked in onboarding." },
  { key: "pingAudios", name: "New Audios", color: 0, hoist: false, kind: "pick", text: "Pinged when new music goes live. Picked in onboarding." },
  { key: "pingAnnouncements", name: "Announcements", color: 0, hoist: false, kind: "pick", text: "Pinged for important news. Picked in onboarding." },
  { key: "pingEvents", name: "Events", color: 0, hoist: false, kind: "pick", text: "Pinged for competitions and giveaways. Picked in onboarding." },
  { key: "afterEffects", name: "After Effects", color: 0, hoist: false, kind: "pick", text: "Editing software, picked in onboarding." },
  { key: "premierePro", name: "Premiere Pro", color: 0, hoist: false, kind: "pick", text: "Editing software, picked in onboarding." },
  { key: "capcut", name: "CapCut", color: 0, hoist: false, kind: "pick", text: "Editing software, picked in onboarding." },
  { key: "alightMotion", name: "Alight Motion", color: 0, hoist: false, kind: "pick", text: "Editing software, picked in onboarding." },
  { key: "davinci", name: "DaVinci Resolve", color: 0, hoist: false, kind: "pick", text: "Editing software, picked in onboarding." },
  { key: "otherSoftware", name: "Other Software", color: 0, hoist: false, kind: "pick", text: "Editing software, picked in onboarding." },
];

/** Staff jo staff channels, tickets aur mod-log dekhte hain */
export const staffRoleKeys = ["owner", "serverManager", "administrator", "moderator"] as const satisfies RoleKey[];
export const softwareRoleKeys = ["afterEffects", "premierePro", "capcut", "alightMotion", "davinci", "otherSoftware"] as const satisfies RoleKey[];
export const pingRoleKeys = ["pingSources", "pingAudios", "pingAnnouncements", "pingEvents"] as const satisfies RoleKey[];

/**
 * Software roles ke logo (onboarding ke options mein). Files public/discord/emoji/<file>.png, setup server pe custom
 * emoji banata hai (naam = emoji). "Other Software" ka koi logo nahi.
 */
export const softwareEmoji: Partial<Record<RoleKey, string>> = {
  afterEffects: "after_effects",
  premierePro: "premiere_pro",
  capcut: "capcut",
  alightMotion: "alight_motion",
  davinci: "davinci_resolve",
};

const cat = (key: ChannelKey, name: string, access: Access, text: string): BlueprintChannel => ({ key, name, kind: "category", parent: null, access, topic: "", text });
const ch = (key: ChannelKey, name: string, parent: ChannelKey, access: Access, topic: string, text: string, o: { kind?: ChannelKind; slowmode?: number } = {}): BlueprintChannel => ({
  key,
  name,
  kind: o.kind ?? "text",
  parent,
  access,
  topic,
  text,
  ...(o.slowmode && { slowmode: o.slowmode }),
});

export const TRAP_WARNING = "Do not type here. This channel catches spam bots: any message is blocked and the sender is timed out.";

export const blueprintChannels: BlueprintChannel[] = [
  cat("antiSpamCat", "Anti-spam", "trap", "Spam bot trap, at the very top."),
  ch("trap", "dont-type", "antiSpamCat", "trap", TRAP_WARNING, "Any message here is blocked, the sender gets a 12 hour timeout and staff get an alert (no automatic ban)."),

  cat("info", "Information", "readonly", "Read-only for members."),
  ch("welcome", "welcome", "info", "readonly", "Welcome to L4Packs.", "Discord's own welcome message when someone joins."),
  ch("about", "about", "info", "readonly", "What L4Packs is and how this server works.", "About L4Packs, website link, server guide."),
  ch("rules", "rules", "info", "readonly", "Server rules. Read them once.", "The rules (editable below)."),
  ch("announcements", "announcements", "info", "readonly", "Important website and community updates.", "Posted by staff, or with /announce."),

  cat("libraryCat", "Library", "public", "Find packs and ask for new ones."),
  ch("packSearch", "pack-search", "libraryCat", "search", "Search scenepacks and clip packs by character or title.", "Pack search.", { slowmode: 5 }),
  // Sirf button se search (client, 24 Dec: "normal messages should be disabled")
  ch("audioGrabber", "audio-search", "libraryCat", "readonly", "Search the L4Packs music library with the button.", "Music search (button only, members can't type)."),
  ch("newSources", "new-scenepacks", "libraryCat", "readonly", "Every new title on l4packs.com, posted automatically.", "The bot posts every new title."),
  ch("newAudios", "new-audios", "libraryCat", "readonly", "New music on l4packs.com, posted automatically.", "The bot posts new music uploads."),
  ch("requests", "requests", "libraryCat", "forum", "Ask for a pack with the Request button. Same queue as l4packs.com/request.", "Forum: one post per request, with tags.", { kind: "forum" }),

  cat("community", "Community", "public", "Open to everyone."),
  ch("general", "general", "community", "public", "Talk about edits, packs and everything else.", "Main chat."),
  ch("showcase", "edit-showcase", "community", "public", "Share edits you made with L4 packs.", "Members share their edits."),
  ch("help", "help", "community", "public", "Editing questions and help with the site. Private problems: open a ticket in #support.", "Community questions."),

  cat("premiumCat", "Premium", "readonly", "L4 Premium (opens when Premium launches)."),
  ch("premiumInfo", "premium-info", "premiumCat", "readonly", "What L4 Premium is and how to get it.", "Premium info + website link."),
  ch("priorityRequests", "priority-requests", "premiumCat", "forum", "Priority requests for L4 Premium members and server boosters.", "Forum: priority requests (same queue as the website).", { kind: "forum" }),

  cat("supportCat", "Support", "readonly", "Tickets, applications and feedback."),
  ch("support", "support", "supportCat", "readonly", "Open a private ticket with the team.", "Ticket panel (pick a topic)."),
  ch("apply", "apply", "supportCat", "readonly", "Apply as an L4 creator or moderator.", "Creator + moderator application panel."),
  ch("suggestions", "suggestions", "supportCat", "forum", "Ideas for the website and this server. Use the Suggest button, then vote.", "Forum: one post per suggestion, Up / Down votes.", { kind: "forum" }),

  cat("partnersCat", "Partners", "readonly", "Sponsors and partner communities."),
  ch("sponsors", "sponsors", "partnersCat", "readonly", "Our sponsors.", "Sponsor posts (by staff)."),
  ch("partners", "partners", "partnersCat", "readonly", "Communities we work with.", "Partner posts (by staff)."),
  ch("ourAd", "our-ad", "partnersCat", "readonly", "Our official promo message and invite, to share with partners.", "L4Packs promo text + server invite (bot)."),

  cat("activitiesCat", "Activities", "readonly", "Competitions and giveaways."),
  ch("events", "events", "activitiesCat", "readonly", "Editing competitions, giveaways and other events.", "Event posts (by staff)."),
  ch("winners", "winners", "activitiesCat", "readonly", "Event winners.", "Winner posts (by staff)."),

  cat("voiceCat", "Voice", "public", "Voice channels."),
  ch("voiceCreate", "Join to Create", "voiceCat", "public", "", "Joining it makes the member their own voice room, deleted when it's empty.", { kind: "voice" }),
  ch("voiceGeneral", "General", "voiceCat", "public", "", "Voice chat for everyone.", { kind: "voice" }),
  ch("voiceEditing", "Editing", "voiceCat", "public", "", "Voice chat while editing.", { kind: "voice" }),

  cat("staffCat", "Staff", "staff", "Owner, Server Manager, Administrator and Moderator only."),
  ch("staffLog", "mod-log", "staffCat", "staff", "Moderation, AutoMod alerts, tickets and admin panel changes, posted by the bot.", "Mod actions, AutoMod, tickets, admin log."),

  cat("tickets", "Tickets", "staff", "Private ticket channels (opened from #support)."),
];

/** Layout 2 ke channel jo public server se hat gaye (team server pe naye banenge) */
export const retiredChannels: ChannelKey[] = ["kitSearch", "creatorsCat", "creators", "uploadGuide", "staffChat"];

export const roleKeys = blueprintRoles.map((r) => r.key);
export const channelKeys: ChannelKey[] = [...blueprintChannels.map((c) => c.key), ...retiredChannels];

/** "👋│welcome" / "pack-search" → "pack-search" (purane / owner ke naam se milane ke liye) */
export const bareName = (name: string) =>
  name
    .toLowerCase()
    .replace(/^.*[│|・┃]/u, "")
    .replace(/^[^a-z0-9]+/, "")
    .trim();

/** Purane layouts ke naam jo baad mein badle (bareName se milane ke liye) */
export const renamedChannels: Partial<Record<ChannelKey, string>> = { staffLog: "staff-log", info: "start here", audioGrabber: "audio-grabber", newSources: "new-sources" };

/* ---------------- Request forums ke tags ---------------- */

/** Status tags sirf bot / staff laga sakte hain (moderated). Emoji nahi (client: "remove decorative emojis") */
export type ForumTag = { key: string; name: string; moderated: boolean };

export const statusTags: Record<"open" | "in-progress" | "done" | "rejected", ForumTag> = {
  open: { key: "s:open", name: "Queued", moderated: true },
  "in-progress": { key: "s:in-progress", name: "Cutting", moderated: true },
  done: { key: "s:done", name: "Up on L4", moderated: true },
  rejected: { key: "s:rejected", name: "Can't do", moderated: true },
};
export const kindTags: Record<"scenepack" | "clippack", ForumTag> = {
  scenepack: { key: "k:scenepack", name: "Scenepack", moderated: true },
  clippack: { key: "k:clippack", name: "Clip pack", moderated: true },
};

/** Category tags (Anime, Movies…): categories ki list se banti hain. Discord: ek forum mein max 20 tags */
export const categoryTag = (id: string, label: string): ForumTag => ({ key: `c:${id}`, name: label.slice(0, 20), moderated: true });
