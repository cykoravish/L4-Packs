// Staging site pe deploy: npm run deploy:staging
// NEXT_PUBLIC_STAGING build ke waqt code mein likh jaata hai ("STAGING" label + noindex), isliye build alag hai.
// `--env staging` = wrangler.jsonc ka env.staging: apna Worker, D1 aur R2. Live site ko haath nahi lagta.
import { execSync } from "node:child_process";

const run = (cmd) => execSync(cmd, { stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_STAGING: "1", NEXT_PUBLIC_UPLOADS_URL: "/media" } });

run("npx opennextjs-cloudflare build --env staging");
run("node scripts/patch-worker.mjs");
run("npx opennextjs-cloudflare deploy --env staging");
run("node scripts/refresh-catalog.mjs --env staging");
