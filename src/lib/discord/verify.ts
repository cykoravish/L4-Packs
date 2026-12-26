// Discord ki har interaction request (slash command, button) signed aati hai: Ed25519, app ki Public Key se.
// Discord khud galat signature bhej ke check karta hai: 401 na diya toh endpoint URL save hi nahi hota.
// Public key (secret nahi): var DISCORD_PUBLIC_KEY (wrangler.jsonc), Developer Portal → General Information.

const hexToBytes = (hex: string) => {
  if (!/^[0-9a-f]*$/i.test(hex) || hex.length % 2) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};

// Bani hui key yaad rakhte hain, promise nahi: beech mein kati request ka promise kabhi poora nahi hota
let cached: { hex: string; key: CryptoKey } | null = null;
async function publicKey(hex: string) {
  if (cached?.hex !== hex) {
    const raw = hexToBytes(hex);
    if (!raw || raw.length !== 32) throw new Error("DISCORD_PUBLIC_KEY is not a valid key.");
    const key = await crypto.subtle.importKey("raw", raw, { name: "Ed25519" }, false, ["verify"]);
    cached = { hex, key };
  }
  return cached.key;
}

/** Sahi signature → body ka text, warna null. 5 min se purani request bhi null (dobara bheji gayi request) */
export async function verifyInteraction(req: Request, publicKeyHex: string): Promise<string | null> {
  const signature = req.headers.get("x-signature-ed25519");
  const timestamp = req.headers.get("x-signature-timestamp");
  if (!signature || !timestamp) return null;
  const sig = hexToBytes(signature);
  if (!sig || sig.length !== 64) return null;
  if (!/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return null;
  const body = await req.text();
  const ok = await crypto.subtle.verify({ name: "Ed25519" }, await publicKey(publicKeyHex), sig, new TextEncoder().encode(timestamp + body));
  return ok ? body : null;
}
