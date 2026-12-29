/**
 * GET /api/auth/get-session ka chhota raasta (worker.ts). Har page khulte hi browser yeh poochta hai: kaun login hai?
 * Next + Better Auth se yeh Workers Free ke 10 ms CPU se upar jaata tha (Error 1102, 26 Dec), yahan 1-2 ms.
 *
 * Yahan sirf aam case: guest, ya sahi cookie + zinda session. Zara bhi shak (galat signature, khatam session, din ka
 * refresh, koi query) → null, aur wahi request Better Auth ko jaati hai. Likhna / cookie badalna sirf wahin hota hai.
 * Jawab ka shape Better Auth jaisa hi: auth.ts mein user / session ke fields badlo toh yahan bhi.
 * next / server-only import yahan mat karna.
 */
export const SESSION_PATH = "/api/auth/get-session";

type Env = Pick<CloudflareEnv, "DB" | "BETTER_AUTH_URL"> & { BETTER_AUTH_SECRET: string };

const NAME = "better-auth.session_token";
/** auth.ts: session.expiresIn - session.updateAge. Itna ya kam bacha ho toh Better Auth session aage badhata hai */
const REFRESH_BELOW = 29 * 86_400_000;

const answer = (body: string) => new Response(body, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
const iso = (t: string) => new Date(t).toISOString();

export async function fastSession(req: Request, env: Env): Promise<Response | null> {
  if (new URL(req.url).search) return null;
  const cookies = req.headers.get("cookie") ?? "";
  // Kisi bhi better-auth cookie ke bina = guest
  if (!cookies.includes("better-auth.")) return answer("null");
  try {
    const name = env.BETTER_AUTH_URL.startsWith("https://") ? `__Secure-${NAME}` : NAME;
    const found = cookies.split(/;\s*/).filter((c) => c.startsWith(`${name}=`));
    if (found.length !== 1 || cookies.includes("better-auth.dont_remember")) return null;
    const value = decodeURIComponent(found[0].slice(name.length + 1));
    const dot = value.lastIndexOf(".");
    if (dot < 1) return null;
    const token = value.slice(0, dot);
    const bytes = (s: string) => new TextEncoder().encode(s);
    const key = await crypto.subtle.importKey("raw", bytes(env.BETTER_AUTH_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const signature = Uint8Array.from(atob(value.slice(dot + 1)), (c) => c.charCodeAt(0));
    if (!(await crypto.subtle.verify("HMAC", key, signature, bytes(token)))) return null;

    const row = await env.DB.prepare(
      `SELECT s.id AS sid, s.expires_at, s.ip_address, s.user_agent, s.created_at AS s_created, s.updated_at AS s_updated,
              u.id, u.name, u.email, u.email_verified, u.image, u.role, u.permissions, u.status, u.suspended_until, u.display_name,
              u.created_at, u.updated_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?1`,
    )
      .bind(token)
      .first<Record<string, string> & { email_verified: number }>();
    if (!row || !(Date.parse(row.expires_at) - Date.now() > REFRESH_BELOW)) return null;
    return answer(
      JSON.stringify({
        session: {
          expiresAt: iso(row.expires_at),
          token,
          createdAt: iso(row.s_created),
          updatedAt: iso(row.s_updated),
          ipAddress: row.ip_address,
          userAgent: row.user_agent,
          userId: row.id,
          id: row.sid,
        },
        user: {
          name: row.name,
          email: row.email,
          emailVerified: row.email_verified === 1,
          image: row.image,
          createdAt: iso(row.created_at),
          updatedAt: iso(row.updated_at),
          role: row.role,
          permissions: row.permissions,
          status: row.status,
          suspendedUntil: row.suspended_until,
          displayName: row.display_name,
          id: row.id,
        },
      }),
    );
  } catch (e) {
    console.error("[session] fast path", e instanceof Error ? e.message : e);
    return null;
  }
}
