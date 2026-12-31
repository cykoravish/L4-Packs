"use client";

import { useMemo, useSyncExternalStore } from "react";
import { MAX_START, PART_PATH, PART_SIZE, partCount, partLength, type StartFile, type StartResult, type UploadKind } from "./upload-rules";

/**
 * Browser ka uploader. React ke bahar rehta hai, isliye admin mein doosre page pe jaane se upload nahi rukta
 * (tab band / reload se rukta hai; tab wahi file dobara chuno, server bata deta hai kahan tak pahunchi thi).
 * Ek saath 3 tukde. Tukda fail ho toh thoda ruk ke wahi dobara, poori file nahi.
 */

export type UploadState = "waiting" | "uploading" | "retrying" | "paused" | "done" | "error";
export type UploadItem = {
  id: string;
  /** Server wali id (uploads table): form save karte waqt yahi jaati hai */
  uploadId: string | null;
  scope: string;
  kind: UploadKind;
  file: File;
  sent: number;
  state: UploadState;
  message: string | null;
};
type Snapshot = { items: readonly UploadItem[]; speed: number };

type Job = {
  id: string;
  scope: string;
  kind: UploadKind;
  file: File;
  state: UploadState;
  message: string | null;
  server: { id: string; token: string } | null;
  starting: boolean;
  finishing: boolean;
  done: Set<number>;
  /** Abhi ja rahe tukde, aur unke kitne bytes gaye */
  flying: Map<number, { xhr: XMLHttpRequest; sent: number }>;
  fails: number;
  waitUntil: number;
  crc: Promise<number> | null;
};

const PARALLEL = 3;
// Chhoti files mein waqt bhejne mein nahi, server ke jawab mein jaata hai: 2,500 sounds 3-3 karke aadha ghanta lete the
const PARALLEL_SMALL = 8;
const SMALL = 1_000_000;
const MAX_FAILS = 10; // ~4 min lagataar fail, phir ruk ke "Retry" dikhao
const STALL_MS = 60_000; // itni der ek byte bhi na gaya: connection mar chuka
const fingerprint = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;
const isBusy = (j: Job) => j.state === "waiting" || j.state === "uploading" || j.state === "retrying";

let jobs: Job[] = [];
let snapshot: Snapshot = { items: [], speed: 0 };
const listeners = new Set<() => void>();

/* ---------------- Screen tak khabar ---------------- */

let moved = 0; // is session mein kul bheje bytes, speed isi se
let samples: { at: number; moved: number }[] = [];
let publishTimer: ReturnType<typeof setTimeout> | null = null;

function publish() {
  // 100 clips ki progress pe har baar render na ho
  publishTimer ??= setTimeout(() => {
    publishTimer = null;
    const now = Date.now();
    samples = jobs.some(isBusy) ? [...samples.filter((s) => now - s.at < 8_000), { at: now, moved }] : [];
    const span = samples.length > 1 ? (now - samples[0].at) / 1000 : 0;
    snapshot = {
      speed: span >= 1 ? Math.max(0, moved - samples[0].moved) / span : 0,
      items: jobs.map((j) => ({
        id: j.id,
        uploadId: j.server?.id ?? null,
        scope: j.scope,
        kind: j.kind,
        file: j.file,
        state: j.state,
        message: j.message,
        sent: j.state === "done" ? j.file.size : sentBytes(j),
      })),
    };
    listeners.forEach((l) => l());
  }, 200);
}
function sentBytes(j: Job) {
  let n = 0;
  for (const p of j.done) n += partLength(j.file.size, p);
  for (const f of j.flying.values()) n += f.sent;
  return Math.min(n, j.file.size);
}

// Upload chal raha ho toh tab band karne se pehle browser poochhe
const warnOnLeave = (e: BeforeUnloadEvent) => e.preventDefault();
function set(j: Job, state: UploadState, message: string | null = null) {
  j.state = state;
  j.message = message;
  changed();
}
function changed() {
  if (jobs.some(isBusy)) window.addEventListener("beforeunload", warnOnLeave);
  else window.removeEventListener("beforeunload", warnOnLeave);
  publish();
}

/* ---------------- Engine ---------------- */

async function api<T>(body: object): Promise<{ status: number; data: (Partial<T> & { message?: string }) | null }> {
  const res = await fetch("/api/upload", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return { status: res?.status ?? 0, data: res ? ((await res.json().catch(() => null)) as Partial<T> & { message?: string }) : null };
}
const cancelOnServer = (id: string) => void api({ op: "cancel", id });

/** Server se token + kahan tak pahunchi. Naya, resume, token renew, retry: sab yahi. */
async function start(list: Job[]) {
  const todo = list.filter((j) => !j.starting);
  for (const j of todo) j.starting = true;
  for (const kind of new Set(todo.map((j) => j.kind))) {
    const same = todo.filter((j) => j.kind === kind);
    for (let i = 0; i < same.length; i += MAX_START) {
      const group = same.slice(i, i + MAX_START);
      const files: StartFile[] = group.map(({ file: f }) => ({ name: f.name, size: f.size, lastModified: f.lastModified }));
      const { status, data } = await api<{ files: StartResult[] }>({ op: "start", kind, files });
      group.forEach((j, n) => started(j, status, data?.files?.[n], data?.message));
      pump();
    }
  }
}

function started(j: Job, status: number, r: StartResult | undefined, message: string | undefined) {
  j.starting = false;
  if (!jobs.includes(j)) {
    // Jawab aane se pehle hata diya gaya
    if (r && "id" in r) cancelOnServer(r.id);
    return;
  }
  if (!r) {
    if (status === 0 || status >= 500 || status === 429) failed(j);
    else set(j, "error", status === 401 ? "You were logged out. Log in again, then retry." : (message ?? "Something went wrong. Try again."));
  } else if ("message" in r) set(j, "error", r.message);
  else {
    j.server = { id: r.id, token: r.token };
    j.done = new Set(r.parts);
    set(j, r.ready ? "done" : j.state === "waiting" ? "uploading" : j.state);
  }
}

const flyingCount = () => jobs.reduce((n, j) => n + j.flying.size, 0);

function pump() {
  let flying = flyingCount();
  for (const j of jobs) {
    const most = j.file.size < SMALL ? PARALLEL_SMALL : PARALLEL;
    if ((j.state !== "uploading" && j.state !== "retrying") || j.starting || j.finishing || j.waitUntil > Date.now()) continue;
    if (!j.server) {
      start([j]);
      continue;
    }
    const total = partCount(j.file.size);
    if (j.done.size === total) finish(j);
    for (let n = 1; n <= total; n++) {
      if (flying >= most) break;
      if (j.done.has(n) || j.flying.has(n)) continue;
      send(j, n);
      flying++;
    }
  }
}

function send(j: Job, n: number) {
  const xhr = new XMLHttpRequest(); // fetch upload ki progress nahi batata
  const flight = { xhr, sent: 0 };
  j.flying.set(n, flight);
  const single = partCount(j.file.size) === 1;
  const size = partLength(j.file.size, n);
  let stall: ReturnType<typeof setTimeout> | undefined;
  const alive = () => {
    clearTimeout(stall);
    stall = setTimeout(() => xhr.abort(), STALL_MS);
  };
  const end = (status: number) => {
    clearTimeout(stall);
    if (j.flying.get(n) !== flight) return; // pause / remove ne pehle hi hata diya
    j.flying.delete(n);
    moved += (status === 200 ? size : 0) - flight.sent;
    answered(j, status, () => {
      j.done.add(n);
      if (single) set(j, "done");
      else if (j.state === "retrying") set(j, "uploading");
      else publish();
    });
  };
  xhr.upload.onprogress = (e) => {
    if (j.flying.get(n) !== flight) return;
    const sent = Math.min(e.loaded, size);
    moved += sent - flight.sent;
    flight.sent = sent;
    alive();
    publish();
  };
  xhr.onload = () => end(xhr.status);
  xhr.onerror = xhr.onabort = () => end(0);

  const begin = (crc?: number) => {
    if (j.flying.get(n) !== flight || !j.server) return;
    xhr.open("PUT", `${PART_PATH}?part=${n}`);
    xhr.setRequestHeader("x-upload-token", j.server.token);
    if (crc !== undefined) xhr.setRequestHeader("x-crc32", String(crc));
    alive();
    xhr.send(j.file.slice((n - 1) * PART_SIZE, (n - 1) * PART_SIZE + size));
  };
  // Ek tukde ki file PUT ke saath hi poori ho jaati hai, toh crc bhi saath jaaye
  if (needsCrc(j) && single) checksum(j).then(begin, () => end(0));
  else begin();
}

async function finish(j: Job) {
  j.finishing = true;
  const crc = needsCrc(j) ? await checksum(j).catch(() => null) : null;
  const token = j.server?.token;
  const res = token
    ? await fetch(PART_PATH, { method: "POST", headers: { "x-upload-token": token, ...(crc !== null && { "x-crc32": String(crc) }) } }).catch(() => null)
    : null;
  j.finishing = false;
  if (jobs.includes(j)) answered(j, res?.status ?? 0, () => set(j, "done"));
}

/** Tukde / finish ka jawab: theek, naya token, dobara koshish, ya band */
function answered(j: Job, status: number, ok: () => void) {
  if (status === 200) {
    j.fails = 0;
    ok();
    pump();
  } else if (status === 401 || status === 409) {
    // Token purana, ya server ke paas koi tukda kam: server se phir poochho kahan tak hai
    if (++j.fails > MAX_FAILS) fail(j, "The upload stopped. Try again.");
    else start([j]);
  } else if (status === 410) {
    j.done.clear();
    fail(j, "This upload was removed from the server. Retry to start again.");
  } else if (status === 400) fail(j, "The upload stopped. Reload the page and choose the file again.");
  else failed(j);
}

function fail(j: Job, message: string) {
  stop(j);
  set(j, "error", message);
  pump(); // baaki files ruke nahi
}

/** Net / server ki dikkat: ruk ke wahi tukda dobara */
async function failed(j: Job) {
  if (!jobs.includes(j) || !isBusy(j) || j.waitUntil > Date.now()) return; // 3 tukde saath fail hon toh ek hi ginti
  j.waitUntil = Date.now() + Math.min(30_000, 1000 * 2 ** j.fails);
  j.fails++;
  // Net theek hai par file hi badal / hat gayi (drive nikaal di)?
  const readable = await j.file
    .slice(0, 1)
    .arrayBuffer()
    .then(() => true, () => false);
  if (!jobs.includes(j) || !isBusy(j)) return;
  if (!readable) return fail(j, "This file was moved or changed on your computer. Remove it and choose it again.");
  if (j.fails > MAX_FAILS) return fail(j, "The connection keeps dropping. Retry when it's back, it continues from here.");
  set(j, "retrying");
  setTimeout(pump, Math.max(0, j.waitUntil - Date.now()) + 20);
  pump();
}

function stop(j: Job, keep?: (n: number, sent: number) => boolean) {
  for (const [n, f] of [...j.flying]) {
    if (keep?.(n, f.sent)) continue;
    j.flying.delete(n);
    moved -= f.sent;
    f.xhr.abort();
  }
}

if (typeof window !== "undefined")
  window.addEventListener("online", () => {
    for (const j of jobs) if (j.state === "retrying") j.waitUntil = 0;
    pump();
  });

/* ---------------- CRC32 ---------------- */

/** Clips: ZIP banane ke liye. Kit files: wahi file dobara aaye toh pakadne ke liye. Pack video bahut badi, uska nahi. */
const needsCrc = (j: Job) => j.kind !== "pack-video";

let table: Uint32Array | null = null;
function checksum(j: Job): Promise<number> {
  j.crc ??= crc32(j.file).catch((e) => {
    j.crc = null;
    throw e;
  });
  return j.crc;
}
async function crc32(file: File) {
  table ??= Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  let c = 0xffffffff;
  for (let at = 0; at < file.size; at += PART_SIZE) {
    const b = new Uint8Array(await file.slice(at, at + PART_SIZE).arrayBuffer());
    for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/* ---------------- Page ke liye ---------------- */

export function addFiles(scope: string, kind: UploadKind, files: readonly File[]) {
  const have = new Set(jobs.filter((j) => j.scope === scope).map((j) => fingerprint(j.file)));
  const fresh: Job[] = [];
  for (const file of files) {
    if (have.has(fingerprint(file))) continue; // wahi file do baar
    have.add(fingerprint(file));
    fresh.push({
      id: crypto.randomUUID(),
      scope,
      kind,
      file,
      state: "waiting",
      message: null,
      server: null,
      starting: false,
      finishing: false,
      done: new Set(),
      flying: new Map(),
      fails: 0,
      waitUntil: 0,
      crc: null,
    });
  }
  if (!fresh.length) return;
  jobs = [...jobs, ...fresh];
  changed();
  start(fresh);
}

const pick = (ids: readonly string[]) => jobs.filter((j) => ids.includes(j.id));

export function pauseUploads(ids: readonly string[]) {
  for (const j of pick(ids)) {
    if (!isBusy(j)) continue;
    // Jo tukda aadhe se zyada ja chuka hai use poora hone do, warna pause dabate hi progress peeche chali jaati
    stop(j, (n, sent) => sent * 2 >= partLength(j.file.size, n));
    set(j, "paused");
  }
  pump(); // khaali jagah doosri file le le
}

/** Paused ya error, dono yahin se aage */
export function resumeUploads(ids: readonly string[]) {
  for (const j of pick(ids)) {
    if (j.state !== "paused" && j.state !== "error") continue;
    j.fails = 0;
    j.waitUntil = 0;
    if (j.state === "error") j.server = null; // server se naya haal lo
    set(j, "uploading");
  }
  pump();
}

/** List se hatao + server se bhi delete */
export function removeUploads(ids: readonly string[]) {
  for (const j of pick(ids)) {
    stop(j);
    if (j.server) cancelOnServer(j.server.id);
  }
  forgetUploads(ids);
}

/** Form save ho gaya: list se hatao, file server pe rahegi */
export function forgetUploads(ids: readonly string[]) {
  jobs = jobs.filter((j) => !ids.includes(j.id));
  changed();
  pump();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const empty: Snapshot = { items: [], speed: 0 };

/** `scope` = kaunsa form (jaise "new-pack"), taaki do forms ki files na milein */
export function useUploads(scope: string) {
  const all = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => empty,
  );
  return useMemo(() => ({ items: all.items.filter((i) => i.scope === scope), speed: all.speed }), [all, scope]);
}
