import type { OriginInput, Quality } from "./pack-rules";

// Site ke page se hi chhota edit (client, 27 Dec §06): server aur dialog dono ke types

export type QuickTitle = {
  title: string;
  /** "" = koi status nahi */
  tag: string;
  year: number | null;
  description: string;
  genres: string[];
  poster: string | null;
  backdrop: string | null;
};
export type QuickPack = {
  title: string;
  description: string;
  season: string;
  quality: Quality;
  fps: number | null;
  audio: "sub" | "dub" | null;
  credit: string;
  thumb: string;
  origin: OriginInput | null;
};
/** Form bharne ke liye. `approval`: save karte hi pack site se hat ke owner ke paas jaayega */
export type QuickData =
  | { kind: "title"; values: QuickTitle; people: boolean; full: string }
  | { kind: "pack"; values: QuickPack; version: string; label: string; autoTitle: string; fpsOptions: number[]; /** Clipper wala pack: credit channel ka hai, source credit nahi */ fromYoutube: boolean; anime: boolean; owner: boolean; approval: boolean; full: string | null };
