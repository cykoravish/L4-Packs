import type { Metadata } from "next";
import { SfxHome } from "@/components/site/audio-kit";
import { KitHeader } from "@/components/site/kit";
import { getKit } from "@/db/queries/site";
import { kitPages, sfxFolders } from "@/lib/kit-pages";
import { pageMeta } from "@/lib/seo";

const resource = kitPages.find((k) => k.id === "sfx")!;

export const metadata: Metadata = pageMeta({
  title: "Sound effects (SFX)",
  description: resource.description,
  path: "/sfx",
});

// ISR: admin change pe "catalog" tag naya karta hai
export const revalidate = 21600;

// Creator Kit → SFX (client §09, 27 Dec): rangeen folders, har folder ka apna page (/sfx/<folder>)
export default async function Page() {
  const kit = await getKit();
  const folders = sfxFolders(kit);
  return (
    <div className="pt-14">
      <KitHeader
        active="sfx"
        title="Sound effects"
        text={resource.description}
        stats={[
          { value: kit.sfx.length, label: "sounds" },
          { value: folders.filter((f) => f.count).length, label: "folders" },
        ]}
      />
      <div className="shell mt-8">
        <SfxHome items={kit.sfx} folders={folders} />
      </div>
    </div>
  );
}
