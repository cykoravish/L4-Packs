/**
 * Poora folder chunna ya drop karna (SFX, overlays, music, pictures). Browser file ke saath folder ka naam bhi deta hai: usi se
 * form jaanta hai ki file kis SFX folder / category mein jaani hai (client, 29 Dec: ek ek folder alag upload karna padta tha).
 */
const folders = new WeakMap<File, string>();
/** File jis folder mein thi (sabse andar wala), khuli file ho toh "" */
export const folderOf = (file: File) => folders.get(file) ?? "";

/** Folder mein .DS_Store, desktop.ini, cover photos bhi hoti hain: sirf is upload ke types lo */
function keep(file: File, path: string[], types: readonly string[]) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (file.name.startsWith(".") || !types.includes(ext)) return false;
  const inside = path.at(-1);
  if (inside) folders.set(file, inside);
  return true;
}

/** <input webkitdirectory> se: "SFX/Beep/beep 1.wav" */
export function fromPicker(list: FileList | null, types: readonly string[]): File[] {
  return [...(list ?? [])].filter((f) => keep(f, f.webkitRelativePath.split("/").slice(0, -1), types));
}

/** Drop mein folder ho toh uske andar ki saari files, warna null (seedhi files purane raaste se). Entries drop ke turant hi milti hain */
export function fromDrop(data: DataTransfer, types: readonly string[]): Promise<File[]> | null {
  const entries = [...data.items].flatMap((i) => i.webkitGetAsEntry?.() ?? []);
  if (!entries.some((e) => e.isDirectory)) return null;
  return (async () => {
    const out: File[] = [];
    const walk = async (entry: FileSystemEntry, path: string[]): Promise<void> => {
      if (entry.isFile) {
        const file = await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no));
        if (keep(file, path, types)) out.push(file);
        return;
      }
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      // Ek baar mein 100 hi milti hain, khaali aane tak maangte raho
      for (;;) {
        const some = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no));
        if (!some.length) break;
        for (const e of some) await walk(e, [...path, entry.name]);
      }
    };
    for (const e of entries) await walk(e, []);
    return out;
  })();
}

/** "01 - Alarm & Chimes" aur "alarm chime" ek hi folder */
export const folderKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/^\d+[\s._-]+/, "")
    .replace(/&/g, " ")
    .replace(/\b(and|sfx|sounds?|overlays?)\b/g, " ")
    .split(/[^\p{L}\p{N}]+/u)
    .map((w) => w.replace(/(?<=(sh|ch|x|ss))es$|(?<=[^s])s$/, ""))
    .filter(Boolean)
    .join(" ") || name.toLowerCase().trim();
