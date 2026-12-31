// Sponsors ke shared rules (Phase 6 step 3). Site cards aur gateway sponsors do alag system (client, 19 Dec).

export type PromoKind = "site" | "gateway";
export type SitePlace = "all" | "source" | "pack";
export type SiteCardKind = "sponsor" | "banner";
export type Unlock = "video" | "timer";

export const sitePlaces: [SitePlace, string][] = [
  ["all", "Title and pack pages"],
  ["source", "Title pages only"],
  ["pack", "Pack pages only"],
];

/** Site pe dikhne wala card (cached, public) */
export type SitePromo = {
  id: number;
  kind: SiteCardKind;
  places: SitePlace;
  label: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  image: string | null;
  video: string | null;
  accent: boolean;
};

/** Gateway ka sponsor (public). `wait` server tay karta hai, yeh sirf dikhane ke liye */
export type GatewaySponsor = {
  id: number;
  label: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  image: string | null;
  video: string | null;
  unlock: Unlock;
  /** Timer wale ka apna time (NULL = gateway settings ka countdown) */
  seconds: number | null;
  videoSeconds: number | null;
  weight: number;
};

/** Sponsor video ka public link. `v` = file key ka hissa: video badle toh naya URL, edge cache purana na dikhaye */
export const PROMO_VIDEO_PATH = "/api/promo/video";
export const promoVideoUrl = (k: PromoKind, id: number, key: string) => `${PROMO_VIDEO_PATH}?k=${k}&id=${id}&v=${key.replace(/^.*\//, "").slice(0, 8)}`;

/** Kitni der rukna: video = video ki lambai (upar round), timer = apna ya settings ka */
export const sponsorWait = (s: Pick<GatewaySponsor, "unlock" | "seconds" | "videoSeconds">, countdown: number) =>
  s.unlock === "video" && s.videoSeconds ? Math.ceil(s.videoSeconds) : (s.seconds ?? countdown);

export const placesFor = (list: SitePromo[], page: "source" | "pack") => list.filter((p) => p.places === "all" || p.places === page);

/** Weight ke hisaab se ek (2 weight wala 1 wale se do guna baar). `r` = 0..1 */
export function pickWeighted<T extends { weight: number }>(list: T[], r: number): T | null {
  const total = list.reduce((n, s) => n + s.weight, 0);
  let at = r * total;
  for (const s of list) {
    at -= s.weight;
    if (at < 0) return s;
  }
  return list[list.length - 1] ?? null;
}

/** Hamare page (/premium) ya https / mailto: javascript: jaisa kuch nahi */
export const isSafeHref = (v: string) => /^\/(?![/\\])/.test(v) || /^https:\/\/[^\s]+$/i.test(v) || /^mailto:[^\s]+$/i.test(v);

export const VIDEO_MAX_SECONDS = 120;
export const TIMER_MIN = 3;
export const TIMER_MAX = 60;
export const PROMO_TEXT = { label: 24, title: 80, text: 200, cta: 30, href: 500, name: 60 } as const;
