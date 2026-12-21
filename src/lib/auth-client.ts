"use client";

import { createAuthClient } from "better-auth/react";

// Browser wala auth: login button, user menu. Same origin hai, toh baseURL ki zarurat nahi.
export const authClient = createAuthClient();

// Discord D2: login ke saath L4Packs server join. Admin ne chalu kiya ho (SiteDataProvider batata hai) aur member ne
// tick na hataya ho, tab Discord se "guilds.join" maangte hain. Discord apni screen pe "Join servers for you" dikhata hai.
let joinOffered = false;
const JOIN_PREF = "l4-discord-join";

export const setDiscordJoinOffered = (on: boolean) => {
  joinOffered = on;
};
export const discordJoinOffered = () => joinOffered;

/** Member ki pasand (browser mein yaad): default haan */
export function wantsDiscordJoin() {
  try {
    return localStorage.getItem(JOIN_PREF) !== "0";
  } catch {
    return true;
  }
}

export function setWantsDiscordJoin(on: boolean) {
  try {
    localStorage.setItem(JOIN_PREF, on ? "1" : "0");
  } catch {}
}

/** Discord se login, phir wapas isi page pe (ya `callbackURL` pe). `join`: server join zaroor maango (account settings ka button) */
export function signInWithDiscord(callbackURL = window.location.pathname + window.location.search, opts: { join?: boolean } = {}) {
  const join = opts.join ?? (joinOffered && wantsDiscordJoin());
  return authClient.signIn.social({
    provider: "discord",
    callbackURL,
    ...(join && { scopes: ["guilds.join"] }),
  });
}
