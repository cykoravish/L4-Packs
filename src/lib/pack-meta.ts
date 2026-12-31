import { typeLabel, type ClipProcessing, type Pack } from "@/lib/catalog";
import { countOf, formatGb } from "./utils";

// Pack ki info ke labels, ek hi jagah (client spec 10 Dec: docs/pack-system-spec.md).
// Scenepack aur clip pack alag info dikhate hain, isliye har component yahin se label le.

const processingLabels: Record<ClipProcessing, string> = {
  raw: "Raw",
  upscaled: "Upscaled",
  interpolated: "Interpolated",
  "upscaled-interpolated": "Upscaled + interpolated",
};

/** Clip pack ki processing ka chhota naam (tags / tiles ke liye) */
const processingShort: Record<ClipProcessing, string> = {
  raw: "Raw",
  upscaled: "Upscaled",
  interpolated: "Interp",
  "upscaled-interpolated": "Upscaled + interp",
};

export const processingLabel = (p: Pick<Pack, "processing">, short = false) =>
  p.processing ? (short ? processingShort : processingLabels)[p.processing] : undefined;

/** Scenepack ka type: "Normal", "Parallel", ya uploader ka likha naam */
export function scenepackTypeLabel(p: Pick<Pack, "scenepackType" | "customType">) {
  if (p.scenepackType === "custom") return p.customType || "Custom";
  if (p.scenepackType === "parallel") return "Parallel";
  return "Normal";
}

/** "ScenePack", "Parallel ScenePack", "Fight scenes ScenePack", "Clip Pack", "Intro" */
export function packKindLabel(p: Pick<Pack, "type" | "scenepackType" | "customType">) {
  return p.type === "scenepack" && p.scenepackType && p.scenepackType !== "normal" ? `${scenepackTypeLabel(p)} ScenePack` : typeLabel[p.type];
}

/** "Captain America - ScenePack": uploader ne naam na likha ho toh (client, 27 Dec) */
export const autoTitle = (character: string, p: Pick<Pack, "type" | "scenepackType" | "customType">) => `${character} - ${packKindLabel(p)}`;

/** "clip", intros mein "intro" */
export const clipNoun = (p: Pick<Pack, "type">) => (p.type === "intro" ? "intro" : "clip");

/**
 * Alag-alag clip files wala pack: sirf isi mein clip library milti hai (select, ek clip, ZIP).
 * Mega / Drive link packs mein library nahi hoti (client spec §4).
 */
export const hasClipLibrary = (p: Pick<Pack, "type" | "format" | "host">) =>
  p.type !== "scenepack" && p.format === "separate" && p.host === "r2";

/** Google / link preview ka text jab uploader ne description na likha ho */
export function describePack(p: Pack, title: string) {
  const from = `${title}${p.season ? ` ${p.season}` : ""}`;
  const details = [p.quality, p.fps ? `${p.fps} fps` : "", clipsLabel(p), p.sizeGb ? formatGb(p.sizeGb) : ""].filter(Boolean).join(", ");
  return `${p.character} ${packKindLabel(p)} from ${from}: ${details}. Preview it and download it free on L4PACKS.`;
}

/** Clips ka chhota text: "24 clips" / "24 separate clips" / "3 intros". Scenepack aur akele intro pe kuch nahi */
export function clipsLabel(p: Pick<Pack, "type" | "clips" | "format">) {
  if (!p.clips) return undefined;
  return countOf(p.clips, `${p.format === "separate" ? "separate " : ""}${clipNoun(p)}`);
}

/**
 * Preview popup / pack page ki spec tiles. Scenepack: Type + koi clip count nahi.
 * Clip pack (aur kai intros): Clips + Processing. Akela intro: Processing + Downloads.
 */
export function packSpecs(p: Pack, opts: { downloads: string }): [label: string, value: string][] {
  const tail: [string, string][] = [
    ["Quality", p.quality],
    ["FPS", p.fps ? `${p.fps}` : "—"],
    ["Length", p.duration],
    ["Size", formatGb(p.sizeGb)],
  ];
  if (p.type === "scenepack") return [["Type", scenepackTypeLabel(p)], ...tail, ["Downloads", opts.downloads]];
  return [
    ...(p.format ? ([[p.type === "intro" ? "Intros" : "Clips", `${p.clips ?? 0}`]] as [string, string][]) : []),
    ["Processing", processingLabel(p, true) ?? "Raw"],
    ...tail,
    ...(!p.format ? ([["Downloads", opts.downloads]] as [string, string][]) : []),
  ];
}
