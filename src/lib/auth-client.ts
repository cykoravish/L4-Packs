"use client";

import { createAuthClient } from "better-auth/react";

// Browser wala auth: login button, user menu. Same origin hai, toh baseURL ki zarurat nahi.
export const authClient = createAuthClient();

/** Discord se login, phir wapas isi page pe */
export function signInWithDiscord() {
  return authClient.signIn.social({
    provider: "discord",
    callbackURL: window.location.pathname + window.location.search,
  });
}
