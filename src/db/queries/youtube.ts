import "server-only";
import type { Actor } from "@/lib/guard";
import { youtubeId, youtubeUrl } from "@/lib/kit-rules";
import { canUploadAnyPack } from "@/lib/permissions";
import type { YoutubeCredit } from "@/lib/pack-rules";
import { invalid } from "./clean";
import { forbidden } from "./upload-common";

/** YouTube se naam aur channel (oEmbed, API key nahi lagti). Length isme nahi aati, aur video hum kabhi YouTube se nahi lete. */
export async function readYoutube(link: unknown): Promise<YoutubeCredit> {
  const id = youtubeId(String(link ?? ""));
  if (!id) throw invalid("Paste a link to one YouTube video.");
  const res = await fetch(`https://www.youtube.com/oembed?${new URLSearchParams({ format: "json", url: youtubeUrl(id) })}`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (res?.status === 401 || res?.status === 403) throw invalid("This video can't be shown on other sites. Pick another one.");
  if (res?.status === 400 || res?.status === 404) throw invalid("YouTube can't find this video. It may be private or deleted.");
  const data = res?.ok ? ((await res.json().catch(() => null)) as { title?: unknown; author_name?: unknown; author_url?: unknown } | null) : null;
  if (typeof data?.title !== "string") throw invalid("YouTube didn't answer. Try again in a moment.");
  const url = String(data.author_url ?? "");
  return {
    id,
    title: data.title.trim().slice(0, 120),
    channel: String(data.author_name ?? "").trim().slice(0, 80),
    channelUrl: /^https:\/\/www\.youtube\.com\/[^\s"<>]{1,200}$/.test(url) ? url : null,
  };
}

/** Pack form: link daalte hi naam aur channel */
export async function lookUpYoutube(actor: Actor, link: unknown): Promise<YoutubeCredit> {
  if (!canUploadAnyPack(actor)) throw forbidden("You don't have permission to upload packs.");
  return readYoutube(link);
}
