// Repeat spam pakadna (client, 24 Dec: "repeated message spam in general isn't being detected"). Discord ka AutoMod sirf
// jaana-pehchana spam rokta hai, wahi message baar baar nahi. Sirf logic, koi network nahi (gateway.ts isse chalata hai).

export type SeenMessage = { id: string; channelId: string; key: string; at: number };
export type SpamHit = { why: string; messages: SeenMessage[] };

/** Itni der tak ke messages yaad (ms) */
const WINDOW = 45_000;
/** Wahi message itni baar WINDOW mein = spam. Chhote ("w", "lol") log aise bhi dohrate hain, unke liye zyada */
export const SAME_LIMIT = 4;
const SAME_LIMIT_SHORT = 7;
const SHORT = 4;
/** Wahi message itne alag channels mein = spam bot */
const CHANNEL_LIMIT = 3;
/** Kuch bhi likhe, itne messages itni der mein = flood */
const FLOOD_LIMIT = 9;
const FLOOD_WINDOW = 8_000;
/** Pakde jaane ke baad itni der wahi member dobara nahi (timeout lagne tak ke 1-2 messages) */
const COOLDOWN = 15_000;

/** "HELLO  hello!!" aur "hello hello" ek hi: case, space, chhupe characters aur aakhri nishaan hatao */
export const spamKey = (content: string) =>
  content
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\s!.?,]+$/, (end, at: number) => (at === 0 ? end : ""))
    .slice(0, 300);

export class SpamGuard {
  private members = new Map<string, { seen: SeenMessage[]; caught: number }>();

  /** Naya message. Jawab: spam ho toh kaunse messages hatane hain, warna null */
  check(memberId: string, m: SeenMessage): SpamHit | null {
    const old = this.members.get(memberId) ?? { seen: [], caught: -Infinity };
    const seen = [...old.seen.filter((x) => m.at - x.at < WINDOW), m].slice(-30);
    this.members.set(memberId, { seen, caught: old.caught });
    if (this.members.size > 500) this.forget(m.at);
    if (m.at - old.caught < COOLDOWN) return null;

    const same = m.key ? seen.filter((x) => x.key === m.key) : [];
    const channels = new Set(same.map((x) => x.channelId)).size;
    const recent = seen.filter((x) => m.at - x.at < FLOOD_WINDOW);
    const hit =
      channels >= CHANNEL_LIMIT
        ? { why: `Same message in ${channels} channels`, messages: same }
        : same.length >= (m.key.length < SHORT ? SAME_LIMIT_SHORT : SAME_LIMIT)
          ? { why: `Same message ${same.length} times`, messages: same }
          : recent.length >= FLOOD_LIMIT
            ? { why: `${recent.length} messages in a few seconds`, messages: recent }
            : null;
    if (hit) this.members.set(memberId, { seen: [], caught: m.at });
    return hit;
  }

  private forget(now: number) {
    for (const [id, x] of this.members) if (!x.seen.some((s) => now - s.at < WINDOW) && now - x.caught > COOLDOWN) this.members.delete(id);
  }
}
