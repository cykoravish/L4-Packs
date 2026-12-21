// Bot ke slash commands ki list (Discord ko register hoti hai: Admin → Discord → "Update commands").
// D1: /help, /pings. D3: /search + creator kit ke commands, /trending, /new, /profile. D4: /request, /apply. Aage: tickets (D5).
// contexts [0] = sirf server mein (DM mein nahi), integration_types [0] = server install.

import type { KitKind } from "../kit-rules";

const inServer = { contexts: [0], integration_types: [0] };

/**
 * Creator kit ke commands. Naya resource type aaye toh bas yahan ek line (client: "future resource types plug in").
 * `page`: website ka page, `?q=` se wahi item dhoondh ke khulta hai.
 */
export const kitCommands: { name: string; kind: KitKind; label: string; noun: string; page: string }[] = [
  { name: "music", kind: "music", label: "Music", noun: "track", page: "/music" },
  { name: "sfx", kind: "sfx", label: "SFX", noun: "sound", page: "/sfx" },
  { name: "voiceline", kind: "voice-line", label: "Voice lines", noun: "voice line", page: "/voice-lines" },
  { name: "pictures", kind: "picture", label: "Pictures", noun: "picture", page: "/pictures" },
  { name: "tutorials", kind: "tutorial", label: "Tutorials", noun: "tutorial", page: "/tutorials" },
];

/** Type karte waqt suggestions (autocomplete). Member list se na chune toh bhi chalta hai (jo likha, us pe search) */
const queryOption = (description: string) => [{ type: 3, name: "query", description, required: true, autocomplete: true, max_length: 100 }];

export const commandList = [
  { name: "help", description: "What the L4Packs bot can do, with links to the site", type: 1, ...inServer },
  { name: "pings", description: "Choose which L4Packs pings you get (new titles, site news)", type: 1, ...inServer },
  { name: "search", description: "Find scenepacks and clip packs by title or character", type: 1, options: queryOption("A title or character, like Gojo or Jujutsu Kaisen"), ...inServer },
  ...kitCommands.map((k) => ({ name: k.name, description: `Find ${k.label.toLowerCase().replace("sfx", "SFX")} on L4Packs`, type: 1, options: queryOption(`Name of the ${k.noun}`), ...inServer })),
  { name: "trending", description: "The most downloaded titles this week", type: 1, ...inServer },
  { name: "new", description: "The newest packs on L4Packs", type: 1, ...inServer },
  {
    name: "request",
    description: "Ask for a scenepack or clip pack (same queue as the website)",
    type: 1,
    options: [{ type: 3, name: "query", description: "Who do you need? Pick a suggestion or just type", required: false, autocomplete: true, max_length: 100 }],
    ...inServer,
  },
  { name: "apply", description: "Apply to become an L4 creator", type: 1, ...inServer },
  { name: "profile", description: "Your free downloads left and your L4Packs account (only you see it)", type: 1, ...inServer },
];
