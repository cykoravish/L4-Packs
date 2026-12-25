// Discord gateway: bot ka live connection (WebSocket), ek Durable Object mein. Baaki bot HTTP pe chalta hai; yeh sirf un
// cheezon ke liye hai jo Discord HTTP pe batata nahi: naye messages (repeat spam, "l4 <naam>" search) aur voice mein kaun kahan.
//
// Kharcha: ek object din bhar jaaga = 128 MB × 86400 s ≈ 10,800 GB-s, Workers Free ki had 13,000 / din. Isliye poori site
// mein sirf YAHI ek object (naam "main"), doosra Durable Object jodne se pehle yeh ginti dekho.
//
// Zinda kaise rehta hai: alarm har minute (connection toota ho toh jodta hai, settings taaza karta hai), cron har 10 min
// `ensure()`. Discord portal mein "Message Content Intent" on hona zaroori, warna Discord 4014 se band kar deta hai.
// Sirf worker.ts import karta hai ("cloudflare:workers" Next mein nahi hota).

import { DurableObject } from "cloudflare:workers";
import { botReady, CHANNEL_VOICE, discordApi, DiscordError, P } from "./api";
import { addCase, dmMember, modLog } from "./mod";
import { packSearch, searchHint, typedQuery } from "./search";
import { spamKey, SpamGuard, type SpamHit } from "./spam";
import { GATEWAY_KEY, staffRoleIds, type DiscordSettings, type GatewayStatus } from "./settings";
import { overwrites } from "./setup";
import { readDiscordSettings } from "./sync";

/** GUILDS + voice hamesha. Messages + MESSAGE_CONTENT (portal ki ijazat) sirf spam guard ya "l4" search on ho tab */
const intentsFor = (s: DiscordSettings) => (1 << 0) | (1 << 7) | (s.spamGuard || s.textSearch ? (1 << 9) | (1 << 15) : 0);
const ALARM_MS = 60_000;
/** Token / intent galat: har minute koshish bekaar (Discord din mein 1000 login deta hai) */
const FATAL_WAIT = 10 * 60_000;
const SPAM_TIMEOUT_MIN = 10;

const fatal: Record<number, string> = {
  4004: "Discord refused the bot token.",
  4013: "Discord refused the connection settings (intents).",
  4014: "Turn on \"Message Content Intent\" in the Discord Developer Portal (Bot page). The bot tries again every 10 minutes.",
};

type Payload = { op: number; d: unknown; s: number | null; t: string | null };
type GatewayMessage = {
  id: string;
  channel_id: string;
  guild_id?: string;
  webhook_id?: string;
  content?: string;
  author?: { id: string; username: string; global_name?: string | null; bot?: boolean };
  member?: { roles: string[] };
  attachments?: { filename: string; size: number }[];
  sticker_items?: { id: string }[];
};
type Snapshot = { id: string; channels?: { id: string }[]; roles?: { id: string; tags?: { bot_id?: string } }[]; voice_states?: VoiceState[] };
type Session = { id: string; url: string; seq: number | null };
type VoiceState = { guild_id?: string; channel_id: string | null; user_id: string; member?: { nick?: string | null; user?: { username: string; global_name?: string | null; bot?: boolean } } };
/** Join to Create ka kamra: malik + kab bana */
type Room = { owner: string; at: number };

/** Ek saath itne kamre (Discord: ek category mein 50 channels) */
const MAX_ROOMS = 25;
/** Ek member itni der mein ek hi naya kamra */
const ROOM_COOLDOWN = 10_000;

export class DiscordGateway extends DurableObject<CloudflareEnv> {
  private ws: WebSocket | null = null;
  private beat: ReturnType<typeof setInterval> | null = null;
  private acked = true;
  /** Discord ne READY / RESUMED bola: messages aa rahe hain */
  private ready = false;
  private session: Session | null = null;
  private settings: DiscordSettings | null = null;
  private guard = new SpamGuard();
  private running: Promise<void> | null = null;
  /** Is connection ne Discord se kya maanga (switch badle toh naya connection) */
  private intents = 0;
  /** Member → abhi kis voice channel mein (GUILD_CREATE se shuru, phir har badlav) */
  private voice = new Map<string, string>();
  /** Hamare banaye kamre (storage mein bhi: object restart ho toh khaali kamre padhe na rahein) */
  private rooms: Map<string, Room> | null = null;
  private roomTries = new Map<string, number>();
  /** Bot ka apna role (Discord khud banata hai): "@L4Packs" se log kabhi yahi chun lete hain */
  private botRole: string | null = null;

  /** Cron, admin ka switch aur alarm: jo hona chahiye woh karo (jodo / band karo). Ek waqt mein ek hi */
  ensure(): Promise<void> {
    this.running ??= this.run().finally(() => (this.running = null));
    return this.running;
  }

  async alarm() {
    await this.ensure();
  }

  private async run() {
    const s = await readDiscordSettings(this.env.DB);
    this.settings = s;
    this.rooms ??= new Map(Object.entries((await this.ctx.storage.get<Record<string, Room>>("rooms")) ?? {}));
    // Join to Create band ho par log abhi kamron mein hon: khaali hone tak connection rakho
    if (!(s.spamGuard || s.textSearch || s.voiceRooms || this.rooms.size) || !s.guildId || !botReady(this.env)) {
      this.close();
      this.session = null;
      await this.ctx.storage.deleteAll();
      await this.ctx.storage.deleteAlarm();
      await this.status("off");
      return;
    }
    // Pehle agla alarm: neeche kuch bhi fail ho, ek minute baad phir koshish
    await this.ctx.storage.setAlarm(Date.now() + ALARM_MS);
    if (this.ws && this.intents !== intentsFor(s)) {
      this.close();
      this.session = null;
      await this.ctx.storage.delete("retryAt");
    }
    if (this.ws) {
      if (!this.ready) return;
      await this.sweepRooms();
      return this.status("on");
    }
    if (((await this.ctx.storage.get<number>("retryAt")) ?? 0) > Date.now()) return;
    try {
      await this.openSocket();
    } catch (e) {
      console.error("[gateway] connect", e instanceof Error ? e.message : e);
      this.close();
    }
  }

  private async openSocket() {
    // Session sirf memory mein: object naya bana ho toh naya login, tab Discord batata hai voice mein kaun hai (GUILD_CREATE)
    const base = this.session?.url ?? (await discordApi<{ url: string }>(this.env, "GET", "/gateway/bot")).url;
    const res = await fetch(`${base.replace(/^wss:/, "https:").replace(/\/$/, "")}/?v=10&encoding=json`, { headers: { Upgrade: "websocket" } });
    const ws = res.webSocket;
    this.intents = intentsFor(this.settings!);
    if (!ws) {
      // Purane session ka URL mar chuka ho: agli baar naye sire se
      this.session = null;
      throw new Error(`No WebSocket from Discord (${res.status})`);
    }
    this.ws = ws;
    // Listeners accept se pehle: Discord ka pehla message (HELLO) chhoote nahi
    ws.addEventListener("message", (e) => {
      if (this.ws !== ws || typeof e.data !== "string") return;
      this.ctx.waitUntil(this.receive(JSON.parse(e.data) as Payload).catch((err) => console.error("[gateway] event", err instanceof Error ? err.message : err)));
    });
    ws.addEventListener("close", (e) => {
      if (this.ws === ws) this.ctx.waitUntil(this.closed(e.code));
    });
    ws.addEventListener("error", () => {
      if (this.ws === ws) this.ctx.waitUntil(this.closed(0));
    });
    ws.accept();
  }

  private send(op: number, d: unknown) {
    try {
      this.ws?.send(JSON.stringify({ op, d }));
    } catch {
      this.close();
    }
  }

  private close(code = 4000) {
    if (this.beat) clearInterval(this.beat);
    this.beat = null;
    this.ready = false;
    const ws = this.ws;
    this.ws = null;
    try {
      // 1000 / 1001 se Discord session khatam kar deta hai, 4000 se resume ho sakta hai
      ws?.close(code);
    } catch {}
  }

  /** Discord ne band kiya. Aam baat (deploy, unka restart): turant dobara. Token / intent galat: 10 min baad */
  private async closed(code: number) {
    this.close();
    if (fatal[code]) {
      this.session = null;
      await this.ctx.storage.put("retryAt", Date.now() + FATAL_WAIT);
      await this.status("error", fatal[code]);
      return;
    }
    // Session purana / seq galat: resume nahi hoga
    if ([4003, 4007, 4009].includes(code)) this.session = null;
    await this.ctx.storage.setAlarm(Date.now() + 2_000);
  }

  private async receive(p: Payload) {
    if (p.s !== null && this.session) this.session.seq = p.s;
    switch (p.op) {
      case 10: {
        const every = (p.d as { heartbeat_interval: number }).heartbeat_interval;
        this.acked = true;
        if (this.beat) clearInterval(this.beat);
        this.beat = setInterval(() => this.heartbeat(), every);
        if (this.session) this.send(6, { token: this.env.DISCORD_BOT_TOKEN, session_id: this.session.id, seq: this.session.seq });
        else this.send(2, { token: this.env.DISCORD_BOT_TOKEN, intents: this.intents, properties: { os: "linux", browser: "l4packs", device: "l4packs" } });
        return;
      }
      case 1:
        return this.send(1, this.session?.seq ?? null);
      case 11:
        this.acked = true;
        return;
      case 7: // Discord: dobara jodo
        return this.closed(4000);
      case 9: // Session ab nahi chalega (d = true: resume ho sakta hai)
        if (!p.d) this.session = null;
        return this.closed(4000);
      case 0:
        return this.event(p);
    }
  }

  private heartbeat() {
    // Pichhli heartbeat ka jawab nahi aaya = connection mara hua hai
    if (!this.acked) return void this.ctx.waitUntil(this.closed(4000));
    this.acked = false;
    this.send(1, this.session?.seq ?? null);
  }

  private async event(p: Payload) {
    if (p.t === "READY") {
      const d = p.d as { session_id: string; resume_gateway_url: string };
      this.session = { id: d.session_id, url: d.resume_gateway_url, seq: p.s };
      await this.ctx.storage.delete("retryAt");
      this.ready = true;
      return this.status("on");
    }
    if (p.t === "RESUMED") {
      this.ready = true;
      return this.status("on");
    }
    if (p.t === "GUILD_CREATE") return this.guildSnapshot(p.d as Snapshot);
    if (p.t === "VOICE_STATE_UPDATE") return this.voiceMoved(p.d as VoiceState);
    if (p.t === "MESSAGE_CREATE") return this.message(p.d as GatewayMessage);
  }

  /** Admin → Discord yahi dikhata hai. Wahi haal ho toh 10 min mein ek baar likhta hai (purana `at` = connection mara hua) */
  private async status(state: GatewayStatus["state"], error: string | null = null) {
    await this.env.DB.prepare(
      `INSERT INTO settings (key, value) VALUES ('${GATEWAY_KEY}', ?1) ON CONFLICT (key) DO UPDATE SET value = excluded.value
       WHERE json_extract(settings.value, '$.state') IS NOT json_extract(excluded.value, '$.state') OR json_extract(settings.value, '$.error') IS NOT json_extract(excluded.value, '$.error')
          OR datetime(json_extract(settings.value, '$.at')) < datetime('now', '-10 minutes')`,
    )
      .bind(JSON.stringify({ state, error, at: new Date().toISOString() } satisfies GatewayStatus))
      .run();
  }

  /* ---------------- Join to Create (client, 23 Dec) ---------------- */

  private saveRooms = () => this.ctx.storage.put("rooms", Object.fromEntries(this.rooms ?? []));
  private isEmpty = (channelId: string) => ![...this.voice.values()].includes(channelId);

  /** Naya login: voice mein abhi kaun kahan. Jo kamre haath se delete hue unhe bhoolo, khaali wale hatao */
  private async guildSnapshot(g: Snapshot) {
    if (g.id !== this.settings?.guildId) return;
    this.botRole = g.roles?.find((r) => r.tags?.bot_id === this.env.DISCORD_CLIENT_ID)?.id ?? null;
    this.voice = new Map((g.voice_states ?? []).filter((v) => v.channel_id).map((v) => [v.user_id, v.channel_id!]));
    const there = new Set((g.channels ?? []).map((c) => c.id));
    for (const id of this.rooms?.keys() ?? []) if (!there.has(id)) this.rooms!.delete(id);
    await this.saveRooms();
    await this.sweepRooms();
  }

  private async voiceMoved(v: VoiceState) {
    const s = this.settings;
    if (!s?.guildId || v.guild_id !== s.guildId) return;
    const before = this.voice.get(v.user_id);
    if (v.channel_id) this.voice.set(v.user_id, v.channel_id);
    else this.voice.delete(v.user_id);
    // Mute / camera bhi yahi event hai: channel wahi toh kuch nahi
    if (before === (v.channel_id ?? undefined)) return;
    const wantsRoom = s.voiceRooms && Boolean(v.channel_id) && v.channel_id === s.channels.voiceCreate && !v.member?.user?.bot;
    // Apne hi kamre se "Join to Create" mein aaya: kamra mat hatao, wapas wahin bhejna hai
    const comingBack = wantsRoom && before !== undefined && this.rooms?.get(before)?.owner === v.user_id;
    if (before && this.rooms?.has(before) && !comingBack && this.isEmpty(before)) await this.removeRoom(before);
    if (wantsRoom) await this.makeRoom(s, v);
  }

  /** "Join to Create" mein aaya: uska apna kamra banao aur usme le jao. Pehle se kamra ho toh wahin */
  private async makeRoom(s: DiscordSettings, v: VoiceState) {
    const move = (channelId: string) => discordApi(this.env, "PATCH", `/guilds/${s.guildId}/members/${v.user_id}`, { channel_id: channelId }, "L4Packs: Join to Create");
    const own = [...this.rooms!].find(([, r]) => r.owner === v.user_id)?.[0];
    if (own) return void (await move(own));
    const now = Date.now();
    // Do event ek saath / baar baar andar-bahar: ek hi kamra (await se pehle likho)
    const wait = ROOM_COOLDOWN - (now - (this.roomTries.get(v.user_id) ?? 0));
    if (wait > 0) {
      // Abhi-abhi kamra bana tha: thodi der baad, agar woh ab bhi yahin intezaar kar raha ho
      setTimeout(() => {
        if (this.voice.get(v.user_id) === v.channel_id) this.ctx.waitUntil(this.makeRoom(s, v).catch((e) => console.error("[gateway] room", e instanceof Error ? e.message : e)));
      }, wait);
      return;
    }
    if (this.rooms!.size >= MAX_ROOMS) return;
    for (const [id, at] of this.roomTries) if (now - at > ROOM_COOLDOWN) this.roomTries.delete(id);
    this.roomTries.set(v.user_id, now);
    const name = (v.member?.nick || v.member?.user?.global_name || v.member?.user?.username || "Member").slice(0, 80);
    const room = await discordApi<{ id: string }>(
      this.env,
      "POST",
      `/guilds/${s.guildId}/channels`,
      {
        name: `${name}'s room`,
        type: CHANNEL_VOICE,
        parent_id: s.channels.voiceCat,
        permission_overwrites: [
          ...overwrites("public", s.guildId!, this.env.DISCORD_CLIENT_ID, staffRoleIds(s)),
          // Malik apna kamra badal sakta hai (naam, kitne log) aur kisi ko nikaal sakta hai, sirf isi channel mein
          { id: v.user_id, type: 1, allow: String(P.MANAGE_CHANNELS | P.MOVE_MEMBERS), deny: "0" },
        ],
      },
      "L4Packs: Join to Create",
    );
    this.rooms!.set(room.id, { owner: v.user_id, at: now });
    await this.saveRooms();
    try {
      await move(room.id);
    } catch (e) {
      // Beech mein voice chhod diya: khaali kamra mat rakho
      console.error("[gateway] move", e instanceof Error ? e.message : e);
      await this.removeRoom(room.id);
    }
  }

  private async removeRoom(channelId: string) {
    try {
      await discordApi(this.env, "DELETE", `/channels/${channelId}`, undefined, "L4Packs: empty Join to Create room");
    } catch (e) {
      // 404 = kisi ne haath se delete kar diya. Baaki: agla alarm (sweepRooms) phir koshish karega
      if (!(e instanceof DiscordError && e.status === 404)) return void console.error("[gateway] room delete", e instanceof Error ? e.message : e);
    }
    this.rooms?.delete(channelId);
    await this.saveRooms();
  }

  /** Har minute: jo khaali kamre reh gaye (delete fail hua, connection toota tha). Naya kamra ek minute tak chhod do */
  private async sweepRooms() {
    for (const [id, r] of [...(this.rooms ?? [])]) if (Date.now() - r.at > ALARM_MS && this.isEmpty(id)) await this.removeRoom(id);
  }

  /* ---------------- Naye messages: pehle spam check, phir "l4" search ---------------- */

  private async message(m: GatewayMessage) {
    const s = this.settings;
    if (!s?.guildId || m.guild_id !== s.guildId || !m.author || m.author.bot || m.webhook_id) return;
    if (s.spamGuard && (await this.spam(s, m))) return;
    if (s.textSearch && m.channel_id === s.channels.packSearch) await this.search(m);
  }

  /** #pack-search mein "l4 <naam>" / "@L4Packs <naam>": usi message pe reply (bina ping). Baaki baatein chhod do */
  private async search(m: GatewayMessage) {
    const q = typedQuery(m.content ?? "", { user: this.env.DISCORD_CLIENT_ID!, role: this.botRole });
    if (q === null) return;
    const answer = q ? await packSearch(this.env.DB, q) : searchHint;
    await discordApi(this.env, "POST", `/channels/${m.channel_id}/messages`, {
      ...answer,
      message_reference: { message_id: m.id, fail_if_not_exists: false },
      allowed_mentions: { parse: [], replied_user: false },
      // Connection toot ke resume ho aur wahi message dobara aaye: Discord doosra reply nahi banata
      nonce: m.id,
      enforce_nonce: true,
    });
  }

  /** true = spam tha (punish ho gaya) */
  private async spam(s: DiscordSettings, m: GatewayMessage) {
    const staff = staffRoleIds(s);
    if (m.member?.roles.some((r) => staff.includes(r))) return false;
    // Sirf photo / sticker: unki pehchaan se (wahi photo baar baar bhi spam)
    const files = [...(m.attachments ?? []).map((a) => `${a.filename}:${a.size}`), ...(m.sticker_items ?? []).map((x) => `sticker:${x.id}`)].join("|");
    const key = [spamKey(m.content ?? ""), files].filter(Boolean).join(" ");
    const hit = this.guard.check(m.author!.id, { id: m.id, channelId: m.channel_id, key, at: Date.now() });
    if (hit) await this.punish(s, m, hit);
    return Boolean(hit);
  }

  /** Timeout pehle (rukna zaroori), phir messages delete, #mod-log mein case, member ko DM */
  private async punish(s: DiscordSettings, m: GatewayMessage, hit: SpamHit) {
    const env = this.env;
    const g = s.guildId!;
    const user = m.author!;
    const name = user.global_name || user.username;
    const reason = `Repeated message spam: ${hit.why.toLowerCase()}`;
    const until = new Date(Date.now() + SPAM_TIMEOUT_MIN * 60_000).toISOString();
    const timedOut = await discordApi(env, "PATCH", `/guilds/${g}/members/${user.id}`, { communication_disabled_until: until }, `L4Packs: ${reason}`).then(
      () => true,
      (e) => (console.error("[gateway] timeout", e instanceof DiscordError ? e.message : e), false),
    );
    const byChannel = new Map<string, string[]>();
    for (const x of hit.messages) byChannel.set(x.channelId, [...(byChannel.get(x.channelId) ?? []), x.id]);
    let deleted = 0;
    for (const [channel, ids] of [...byChannel].slice(0, 10)) {
      const call =
        ids.length > 1
          ? discordApi(env, "POST", `/channels/${channel}/messages/bulk-delete`, { messages: ids }, "L4Packs: repeated message spam")
          : discordApi(env, "DELETE", `/channels/${channel}/messages/${ids[0]}`, undefined, "L4Packs: repeated message spam");
      await call.then(() => (deleted += ids.length)).catch((e) => console.error("[gateway] delete", e instanceof Error ? e.message : e));
    }
    const action = timedOut ? "timeout" : "spam";
    const bot = { moderatorId: env.DISCORD_CLIENT_ID, moderator: "L4Packs spam guard" };
    const id = await addCase(env, g, { action, targetId: user.id, targetName: name, ...bot, reason, payload: { minutes: timedOut ? SPAM_TIMEOUT_MIN : 0, deleted } });
    const channels = [...byChannel.keys()].slice(0, 5).map((c) => `<#${c}>`).join(", ");
    await modLog(env, s, id, {
      action,
      targetId: user.id,
      targetName: name,
      moderator: bot.moderator,
      reason,
      extra: [timedOut ? `**For:** ${SPAM_TIMEOUT_MIN} minutes` : "**Timeout:** Discord refused it (their role is above the bot)", `**Deleted:** ${deleted} in ${channels}`, "-# A mistake? Right-click the member → Apps → Remove timeout"].join("\n"),
    });
    if (timedOut) await dmMember(env, user.id, "You were timed out on L4Packs", `For ${SPAM_TIMEOUT_MIN} minutes, because the same message was sent many times or too fast. Think it's a mistake? Ask a moderator.`);
  }
}
