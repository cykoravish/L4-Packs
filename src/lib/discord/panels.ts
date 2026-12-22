// Bot ke panel messages, har channel ka apna (client, 21 Dec: "dedicated channels for each purpose, branded bot embeds").
// Admin → Discord → "Post all panels" sabko bhejta hai, dobara dabane pe wahi messages edit hote hain.
// Text hamare apne shabdon mein, editpacks se copy nahi. Rules owner admin panel se badal sakta hai.
// Next import nahi.

import { brand } from "./brand";
import { buttons, linkButton, SITE } from "./links";
import { RULES_MAX, type DiscordSettings, type PanelKey } from "./settings";
import { ticketTopics } from "./tickets";

export type Panel = { embeds: unknown[]; components: unknown[]; allowed_mentions: { parse: [] } };

const panel = (embeds: unknown[], components: unknown[] = []): Panel => ({ embeds, components, allowed_mentions: { parse: [] } });
const ch = (s: DiscordSettings, key: keyof DiscordSettings["channels"], fallback: string) => (s.channels[key] ? `<#${s.channels[key]}>` : `#${fallback}`);

/* ---------------- #welcome ---------------- */

function welcome(s: DiscordSettings): Panel {
  return panel(
    [
      brand(
        {
          title: "Welcome to L4Packs",
          description: [
            "**L4Packs** is a free library of scenepacks and clip packs for video editors: anime, movies, series, games and more, plus music, SFX, voice lines and pictures for your edits.",
            "",
            "Every download happens on **l4packs.com**. This server is where you find packs faster, ask for new ones and talk with other editors.",
          ].join("\n"),
          fields: [
            { name: "🔍 Find a pack", value: `${ch(s, "packSearch", "pack-search")} · \`/search\``, inline: true },
            { name: "📝 Ask for one", value: `${ch(s, "requests", "requests")} · \`/request\``, inline: true },
            { name: "🎫 Need help?", value: `${ch(s, "support", "support")} · private ticket`, inline: true },
            { name: "🎬 New titles", value: ch(s, "newSources", "new-sources"), inline: true },
            { name: "📜 Rules", value: ch(s, "rules", "rules"), inline: true },
            { name: "✍ Upload with us", value: ch(s, "apply", "apply"), inline: true },
          ],
        },
        { footer: false },
      ),
      brand(
        {
          title: "Pick your pings",
          description: [
            "Press a button to turn a ping on, press it again to turn it off.",
            "",
            "🎬 **New titles**: every new anime, movie, series or game on the site",
            "📣 **Site news**: updates and big announcements",
            "🔗 **Get my roles**: log in on l4packs.com with this Discord account first, then press it for your Member / Creator roles.",
          ].join("\n"),
        },
        { author: false },
      ),
    ],
    [
      {
        type: 1,
        components: [
          { type: 2, style: 2, custom_id: "ping:drops", label: "New titles", emoji: { name: "🎬" } },
          { type: 2, style: 2, custom_id: "ping:updates", label: "Site news", emoji: { name: "📣" } },
          { type: 2, style: 1, custom_id: "roles:sync", label: "Get my roles", emoji: { name: "🔗" } },
          linkButton("Open L4Packs", SITE),
        ],
      },
    ],
  );
}

/** /pings ke liye sirf ping wala hissa */
export function pingPickerMessage(s: DiscordSettings) {
  const w = welcome(s);
  return { embeds: [w.embeds[1]], components: w.components };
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

function packSearch(): Panel {
  return panel(
    [
      brand({
        title: "Search the library",
        description: [
          "Type **`/search`** and the name of a character or a title. Suggestions show up while you type.",
          "",
          "`/search Toji Fushiguro` → every pack of that character",
          "`/search Jujutsu Kaisen` → the title and all its characters",
          "`/trending` → this week's most downloaded titles",
          "`/new` → the newest packs",
          "",
          "Not on L4 yet? The result has a **Request it** button.",
        ].join("\n"),
      }),
    ],
    buttons(linkButton("Browse on L4Packs", SITE), linkButton("Fresh drops", `${SITE}/new`)),
  );
}

function kitSearch(): Panel {
  return panel(
    [
      brand({
        title: "Creator kit",
        description: [
          "Sounds and pictures for your edits, free with an L4Packs account.",
          "",
          "🎵 **`/music`**: edit songs, by name or artist",
          "💥 **`/sfx`**: sound effects (whooshes, hits, risers…)",
          "🗣️ **`/voiceline`**: lines from your favourite characters",
          "🖼️ **`/pictures`**: stills, wallpapers, PNG renders, overlays",
          "📺 **`/tutorials`**: editing tutorials",
        ].join("\n"),
      }),
    ],
    buttons(linkButton("Music", `${SITE}/music`), linkButton("SFX", `${SITE}/sfx`), linkButton("Voice lines", `${SITE}/voice-lines`), linkButton("Pictures", `${SITE}/pictures`)),
  );
}

/** #requests forum ka pinned post (forum mein seedha message nahi hota, isliye ek post) */
export function requestGuide(): Panel & { name: string; content: string } {
  return {
    name: "📌 How to request a pack",
    content: "Read this first: how requests, votes and tags work.",
    ...panel(
      [
        brand({
          title: "How to request a pack",
          description: [
            "Every request is a post here, with tags for its category, its type and where it is in the queue.",
            "",
            "**1.** Search first: `/search` or l4packs.com. It may already be up.",
            "**2.** Press **Request a pack** below (or type `/request`) and fill in the short form.",
            "**3.** Press **+1** on any post you want too. The most voted ones get cut first.",
            "",
            "🕒 **Queued** → ✂️ **Cutting** → ✅ **Up on L4**. ⛔ **Can't do** comes with the reason.",
            "📬 You get a DM when yours is being cut and when it's up.",
            "⭐ Server boosters (and Premium, soon) get **Priority**.",
            "",
            "Only the form makes new posts, so the forum stays tidy. You can still reply inside any post.",
          ].join("\n"),
        }),
      ],
      buttons(
        { type: 2, style: 1, label: "Request a pack", custom_id: "req:form:t:", emoji: { name: "📝" } },
        linkButton("See the queue", `${SITE}/request`),
      ),
    ),
  };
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
          ...ticketTopics.map((t) => `${t.emoji} **${t.label}**: ${t.hint}`),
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
                options: ticketTopics.map((t) => ({ label: t.label, value: t.id, description: t.hint.slice(0, 100), emoji: { name: t.emoji } })),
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
          { name: "🎞️ Scenepacks & clip packs", value: "Pick the categories you cut from (anime, movies, series, games…)." },
          { name: "🎧 Creator kit", value: "Music, SFX, voice lines, pictures or tutorials." },
          { name: "What we look for", value: "Clean, high quality cuts · correct names and credits · uploading regularly" },
          { name: "How it works", value: "Fill in the form (2 minutes). The owner reviews every application by hand, you get a DM with the answer." },
        ],
      }),
    ],
    buttons({ type: 2, style: 1, label: "Apply here", custom_id: "app:open", emoji: { name: "✍️" } }, linkButton("Apply on the website", `${SITE}/creators/apply`)),
  );
}

function uploadGuide(): Panel {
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
          "**5.** Save. The owner approves it, then it goes live and gets posted in new-sources.",
        ].join("\n"),
        fields: [
          { name: "Standards", value: "No watermarks or subtitles burned in · best source you can get · one character per pack · name seasons like S1 EP2" },
          { name: "Your numbers", value: "Creator panel → My analytics shows views and downloads of everything you uploaded." },
        ],
      }),
    ],
    buttons(linkButton("Upload a pack", `${SITE}/admin/upload/pack`), linkButton("My uploads", `${SITE}/admin/uploads`), linkButton("My analytics", `${SITE}/admin`)),
  );
}

/** Kaunsa panel kis channel mein. requestGuide alag (forum post), dekho postRequestGuide */
export const panelChannel: Record<Exclude<PanelKey, "requestGuide">, keyof DiscordSettings["channels"]> = {
  welcome: "welcome",
  rules: "rules",
  packSearch: "packSearch",
  kitSearch: "kitSearch",
  support: "support",
  apply: "apply",
  uploadGuide: "uploadGuide",
};

export function panelMessage(key: Exclude<PanelKey, "requestGuide">, s: DiscordSettings): Panel {
  switch (key) {
    case "welcome":
      return welcome(s);
    case "rules":
      return rules(s);
    case "packSearch":
      return packSearch();
    case "kitSearch":
      return kitSearch();
    case "support":
      return support(s);
    case "apply":
      return apply();
    case "uploadGuide":
      return uploadGuide();
  }
}
