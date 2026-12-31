// Discord ki profile photo site pe taaza rakhna (client, 31 Dec: photo badalne ke baad bhi purani dikhti thi).
// Do jagah se: har login pe (auth.ts) aur har 10 min server ki member list se (sync.ts reconcileMembers). next import nahi.

export type DiscordPerson = { id: string; avatar: string | null; discriminator?: string };

/** Wahi URL jo Better Auth pehle login pe banata hai, warna har baar "badli hui" lagti. Photo nahi = Discord ki default */
export function avatarUrl(u: DiscordPerson) {
  if (u.avatar) return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${u.avatar.startsWith("a_") ? "gif" : "png"}`;
  const old = u.discriminator && u.discriminator !== "0" ? Number(u.discriminator) % 5 : null;
  return `https://cdn.discordapp.com/embed/avatars/${old ?? Number((BigInt(u.id) >> BigInt(22)) % BigInt(6))}.png`;
}

/** [Discord id, photo] ki list: sirf woh users badalte hain jinki photo alag hai. CROSS JOIN + LIMIT = har member ka account index se (warna SQLite poori users table ke liye list baar baar padhta) */
export async function saveAvatars(db: D1Database, list: [id: string, url: string][]) {
  if (!list.length) return 0;
  const r = await db
    .prepare(
      `UPDATE users SET image = n.url
       FROM (SELECT u.id, j.value ->> 1 AS url
             FROM json_each(?1) AS j
             CROSS JOIN accounts a ON a.provider_id = 'discord' AND a.account_id = j.value ->> 0
             CROSS JOIN users u ON u.id = a.user_id
             WHERE u.image IS NOT j.value ->> 1 LIMIT -1) AS n
       WHERE users.id = n.id`,
    )
    .bind(JSON.stringify(list))
    .run();
  return r.meta.changes;
}
