import type { PickedImage } from "./image-tools";

/** Sabse badi thumbnail jo is video ki hai. Na ho toh YouTube 120px ki khaali image deta hai. */
export function bestThumb(id: string): Promise<PickedImage> {
  const url = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  return new Promise((done) => {
    const img = new Image();
    const end = (ok: boolean) => done({ kind: "remote", url: ok ? url : `https://i.ytimg.com/vi/${id}/hqdefault.jpg` });
    img.onload = () => end(img.naturalWidth > 200);
    img.onerror = () => end(false);
    img.referrerPolicy = "no-referrer";
    img.src = url;
  });
}
export const isYoutubeThumb = (i: PickedImage) => i?.kind === "remote" && i.url.startsWith("https://i.ytimg.com/");
