/** Picture ki asli size aur list ke liye chhota preview (50 badi photos seedhi dikhane se page atak jaata) */
export type PictureProbe = { width: number; height: number; preview: string } | null;

async function read(file: File): Promise<PictureProbe> {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return null;
  const { width, height } = img;
  const c = document.createElement("canvas");
  c.width = Math.min(240, width);
  c.height = Math.max(1, Math.round((height * c.width) / width));
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return { width, height, preview: c.toDataURL("image/jpeg", 0.75) };
}

let line: Promise<unknown> = Promise.resolve();
const cache = new WeakMap<File, Promise<PictureProbe>>();
export function probePicture(file: File): Promise<PictureProbe> {
  const old = cache.get(file);
  if (old) return old;
  const job = line.then(() => read(file));
  line = job;
  cache.set(file, job);
  return job;
}
