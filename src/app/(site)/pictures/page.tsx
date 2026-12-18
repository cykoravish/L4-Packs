import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { kitPages } from "@/lib/kit-pages";
import { getKit } from "@/db/queries/site";
import { KitHeader } from "@/components/site/kit";
import { PictureGallery } from "@/components/site/picture-gallery";

const resource = kitPages.find((k) => k.id === "pictures")!;

export const metadata: Metadata = pageMeta({
  title: "Pictures: stills & wallpapers",
  description: resource.description,
  path: "/pictures",
});

// ISR: admin change pe "catalog" tag turant naya karta hai
export const revalidate = 3600;

// Creator kit → Pictures (client ne 5 Dec ko wapas maanga; naya design 12 Dec): masonry gallery + bada view
export default async function Page() {
  const kit = await getKit();
  return (
    <div className="pt-14">
      <KitHeader
        active="pictures"
        title="Pictures"
        text={resource.description}
        stats={[
          { value: kit.pictures.length, label: kit.pictures.length === 1 ? "picture" : "pictures" },
          { value: new Set(kit.pictures.map((p) => p.category)).size, label: "categories" },
        ]}
      />
      <div className="shell mt-10">
        <PictureGallery pictures={kit.pictures} />
      </div>
    </div>
  );
}
