import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { decryptOAuthToken } from "better-auth/oauth2";
import { nextCookies } from "better-auth/next-js";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { cache } from "react";
import { toAccess } from "./permissions";
import { avatarUrl, saveAvatars } from "./discord/avatar";
import { afterLogin } from "./discord/sync";

/**
 * Login (Phase C): Better Auth + sirf Discord, data D1 mein (migration 0008_auth.sql).
 *
 * Config env se aata hai, process.env se nahi: OpenNext `.env*` files ko Worker bundle mein compile kar
 * deta hai, isliye secrets `.dev.vars` (local) aur `wrangler secret put` (Cloudflare) mein rehte hain.
 * Isi wajah se auth ek function hai: env request ke waqt milta hai. Ek Worker isolate mein env nahi
 * badalta, toh instance ek baar banta hai.
 */
function createAuth(env: CloudflareEnv) {
  /**
   * Discord D2: login ke baad server join (member ne "join" chuna tha toh token mein guilds.join hota hai) + roles.
   * Jawab ke baad chalta hai (waitUntil), login ko rokta nahi. Token yahin decrypt, D1 mein encrypted hi rehta hai.
   */
  async function discordAfterLogin(userId: string, context: Parameters<typeof decryptOAuthToken>[1] | undefined) {
    try {
      const acc = await env.DB.prepare("SELECT access_token AS token FROM accounts WHERE user_id = ?1 AND provider_id = 'discord'").bind(userId).first<{ token: string | null }>();
      const token = acc?.token && context ? await decryptOAuthToken(acc.token, context) : null;
      const { ctx } = await getCloudflareContext({ async: true });
      ctx.waitUntil(afterLogin(env, userId, token).catch((e) => console.error("[discord] after login", e)));
    } catch (e) {
      console.error("[discord] after login", e);
    }
  }

  const ownerIds = env.OWNER_DISCORD_IDS.split(",").map((s) => s.trim()).filter(Boolean);

  return betterAuth({
    appName: "L4PACKS",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: env.DB,
    telemetry: { enabled: false },
    // Login fail / cancel / banned → /account?error=… (login card wahan wajah batata hai)
    onAPIError: { errorURL: `${env.BETTER_AUTH_URL}/account` },

    socialProviders: {
      discord: {
        clientId: env.DISCORD_CLIENT_ID,
        clientSecret: env.DISCORD_CLIENT_SECRET,
        // Better Auth photo sirf pehle login pe save karta hai. Uska "overrideUserInfoOnSignIn" naam aur email bhi badal deta (naam
        // purane uploads ke credit mein hai), isliye har login pe sirf photo yahan. Fail ho toh login nahi rukta
        mapProfileToUser: async (profile) => {
          await saveAvatars(env.DB, [[profile.id, avatarUrl(profile)]]).catch((e) => console.error("[auth] photo", e));
          return {};
        },
      },
    },

    // Table / column naam hamare snake_case style mein (0008_auth.sql)
    user: {
      modelName: "users",
      fields: { emailVerified: "email_verified", createdAt: "created_at", updatedAt: "updated_at" },
      additionalFields: {
        // input: false = browser se koi khud ko owner nahi bana sakta
        role: { type: "string", required: false, defaultValue: "user", input: false },
        permissions: { type: "string", required: false, defaultValue: "[]", input: false },
        status: { type: "string", required: false, defaultValue: "active", input: false },
        suspendedUntil: { type: "string", required: false, fieldName: "suspended_until", input: false },
        // Creator ka public naam (Account → Settings), uska form alag route se save hota hai
        displayName: { type: "string", required: false, fieldName: "display_name", input: false },
      },
    },
    session: {
      modelName: "sessions",
      fields: {
        userId: "user_id",
        expiresAt: "expires_at",
        ipAddress: "ip_address",
        userAgent: "user_agent",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
      expiresIn: 60 * 60 * 24 * 30, // 30 din login rehta hai
      updateAge: 60 * 60 * 24, // din mein ek baar session aage badhta hai
      // cookieCache jaan-boojh ke band (15 Dec): role / suspend badalne pe browser 5 min purana role dikhata tha.
      // Kharcha: get-session pe ek chhoti D1 query. Live pe jawab session-fast.ts deta hai: fields / expiresIn /
      // updateAge yahan badlo toh wahan bhi.
    },
    account: {
      modelName: "accounts",
      fields: {
        userId: "user_id",
        accountId: "account_id",
        providerId: "provider_id",
        accessToken: "access_token",
        refreshToken: "refresh_token",
        idToken: "id_token",
        accessTokenExpiresAt: "access_token_expires_at",
        refreshTokenExpiresAt: "refresh_token_expires_at",
        createdAt: "created_at",
        updatedAt: "updated_at",
      },
      // Discord tokens D1 mein encrypt hokar (baad mein Discord server roles ke kaam aayenge)
      encryptOAuthTokens: true,
    },
    verification: {
      modelName: "verifications",
      fields: { expiresAt: "expires_at", createdAt: "created_at", updatedAt: "updated_at" },
    },

    databaseHooks: {
      session: {
        create: {
          // Banned account ka login yahin rukta hai (suspended login kar sakta hai, dekho permissions.ts)
          before: async (session) => {
            const user = await env.DB.prepare("SELECT status FROM users WHERE id = ?1").bind(session.userId).first<{ status: string }>();
            if (user?.status === "banned") throw new APIError("FORBIDDEN", { code: "BANNED_USER", message: "This account is banned." });
          },
          // Isi browser mein dobara login ("Confirm it's you", guard.ts): purana session hatao, warna har
          // confirm pe ek extra "device" judta jaata aur purani cookie 30 din tak chalti rehti
          after: async (session, ctx) => {
            const old = await ctx?.getSignedCookie(ctx.context.authCookies.sessionToken.name, ctx.context.secret);
            if (old && old !== session.token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?1 AND user_id = ?2").bind(old, session.userId).run();
            // "Delete my account" ke 7 din ke andar wapas aaya: delete cancel (lib/account-delete.ts)
            await env.DB.prepare("UPDATE users SET delete_after = NULL WHERE id = ?1 AND delete_after IS NOT NULL").bind(session.userId).run();
            await discordAfterLogin(session.userId, ctx?.context);
          },
        },
      },
      account: {
        create: {
          // Owner bootstrap: OWNER_DISCORD_IDS wale Discord account ka pehla login → role 'owner'
          after: async (account) => {
            if (account.providerId !== "discord" || !ownerIds.includes(account.accountId)) return;
            await env.DB.prepare("UPDATE users SET role = 'owner' WHERE id = ?1").bind(account.userId).run();
          },
        },
      },
    },

    advanced: {
      // Cloudflare asli IP is header mein deta hai (rate limit + session ke liye)
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },

    // server actions mein bhi cookie set ho sake
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;
let instance: Auth | undefined;

export async function getAuth(): Promise<Auth> {
  if (instance) return instance;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env);
  // Taiyaar hone ke baad hi share karo: Better Auth ka setup ek promise hai. Use banane wali request beech mein kat jaaye
  // (Workers ki CPU had) toh adhoora promise baaki sabka login atka deta.
  await auth.$context;
  instance = auth;
  return auth;
}

/**
 * Server pe current user, sirf dikhane ke liye.
 * Kuch karne ki permission check karni ho toh lib/guard.ts use karo.
 */
export const getSession = cache(async () => {
  const h = await headers(); // pehle, wajah lib/guard.ts mein
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: h });
  if (!session) return null;
  return { user: { ...session.user, ...toAccess(session.user) }, session: session.session };
});
