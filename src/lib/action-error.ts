// User ko dikhne wali galti + browser se aayi values saaf karna. Koi next / server-only import nahi:
// website (lib/guard, db/queries) aur Discord bot (worker.ts, lib/discord) dono yahi use karte hain.

/** Iska `message` user ko dikhta hai. Baaki har Error ki jagah generic line jaati hai (admin actions). */
export class ActionError extends Error {
  constructor(
    readonly code: "login-required" | "suspended" | "forbidden" | "fresh-login" | "invalid" | "duplicate",
    message: string,
  ) {
    super(message);
    this.name = "ActionError";
  }
  get status() {
    return this.code === "login-required" ? 401 : this.code === "invalid" || this.code === "duplicate" ? 400 : 403;
  }
}

export const invalid = (message: string) => new ActionError("invalid", message);

/** String hi ho, trim, lambai check */
export function text(v: unknown, name: string, max: number, required = true) {
  const t = typeof v === "string" ? v.trim().replace(/[ \t]+/g, " ") : "";
  if (required && !t) throw invalid(`${name} is missing.`);
  if (t.length > max) throw invalid(`${name} is too long (max ${max} characters).`);
  return t;
}
