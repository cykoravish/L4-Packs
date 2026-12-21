// Bot ke slash commands ki list (Discord ko register hoti hai: Admin → Discord → "Update commands").
// D1: /help, /pings. Aage: /search, /music, /sfx… (D3), /request, /apply (D4), tickets (D5).
// contexts [0] = sirf server mein (DM mein nahi), integration_types [0] = server install.

const inServer = { contexts: [0], integration_types: [0] };

export const commandList = [
  { name: "help", description: "What the L4Packs bot can do, with links to the site", type: 1, ...inServer },
  { name: "pings", description: "Choose which L4Packs pings you get (new titles, site news)", type: 1, ...inServer },
];
