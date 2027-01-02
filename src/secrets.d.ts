// Secrets Cloudflare mein hain, wrangler.jsonc mein nahi, isliye `npm run cf-typegen` unhe sirf .dev.vars se jaanta hai.
// Yahan naam likhne se naye computer pe bhi (bina .dev.vars) type check aur build chalte hain.
interface CloudflareEnv {
  BETTER_AUTH_SECRET: string;
  DISCORD_CLIENT_SECRET: string;
  DISCORD_BOT_TOKEN: string;
}
