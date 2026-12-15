import "server-only";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { expireCookie } from "better-auth/cookies";
import { nextCookies } from "better-auth/next-js";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { cache } from "react";
import { toAccess } from "./permissions";

/**
 * Login (Phase C): Better Auth + sirf Discord, data D1 mein (migration 0008_auth.sql).
 *
 * Config env se aata hai, process.env se nahi: OpenNext `.env*` files ko Worker bundle mein compile kar
 * deta hai, isliye secrets `.dev.vars` (local) aur `wrangler secret put` (Cloudflare) mein rehte hain.
 * Isi wajah se auth ek function hai: env request ke waqt milta hai. Ek Worker isolate mein env nahi
 * badalta, toh instance ek baar banta hai.
 */
function createAuth(env: CloudflareEnv) {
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
      discord: { clientId: env.DISCORD_CLIENT_ID, clientSecret: env.DISCORD_CLIENT_SECRET },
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
      // 5 min tak session cookie se hi padh lo, har page pe D1 query nahi
      cookieCache: { enabled: true, maxAge: 5 * 60 },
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
            if (!old || old === session.token) return;
            await env.DB.prepare("DELETE FROM sessions WHERE token = ?1 AND user_id = ?2").bind(old, session.userId).run();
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

    hooks: {
      // Login ke turant baad 5 min wali cookie copy hatao: woh owner bootstrap (upar) se pehle ki hoti hai,
      // toh owner ko pehle login pe "Admin Panel" nahi dikhta tha. Agla get-session D1 se taaza role laata hai.
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path.startsWith("/callback/")) expireCookie(ctx, ctx.context.authCookies.sessionData);
      }),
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
  instance = createAuth(env);
  return instance;
}

/**
 * Server pe current user, sirf dikhane ke liye (cookie cache: 5 min tak purana ho sakta hai).
 * Kuch karne ki permission check karni ho toh lib/guard.ts use karo.
 */
export const getSession = cache(async () => {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  return { user: { ...session.user, ...toAccess(session.user) }, session: session.session };
});
