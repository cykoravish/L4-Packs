import { fold } from "./text-match";

// Ek hi character do baar na bane (client, 1 Jan). TMDB, AniList aur haath se likhe naam alag dhang ke hote hain.

/** "Gojo Satoru" = "Satoru Gojo", "Spiderman" = "Spider-Man", "Joker" = "The Joker" */
export function sameName(a: string, b: string) {
  const bare = (s: string) => fold(s).replace(/^the (?=.)/, "");
  const x = bare(a), y = bare(b);
  if (!x || !y) return false;
  const words = (s: string) => s.split(" ").sort().join(" ");
  return words(x) === words(y) || x.replaceAll(" ", "") === y.replaceAll(" ", "");
}

/** TMDB "Tony Stark / Iron Man" likhta hai: dono naam usi ke. Par "Salem Seven / Crow" aur "Salem Seven / Fox" do alag log hain */
export function sameCharacter(a: string, b: string) {
  if (sameName(a, b)) return true;
  if (a.includes("/") === b.includes("/")) return false;
  const [parts, one] = a.includes("/") ? [a.split("/"), b] : [b.split("/"), a];
  return parts.some((p) => sameName(p, one));
}

/** "Loki" aur "Loki Laufeyson": shayad wahi, faisla uploader ka */
export function similarCharacter(name: string, list: readonly { name: string }[]) {
  const words = (s: string) => fold(s).split(" ").filter((w) => w.length > 2);
  const mine = words(name);
  return list.find((c) => {
    const theirs = words(c.name);
    const [short, long] = mine.length < theirs.length ? [mine, theirs] : [theirs, mine];
    return short.length > 0 && short.every((w) => long.includes(w));
  });
}
