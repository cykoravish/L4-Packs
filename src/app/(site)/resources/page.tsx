import type { Metadata } from "next";
import { AudioCards } from "@/components/site/audio-card";
import { CfHeading } from "@/components/site/cf";
import { FolderTile } from "@/components/site/folder-tile";
import { KitHeader } from "@/components/site/kit";
import { KitCard } from "@/components/site/library-card";
import { PictureGallery } from "@/components/site/picture-gallery";
import { TutorialGrid } from "@/components/site/tutorial-grid";
import { getCatalog, getKit } from "@/db/queries/site";
import { byUse, sfxFolders, type KitAudio } from "@/lib/kit-pages";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Creator Kit: music, SFX, voice lines, pictures, overlays, tutorials",
  description: "Everything your edit needs besides the clips: music, sound effects, voice lines, pictures, overlays and tutorials. All free.",
  path: "/resources",
});

export const revalidate = 21600;

// Creator Kit ka hub (client, 27 Dec): chhota heading → 6 kits ke cards → har kit ki chhoti jhalak "View all" ke saath
export default async function ResourcesPage() {
  const [{ kits }, kit] = await Promise.all([getCatalog(), getKit()]);
  const folders = sfxFolders(kit).filter((f) => f.count);
  const audio = [
    { kind: "music" as const, items: kit.music, title: "Popular music", text: "The tracks editors download the most.", href: "/music", link: "All music" },
    { kind: "voice-line" as const, items: kit.voice, title: "Voice lines", text: "Clean lines, no music under them.", href: "/voice-lines", link: "All voice lines" },
  ].filter((a) => a.items.length > 0);
  const cards = (items: KitAudio[], kind: "music" | "voice-line") => byUse(items).slice(0, 4).map((item) => ({ item, kit: kind }));

  return (
    <div className="pt-14">
      <KitHeader active="all" title="Creator Kit" text="Everything your edit needs besides the clips. All free." />

      <div className="shell mt-6 space-y-16">
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
          {kits.map((k) => (
            <li key={k.id}>
              <KitCard k={k} />
            </li>
          ))}
        </ul>

        {audio.map((a) => (
          <section key={a.kind}>
            <CfHeading title={a.title} text={a.text} href={a.href} linkLabel={a.link} />
            <AudioCards className="mt-6 sm:grid-cols-2 2xl:grid-cols-4" picks={cards(a.items, a.kind)} />
          </section>
        ))}

        {folders.length > 0 && (
          <section>
            <CfHeading title="SFX folders" text="Sorted, so you find the right hit fast." href="/sfx" linkLabel="All SFX" />
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
              {folders.slice(0, 6).map((f) => (
                <li key={f.id}>
                  <FolderTile f={f} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {([["picture", kit.pictures, "Pictures", "Stills, wallpapers and renders.", "/pictures"], ["overlay", kit.overlays, "Overlays", "Lay them over your clips.", "/overlays"]] as const).map(
          ([kind, list, title, text, href]) =>
            list.length > 0 && (
              <section key={kind}>
                <CfHeading title={title} text={text} href={href} linkLabel={`All ${title.toLowerCase()}`} />
                <div className="mt-6">
                  <PictureGallery kind={kind} pictures={list} limit={6} />
                </div>
              </section>
            ),
        )}

        {kit.tutorials.length > 0 && (
          <section>
            <CfHeading title="New tutorials" text="Level up your edits, one video at a time." href="/tutorials" linkLabel="All tutorials" />
            <div className="mt-6">
              <TutorialGrid tutorials={kit.tutorials} limit={4} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
