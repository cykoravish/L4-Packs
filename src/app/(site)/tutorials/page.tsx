import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { kitPages } from "@/lib/kit-pages";
import { getKit } from "@/db/queries/site";
import { KitHeader } from "@/components/site/kit";
import { TutorialGrid } from "@/components/site/tutorial-grid";

const resource = kitPages.find((k) => k.id === "tutorials")!;

export const metadata: Metadata = pageMeta({
  title: "Editing tutorials",
  description: resource.description,
  path: "/tutorials",
});

// ISR: admin change pe "catalog" tag turant naya karta hai
export const revalidate = 21600;

// Creator kit → Tutorials (naya, client 5 Dec): admin YouTube links daalta hai, yahan cards + popup player
export default async function Page() {
  const kit = await getKit();
  return (
    <div className="pt-14">
      <KitHeader
        active="tutorials"
        title="Tutorials"
        text={resource.description}
        stats={[
          { value: kit.tutorials.length, label: kit.tutorials.length === 1 ? "tutorial" : "tutorials" },
          { value: new Set(kit.tutorials.map((t) => t.app)).size, label: "apps" },
          { value: "Beginner → Advanced", label: "" },
        ]}
      />
      <div className="shell mt-10">
        <TutorialGrid tutorials={kit.tutorials} topics={kit.groups.topic} />
      </div>
    </div>
  );
}
