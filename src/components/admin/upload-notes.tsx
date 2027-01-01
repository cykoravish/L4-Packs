import { Info } from "lucide-react";
import { MAX_CLIPS, MIN_CLIPS, MIN_INTRO_SECONDS, MIN_INTROS, MIN_YOUTUBE_SECONDS, type ClipFormat, type PackKind } from "@/lib/pack-rules";
import { groupName, isGroupedKit, kits, type FileKit } from "@/lib/kit-rules";
import { uploadKinds } from "@/lib/upload-rules";

/**
 * Har upload form ke upar "Upload guidelines" (client, 27 Dec, §31). Chhoti lines, wahi rules jo server check karta hai.
 * Pack form mein type chunte hi sirf us type ki lines.
 */

const types = (k: keyof typeof uploadKinds) => uploadKinds[k].types.map((t) => t.toUpperCase()).join(", ");
const RIGHTS = "Only upload what you are allowed to share.";
const CREDIT = "Made by someone else? Get their permission and credit them in the details.";

function packNotes(kind: PackKind | null, format: ClipFormat | "single" | null, youtube: boolean): string[] {
  if (youtube)
    return [
      "Only use a YouTube video that is yours, or that the channel allowed you to use.",
      "Add the original video file. L4 doesn't download from YouTube.",
      kind === "scenepack" ? `The part you use must be at least ${MIN_YOUTUBE_SECONDS} seconds long.` : `At least ${MIN_CLIPS} clips in the video. Type the real clip count.`,
      "The video needs to be 1080p or higher. The channel is credited on the pack, next to your name.",
      `Files: ${types("pack-video")}. MP4 and MOV can be trimmed.`,
    ];
  if (!kind)
    return [
      `ScenePack: at least 1 minute, or ${MIN_YOUTUBE_SECONDS} seconds from a YouTube video. Intro: at least ${MIN_INTRO_SECONDS} seconds.`,
      `Clip Pack: at least ${MIN_CLIPS} clips, as separate files or in one combined video.`,
      "No watermarks, no burned-in subtitles.",
      RIGHTS,
      CREDIT,
    ];
  const files = `Files: ${types("pack-video")}. Files behind a Mega or Google Drive link are checked by the owner first.`;
  if (kind === "scenepack") return ["At least 1 minute long.", "Raw footage of the character you pick, no watermarks or burned-in subtitles.", files, RIGHTS, CREDIT];
  if (kind === "intro")
    return [
      `Every Intro is at least ${MIN_INTRO_SECONDS} seconds long.`,
      format === "separate" ? `Add ${MIN_INTROS} to ${MAX_CLIPS} intro files. Editors pick the ones they want, or take them all as a ZIP.` : format === "combined" ? "Several intros in one video. Type how many, it is checked during the review." : "One intro, several as separate files, or several in one video.",
      "Choose Raw, Upscaled or Interpolated honestly.",
      files,
      RIGHTS,
      CREDIT,
    ];
  if (format === "separate") return [`At least ${MIN_CLIPS} different clips in the pack, up to ${MAX_CLIPS}.`, "Clips are numbered by file name.", files, RIGHTS, CREDIT];
  if (format === "combined") return [`At least ${MIN_CLIPS} clips in the video.`, "Type the real clip count. It is checked during the review.", files, RIGHTS, CREDIT];
  return [`At least ${MIN_CLIPS} clips, as separate files or in one combined video.`, "Choose Raw, Upscaled or Interpolated honestly.", files, RIGHTS, CREDIT];
}

const kitNotes: Record<FileKit | "tutorial", string[]> = {
  music: ["Any length works.", "Check the song, artist and cover we read from the file."],
  sfx: ["Any length works, short sounds too.", "Pick the right folder and give every sound a clear name."],
  "voice-line": ["Any length works.", "One line per file, clean, with no music under it."],
  picture: ["Original quality, no watermarks.", "Pick the category that fits best."],
  overlay: ["An image or a video, any length.", "Say if the background is transparent."],
  tutorial: ["Link one public YouTube video.", "Set the app, topic and level yourself, so editors find it with the filters."],
};

export function PackNotes({ kind, format, youtube }: { kind: PackKind | null; format: ClipFormat | "single" | null; youtube: boolean }) {
  return <Notes lines={packNotes(kind, format, youtube)} />;
}
export function KitNotes({ kind, bulk }: { kind: FileKit | "tutorial"; bulk: boolean }) {
  const tutorial = kind === "tutorial";
  return (
    <Notes
      lines={[...kitNotes[kind], ...(bulk && kind !== "tutorial" && isGroupedKit(kind) ? [`Have them sorted in folders? Drop the whole folder, every sub-folder goes to the ${groupName[kind].toLowerCase()} with the same name.`] : []), ...(tutorial ? [] : [`Files: ${types(kind)}.`, bulk ? `Add as many ${kits[kind].many} as you like.` : `One ${kits[kind].one} at a time.`]), tutorial ? "Credit goes to the YouTube channel." : RIGHTS]}
    />
  );
}

function Notes({ lines }: { lines: string[] }) {
  return (
    <section aria-label="Upload guidelines" className="mb-4 rounded-2xl border border-accent-400/20 bg-accent-400/[0.05] p-4">
      <h2 className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
        <Info className="size-4 text-accent-300" /> Upload guidelines
      </h2>
      <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-[12.5px] leading-snug text-white/65 md:grid-cols-2">
        {lines.map((l) => (
          <li key={l} className="flex gap-2">
            <span aria-hidden className="mt-[7px] size-1 shrink-0 rounded-full bg-accent-400" />
            {l}
          </li>
        ))}
      </ul>
    </section>
  );
}
