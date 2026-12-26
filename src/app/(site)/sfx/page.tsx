import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { kitPages } from "@/lib/kit-pages";
import { getKit } from "@/db/queries/site";
import { KitHeader } from "@/components/site/kit";
import { SfxBrowser } from "@/components/site/audio-kit";

const resource = kitPages.find((k) => k.id === "sfx")!;

export const metadata: Metadata = pageMeta({
  title: "Sound effects (SFX)",
  description: resource.description,
  path: "/sfx",
});

// ISR: admin change pe "catalog" tag turant naya karta hai
export const revalidate = 21600;

// Creator kit → SFX (naya design, 12 Dec): folder chips, sounds folder-wise groups mein
export default async function Page() {
  const kit = await getKit();
  return (
    <div className="pt-14">
      <KitHeader
        active="sfx"
        title="Sound effects"
        text={resource.description}
        stats={[
          { value: kit.sfx.length, label: kit.sfx.length === 1 ? "sound" : "sounds" },
          { value: new Set(kit.sfx.map((s) => s.group)).size, label: new Set(kit.sfx.map((s) => s.group)).size === 1 ? "folder" : "folders" },
        ]}
      />
      <div className="shell mt-10">
        <SfxBrowser items={kit.sfx} groups={kit.groups.sfx} />
      </div>
    </div>
  );
}
