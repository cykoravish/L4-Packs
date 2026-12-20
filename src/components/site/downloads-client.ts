"use client";


import type { GatewaySponsor } from "@/lib/promo-rules";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { AccountData } from "@/lib/account-data";
import { authClient, signInWithDiscord } from "@/lib/auth-client";
import { useSiteData } from "./site-data";

/**
 * Browser mein downloads ka state (Phase 5): free meter, saved packs, account history, kit download.
 * Pages static hain, isliye yeh sab login ke baad browser khud laata hai. Ek hi baar fetch, sab components share karte.
 */

export type Meter = { premium: boolean; owner: boolean; unlimited: boolean; blocked: boolean; used: number; limit: number; period: "day" | "week" | "month"; resetAt: string };

/* ---------------- Chhota store ---------------- */

function store<T>(load: () => Promise<T>) {
  let value: T | undefined;
  let loading: Promise<void> | null = null;
  const subs = new Set<() => void>();
  const emit = () => subs.forEach((f) => f());
  const refresh = () => {
    loading = load()
      .then((v) => {
        value = v;
        emit();
      })
      .catch(() => {})
      .finally(() => {
        loading = null;
      });
    return loading;
  };
  return {
    get: () => value,
    set(v: T) {
      value = v;
      emit();
    },
    refresh,
    /** Taaza laao, par ek saath kai components bulaayein toh ek hi request */
    fresh: () => loading ?? refresh(),
    ensure: () => (value === undefined && !loading ? refresh() : loading),
    subscribe(f: () => void) {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}

const getJson = async <T>(url: string): Promise<T> => {
  const r = await fetch(url, { cache: "no-store", credentials: "same-origin" });
  return (await r.json()) as T;
};

/* ---------------- Free meter ---------------- */

const meterStore = store(async () => (await getJson<{ meter: Meter | null }>("/api/download/meter")).meter);

/**
 * Login ho toh meter (null = abhi aa raha / guest). `enabled`: session pata chalne ke baad hi fetch.
 * Har baar dikhne pe taaza (menu khula, account page, tab pe wapas aaye): doosre tab ka download ya raat ka refill
 * purani ginti na dikhaye. Pehle sirf page load pe ek baar aata tha (client, 19 Dec: "counting galat lagti hai").
 */
export function useMeter(enabled: boolean) {
  const meter = useSyncExternalStore(meterStore.subscribe, meterStore.get, () => undefined);
  useEffect(() => {
    if (!enabled) return;
    meterStore.fresh();
    const onVis = () => document.visibilityState === "visible" && meterStore.fresh();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [enabled]);
  return enabled ? (meter ?? null) : null;
}
/** Download / limit badalne ke baad (download page naya meter deta hai) */
export const setMeter = (m: Meter) => meterStore.set(m);

/* ---------------- Saved packs (dil) ---------------- */

const savedStore = store(async () => (await getJson<{ ids: number[] | null }>("/api/saved")).ids);

export function useSavedIds(enabled: boolean) {
  const ids = useSyncExternalStore(savedStore.subscribe, savedStore.get, () => undefined);
  useEffect(() => {
    if (enabled) savedStore.ensure();
  }, [enabled]);
  return ids ?? null;
}

/** Turant dil bhar do, server fail ho toh wapas. Guest ko Discord login. */
export async function toggleSaved(packId: number, loggedIn: boolean): Promise<string | null> {
  if (!loggedIn) {
    signInWithDiscord();
    return null;
  }
  const before = savedStore.get() ?? [];
  const saved = !before.includes(packId);
  savedStore.set(saved ? [packId, ...before] : before.filter((id) => id !== packId));
  try {
    const r = await fetch("/api/saved", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pack: packId, saved }) });
    const body = (await r.json()) as { ok: boolean; message?: string };
    if (!body.ok) throw new Error(body.message);
    accountStore.refresh();
    return null;
  } catch (e) {
    savedStore.set(before);
    return (e as Error).message || "Couldn't save it. Try again.";
  }
}

/* ---------------- Account history ---------------- */

const accountStore = store(async () => getJson<AccountData>("/api/account/downloads"));

export function useAccountData(enabled: boolean) {
  const data = useSyncExternalStore(accountStore.subscribe, accountStore.get, () => undefined);
  useEffect(() => {
    if (enabled) accountStore.refresh();
  }, [enabled]);
  return data ?? null;
}

/* ---------------- Download request (download page + kit) ---------------- */

export type DownloadAnswer =
  | { ok: true; url: string; external: boolean; meter: Meter; pass?: undefined }
  | { ok: true; pass: string; wait: number; sponsor: GatewaySponsor | null; meter: Meter; url?: undefined }
  | { ok: false; code: string; message: string; meter?: Meter; page?: string };

export async function askDownload(body: Record<string, unknown>): Promise<DownloadAnswer> {
  try {
    const r = await fetch("/api/download", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const answer = (await r.json()) as DownloadAnswer;
    if (answer.meter) setMeter(answer.meter);
    return answer;
  } catch {
    return { ok: false, code: "network", message: "Couldn't reach L4. Check your connection and try again." };
  }
}

/** File browser khud download karta hai (attachment), page wahi rehta hai. Mega / Drive naye tab mein. */
export function startFile(url: string, external: boolean) {
  if (external) {
    // "noopener" flag ke saath window.open hamesha null deta hai, isliye opener haath se hatao.
    // Popup blocker ne roka (click ke baad fetch hua) toh isi tab mein.
    const w = window.open(url, "_blank");
    if (w) w.opener = null;
    else window.location.assign(url);
    return;
  }
  window.location.assign(url);
  // History mein naya download dikhe
  window.setTimeout(() => accountStore.refresh(), 1500);
}

/** Kit file (music / SFX / voice line / picture): login, ginti, file. Gateway nahi. */
export async function downloadKit(id: number, loggedIn: boolean): Promise<string | null> {
  if (!loggedIn) {
    signInWithDiscord();
    return null;
  }
  const a = await askDownload({ action: "kit", id });
  // Admin ne is kit type pe gateway lagaya hai: download page (sponsor + countdown)
  if (!a.ok && a.code === "gateway" && a.page) {
    window.location.href = a.page;
    return null;
  }
  if (!a.ok) return a.message;
  if (a.url) startFile(a.url, a.external);
  return null;
}

/** Account pages ke liye: meter aane tak admin ki limit dikhao (bache = "…") */
export function useMeterView(enabled: boolean) {
  const { freeLimit, freePeriod } = useSiteData().downloads;
  const meter = useMeter(enabled);
  return {
    loading: !meter,
    premium: !!meter?.premium,
    owner: !!meter?.owner,
    unlimited: !!meter?.unlimited,
    blocked: !!meter?.blocked,
    limit: meter?.limit ?? freeLimit,
    period: meter?.period ?? freePeriod,
    left: meter ? Math.max(0, meter.limit - meter.used) : null,
    resetAt: meter?.resetAt ?? null,
  };
}

/** Kit ke Download button ka state: busy → done (2 s) / galti (title mein) */
export function useKitDownload(id: string) {
  const { data: session } = authClient.useSession();
  const [state, setState] = useState<{ busy?: boolean; done?: boolean; error?: string }>({});
  useEffect(() => {
    if (!state.done && !state.error) return;
    const t = window.setTimeout(() => setState({}), state.error ? 4000 : 2000);
    return () => window.clearTimeout(t);
  }, [state]);
  const run = async () => {
    if (state.busy) return;
    if (!session) return downloadKit(Number(id), false);
    setState({ busy: true });
    const error = await downloadKit(Number(id), true);
    setState(error ? { error } : { done: true });
  };
  return { ...state, run };
}
