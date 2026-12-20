/**
 * Pack requests ke rules (Phase 6), browser + server dono. Asli rok: db/queries/requests.ts.
 * Client (14 Dec): requests statuses ke saath, ek member ek vote (website + Discord shared), Premium + boosters ki
 * priority requests. Kaun manage kare: `request.manage` permission (owner decide karta hai).
 */

export type RequestStatus = "open" | "in-progress" | "done" | "rejected";
export type RequestKind = "either" | "scenepack" | "clippack";

export const requestKinds: [RequestKind, string][] = [
  ["either", "Either"],
  ["scenepack", "Scenepack"],
  ["clippack", "Clip pack"],
];
export const isRequestKind = (v: unknown): v is RequestKind => requestKinds.some(([k]) => k === v);

export const requestStatuses: [RequestStatus, string][] = [
  ["open", "Queued"],
  ["in-progress", "Cutting now"],
  ["done", "Done"],
  ["rejected", "Rejected"],
];
export const isRequestStatus = (v: unknown): v is RequestStatus => requestStatuses.some(([s]) => s === v);
export const statusLabel = Object.fromEntries(requestStatuses) as Record<RequestStatus, string>;

export const REQUEST_TITLE_MAX = 80;
export const REQUEST_SOURCE_MAX = 100;
export const REQUEST_DETAILS_MAX = 300;
/** Ek member 24 ghante mein itni requests (spam se queue na bhare) */
export const REQUESTS_PER_DAY = 5;
/** "Just dropped" lane mein itne din purani done requests */
export const DONE_DAYS = 30;

/** Same request pehchaanne ke liye: case, extra spaces aur chinh hata ke */
export const requestKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Admin "done" pe pack: "123", "/pack/123" ya poora link → 123 */
export function packIdFrom(v: string): number | null {
  const m = /(?:^|\/pack\/)(\d{1,9})(?:[/?#].*)?$/.exec(v.trim());
  return m ? Number(m[1]) : null;
}
