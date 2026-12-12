import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getResource, tutorialApps } from "@/lib/mock-resources";
import { KitHeader } from "@/components/site/kit";
import { TutorialGrid } from "@/components/site/tutorial-grid";

const resource = getResource("tutorials");

export const metadata: Metadata = pageMeta({
  title: "Editing tutorials",
  description: resource.description,
  path: "/tutorials",
});

// Creator kit → Tutorials (naya, client 5 Dec): admin YouTube links daalta hai, yahan cards + popup player
export default function TutorialsPage() {
  return (
    <div className="pt-14">
      <KitHeader
        active="tutorials"
        title="Tutorials"
        text={resource.description}
        stats={[
          { value: resource.count, label: "tutorials" },
          { value: tutorialApps.length, label: "apps" },
          { value: "Beginner → Advanced", label: "" },
        ]}
      />
      <div className="shell mt-10">
        <TutorialGrid />
      </div>
    </div>
  );
}
