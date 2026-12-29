// Bot ke panel messages, har channel ka apna. Layout 3 (client, 22 Dec): saade, koi emoji nahi, #welcome mein koi panel
// nahi (Discord ka apna welcome message), "Get my roles" nahi (roles apne aap), pings onboarding se.
// Admin → Discord → "Post all panels" sabko bhejta hai, dobara dabane pe wahi messages edit hote hain.
// Text hamare apne shabdon mein. Rules owner admin panel se badal sakta hai. Next import nahi.

import { brand } from "./brand";
import { buttons, linkButton, SITE } from "./links";
import { RULES_MAX, type DiscordSettings, type PanelKey } from "./settings";
import { TRAP_TIMEOUT_HOURS } from "./setup";
import { TRAP_WARNING } from "./blueprint";
import { ticketTopics } from "./tickets";

export type Panel = { content?: string; embeds: unknown[]; components: unknown[]; allowed_mentions: { parse: [] } };

const panel = (embeds: unknown[], components: unknown[] = []): Panel => ({ embeds, components, allowed_mentions: { parse: [] } });
const ch = (s: DiscordSettings, key: keyof DiscordSettings["channels"], fallback: string) => (s.channels[key] ? `<#${s.channels[key]}>` : `#${fallback}`);

/* ---------------- #about ---------------- */

function about(s: DiscordSettings): Panel {
  return panel(
    [
      brand(
        {
          title: "About L4Packs",
          description: [
            "**L4Packs** is a free library of scenepacks and clip packs for video editors: anime, movies, series, games and more, plus music, SFX, voice lines, pictures and overlays for your edits.",
            "",
            "Every download happens on **l4packs.com**. Log in there once with Discord and your roles here update by themselves.",
          ].join("\n"),
          fields: [
            { name: "Find a pack", value: ch(s, "packSearch", "pack-search"), inline: true },
            { name: "Find music", value: ch(s, "audioGrabber", "audio-search"), inline: true },
            { name: "Ask for a pack", value: ch(s, "requests", "requests"), inline: true },
            { name: "New scenepacks", value: ch(s, "newSources", "new-scenepacks"), inline: true },
            { name: "New music", value: ch(s, "newAudios", "new-audios"), inline: true },
            { name: "Ideas", value: ch(s, "suggestions", "suggestions"), inline: true },
            { name: "Need help?", value: ch(s, "support", "support"), inline: true },
            { name: "Join the team", value: ch(s, "apply", "apply"), inline: true },
          ],
        },
        { footer: false },
      ),
      brand(
        {
          title: "Your roles and pings",
          description: [
            "Pick your editing software and the pings you want in **Channels & Roles** at the top of the channel list. You can change them any time.",
            "",
            "**Member**, **Creator** and **L4 Premium** come from your L4Packs account automatically.",
          ].join("\n"),
        },
        { author: false },
      ),
    ],
    buttons(linkButton("Open L4Packs", SITE), linkButton("Log in", `${SITE}/account`)),
  );
}

/* ---------------- #rules ---------------- */

export const defaultRules = [
  "Be kind. No hate, harassment or bullying of anyone.",
  "Keep it safe for work. No NSFW, gore or shock content.",
  "No spam: no flooding, mass pings or chain messages.",
  "No advertising or invites to other servers, in chat or in DMs.",
  "Give credit. Name the creator when you post an edit made with someone's pack.",
  "Don't re-upload L4 packs elsewhere as your own.",
  "No piracy: don't ask for or share full movies, episodes or cracked software.",
  "Use the right channel: requests in the forum, private problems in a ticket.",
  "Follow Discord's Terms of Service and Community Guidelines.",
  "Staff decisions are final. Breaking the rules can mean a warning, a timeout or a ban.",
].join("\n");

/** Owner ka text: ek line = ek rule (khud number lagte hain). Khaali = default */
export function rulesList(text: string) {
  return (text.trim() || defaultRules)
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 25);
}

function rules(s: DiscordSettings): Panel {
  const list = rulesList(s.rules)
    .map((r, i) => `**${i + 1}.** ${r}`)
    .join("\n");
  return panel([
    brand({
      title: "Server rules",
      description: `${list}`.slice(0, RULES_MAX + 200) + `\n\nSomething wrong? Open a ticket in ${ch(s, "support", "support")}. Don't argue in chat.`,
    }),
  ]);
}

/* ---------------- Library ---------------- */

function packSearch(s: DiscordSettings): Panel {
  return panel(
    [
      brand({
        title: "Search the library",
        description: [
          s.textSearch ? "Type `l4` and a character or a title, like `l4 ada wong`. Or press **Search packs** to search privately." : "Press **Search packs** and type a character or a title.",
          "",
          "A character shows every pack of them, a title shows all its characters. Many results? Pick one from the list.",
          "Not on L4 yet? The result has a **Request it** button.",
        ].join("\n"),
      }),
    ],
    buttons({ type: 2, style: 1, label: "Search packs", custom_id: "sr:open" }, linkButton("Browse on L4Packs", SITE), linkButton("Fresh drops", `${SITE}/new`)),
  );
}

function audioGrabber(): Panel {
  return panel(
    [
      brand({
        title: "Find music",
        description: [
          "Press **Search music** and type a song or an artist to search the L4Packs music library.",
          "",
          "Results show the artist, length and file size. Listening and downloads happen on l4packs.com.",
        ].join("\n"),
      }),
    ],
    buttons({ type: 2, style: 1, label: "Search music", custom_id: "mu:open" }, linkButton("All music", `${SITE}/music`)),
  );
}

/** Forum ka pinned post (forum mein seedha message nahi hota, isliye ek post) */
export type ForumGuide = Panel & { name: string; content: string };

export function requestGuide(s: DiscordSettings): ForumGuide {
  return {
    name: "How to request a pack",
    content: "Read this first: how requests, votes and tags work.",
    ...panel(
      [
        brand({
          title: "How to request a pack",
          description: [
            "Every request is a post here, with tags for its category, its type and where it is in the queue.",
            "",
            `**1.** Search first in ${ch(s, "packSearch", "pack-search")} or on l4packs.com. It may already be up.`,
            "**2.** Press **Request a pack** below and fill in the short form.",
            "**3.** Press **+1** on any post you want too. The most voted ones get cut first.",
            "",
            "**Queued**, then **Cutting**, then **Up on L4**. **Can't do** comes with the reason.",
            "You get a DM when yours is being cut and when it's up.",
            `L4 Premium members and server boosters can use ${ch(s, "priorityRequests", "priority-requests")}.`,
            "",
            "Only the form makes new posts, so the forum stays tidy. You can still reply inside any post.",
          ].join("\n"),
        }),
      ],
      buttons({ type: 2, style: 1, label: "Request a pack", custom_id: "req:form:t:" }, linkButton("See the queue", `${SITE}/request`)),
    ),
  };
}

export function priorityGuide(): ForumGuide {
  return {
    name: "How priority requests work",
    content: "For L4 Premium members and server boosters.",
    ...panel(
      [
        brand({
          title: "Priority requests",
          description: [
            "Boost the server or get **L4 Premium** and your requests go to the top of the queue.",
            "",
            "Press **Priority request** below. It is the same queue as l4packs.com/request, with a **Priority** mark, so the team sees it first.",
            "Votes, tags and DMs work like in the normal requests forum.",
          ].join("\n"),
        }),
      ],
      buttons({ type: 2, style: 1, label: "Priority request", custom_id: "req:form:p:" }, linkButton("L4 Premium", `${SITE}/premium`)),
    ),
  };
}

/* ---------------- Premium ---------------- */

function premiumInfo(s: DiscordSettings): Panel {
  return panel(
    [
      brand({
        title: "L4 Premium",
        description: [
          "Support L4Packs and get more out of it:",
          "",
          "**Unlimited downloads**, no daily limit",
          "**No waiting**: skip the sponsor page",
          `**Priority requests** in ${ch(s, "priorityRequests", "priority-requests")}`,
          "**L4 Premium** role on this server",
          "",
          "How to join and connect your account is on the website.",
        ].join("\n"),
      }),
    ],
    buttons(linkButton("L4 Premium", `${SITE}/premium`)),
  );
}

/* ---------------- Support ---------------- */

function support(s: DiscordSettings): Panel {
  return panel(
    [
      brand({
        title: "Support",
        description: [
          "Need help from the team? Pick a topic below. A **private channel** opens that only you and the staff can see.",
          "",
          ...ticketTopics.map((t) => `**${t.label}**: ${t.hint}`),
          "",
          `Quick question anyone can answer? Ask in ${ch(s, "help", "help")}.`,
          "Copyright notices go through the form on l4packs.com/dmca.",
        ].join("\n"),
      }),
    ],
    s.tickets
      ? [
          {
            type: 1,
            components: [
              {
                type: 3,
                custom_id: "tk:open",
                placeholder: "Open a ticket: pick a topic",
                options: ticketTopics.map((t) => ({ label: t.label, value: t.id, description: t.hint.slice(0, 100) })),
              },
            ],
          },
          ...buttons(linkButton("Copyright notice (DMCA)", `${SITE}/dmca`), linkButton("Contact page", `${SITE}/contact`)),
        ]
      : buttons(linkButton("Contact page", `${SITE}/contact`)),
  );
}

function apply(): Panel {
  return panel(
    [
      brand({
        title: "Become an L4 creator",
        description: "Cut packs or make kit files for thousands of editors. Approved creators upload straight from the website and see their own downloads.",
        fields: [
          { name: "Scenepacks and clip packs", value: "Pick the categories you cut from (anime, movies, series, games…)." },
          { name: "Creator Kit", value: "Music, SFX, voice lines, pictures, overlays or tutorials." },
          { name: "What we look for", value: "Clean, high quality cuts · correct names and credits · uploading regularly" },
        ],
      }),
      brand(
        {
          title: "Become a moderator",
          description: "Help keep the server friendly and safe: answer questions, handle reports and stop spam.",
          fields: [
            { name: "What we look for", value: "Active most days · calm and fair · knows the rules · 16 or older" },
            { name: "How it works", value: "Fill in the short form. The owner reviews every application by hand, you get a DM with the answer." },
          ],
        },
        { author: false },
      ),
    ],
    buttons(
      { type: 2, style: 1, label: "Creator application", custom_id: "app:open" },
      { type: 2, style: 2, label: "Moderator application", custom_id: "app:mod" },
      linkButton("Creator form on the website", `${SITE}/creators/apply`),
    ),
  );
}

/* ---------------- #suggestions (forum) ---------------- */

export function suggestGuide(): ForumGuide {
  return {
    name: "How suggestions work",
    content: "Ideas for the website or this server.",
    ...panel(
      [
        brand({
          title: "Suggestions",
          description: [
            "Got an idea for l4packs.com or this server? Press **Make a suggestion** below.",
            "",
            "Every suggestion becomes a post here. Press **Up** or **Down** on the ones you like or don't, and talk about it inside the post.",
            "The team reads every one. Pack requests go in the requests forum, not here.",
          ].join("\n"),
        }),
      ],
      buttons({ type: 2, style: 1, label: "Make a suggestion", custom_id: "sg:open" }),
    ),
  };
}

/* ---------------- #our-ad ---------------- */

/** L4Packs ka official promo (partners ke saath share karne ke liye) + permanent invite */
function ourAd(invite: string | null): Panel {
  const link = invite ? `https://discord.gg/${invite}` : null;
  return {
    content: [
      "**L4Packs: free scenepacks for video editors**",
      "",
      "Anime, movies, series, games and more, cut clean in up to 4K. Plus music, SFX, voice lines, pictures and overlays for your edits.",
      "",
      "- Search packs and music right inside Discord",
      "- Request any character, vote on what gets cut next",
      "- New scenepacks and music posted the moment they go live",
      "- Friendly editing community and help channel",
      "",
      `Website: ${SITE}`,
      link ? `Join: ${link}` : null,
    ]
      .filter((l) => l !== null)
      .join("\n"),
    ...panel([], buttons(linkButton("Open L4Packs", SITE), link ? linkButton("Server invite", link) : null)),
  };
}

/* ---------------- Anti-spam trap ---------------- */

function trap(): Panel {
  return panel([
    {
      color: 0xef4444,
      title: "Do not type in this channel",
      description: `${TRAP_WARNING}\n\nIt catches spam bots that post in every channel. Real members: just scroll past it. A message here means a ${TRAP_TIMEOUT_HOURS} hour timeout. Timed out by mistake? Open a ticket in #support (or ask a moderator): staff can remove it in one click.`,
    },
  ]);
}

/** Creator ke liye upload guide (team server, step 2) */
export function uploadGuide(): Panel {
  return panel(
    [
      brand({
        title: "How to upload",
        description: [
          "Everything is uploaded on the website, in the creator panel.",
          "",
          "**1.** Log in on l4packs.com and open **Creator panel → Upload**.",
          "**2.** Pick the title (or add it, it waits for approval) and the character.",
          "**3.** Add the file (big files resume if the upload stops) or a Mega / Drive link.",
          "**4.** Fill in quality, season and length. The form only asks what that pack needs.",
          "**5.** Save. The owner approves it, then it goes live and gets posted in new-scenepacks.",
        ].join("\n"),
        fields: [
          { name: "Standards", value: "No watermarks or subtitles burned in · best source you can get · name every main character in the pack · name seasons like S1 EP2" },
          { name: "Your numbers", value: "Creator panel → My analytics shows views and downloads of everything you uploaded." },
        ],
      }),
    ],
    buttons(linkButton("Upload a pack", `${SITE}/admin/upload/pack`), linkButton("My uploads", `${SITE}/admin/uploads`), linkButton("My analytics", `${SITE}/admin`)),
  );
}

/** Channel wale panels (forum ke guide alag: requestGuide, priorityGuide) */
export type ChannelPanel = "about" | "rules" | "packSearch" | "audioGrabber" | "premiumInfo" | "support" | "apply" | "ourAd" | "trap";

export const panelChannel: Record<ChannelPanel, keyof DiscordSettings["channels"]> = {
  about: "about",
  rules: "rules",
  packSearch: "packSearch",
  audioGrabber: "audioGrabber",
  premiumInfo: "premiumInfo",
  support: "support",
  apply: "apply",
  ourAd: "ourAd",
  trap: "trap",
};

/** Layout 2 ke panel jo ab nahi (upgrade pe delete): welcome + ping picker, kit search, upload guide */
export const retiredPanels: PanelKey[] = ["welcome", "kitSearch", "uploadGuide"];

/** `invite`: #our-ad ka invite code (runPostPanels banata hai) */
export function panelMessage(key: ChannelPanel, s: DiscordSettings, invite: string | null = null): Panel {
  switch (key) {
    case "about":
      return about(s);
    case "rules":
      return rules(s);
    case "packSearch":
      return packSearch(s);
    case "audioGrabber":
      return audioGrabber();
    case "premiumInfo":
      return premiumInfo(s);
    case "support":
      return support(s);
    case "apply":
      return apply();
    case "ourAd":
      return ourAd(invite);
    case "trap":
      return trap();
  }
}
