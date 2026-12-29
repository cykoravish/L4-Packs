import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { kitPages } from "@/lib/kit-pages";
import { getKit } from "@/db/queries/site";
import { KitHeader } from "@/components/site/kit";
import { PictureGallery } from "@/components/site/picture-gallery";

const resource = kitPages.find((k) => k.id === "overlays")!;

export const metadata: Metadata = pageMeta({
  title: "Overlays for edits",
  description: resource.description,
  path: "/overlays",
});

export const revalidate = 21600;

// Creator kit → Overlays (client §10, 27 Dec): Pictures wali gallery, filters: category, format, transparent
export default async function Page() {
  const { overlays, groups } = await getKit();
  const used = new Set(overlays.map((o) => o.group)).size;
  return (
    <div className="pt-14">
      <KitHeader
        active="overlays"
        title="Overlays"
        text={resource.description}
        stats={[
          { value: overlays.length, label: overlays.length === 1 ? "overlay" : "overlays" },
          { value: used, label: used === 1 ? "category" : "categories" },
        ]}
      />
      <div className="shell mt-10">
        <PictureGallery kind="overlay" pictures={overlays} groups={groups.overlay} />
      </div>
    </div>
  );
}
