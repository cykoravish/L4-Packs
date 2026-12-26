import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, Users } from "lucide-react";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { PageHeader } from "@/components/site/page-header";
import { CreatorDirectory } from "@/components/site/creator-directory";
import { getCatalog } from "@/db/queries/site";
import { pageMeta } from "@/lib/seo";
import { formatCount } from "@/lib/utils";

export const metadata: Metadata = pageMeta({
  title: "Creators",
  description: "The people cutting L4PACKS scenepacks and clip packs. See every creator's packs and downloads.",
  path: "/creators",
});

export const revalidate = 21600;

/** /creators (12 Dec, client point 5): simple aur compact, sirf card ki 6 cheezein. Jinhone kuch publish kiya, wahi */
export default async function CreatorsPage() {
  const { creators } = await getCatalog();
  const downloads = creators.reduce((n, t) => n + t.downloads, 0);

  // "Creator bano" card: lg+ pe header ki right side, chhoti screen pe grid ke neeche
  const apply = (
    <Link
      href="/creators/apply"
      className="group block rounded-2xl border border-white/[0.08] bg-[#0c0d0e]/80 p-5 backdrop-blur-xl transition-colors hover:border-accent-400/40"
    >
      <p className="flex items-center gap-2 text-[14.5px] font-semibold">
        <BadgeCheck className="size-4 fill-accent-400 text-[#0b0c0d]" />
        Cut packs for L4
      </p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">
        Approved creators upload their own packs, get credit on every one and a profile with their download totals.
      </p>
      <span className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-accent-300">
        Apply as a creator <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );

  return (
    <div className="pt-14">
      <PageHeader
        crumb="Creators"
        icon={<Users />}
        title={
          <>
            The <span className="text-accent-300">creators</span>
          </>
        }
        text="The people cutting L4's packs. Every creator here is approved and verified by L4."
        stats={[
          { value: creators.length, label: "creators" },
          { value: formatCount(creators.reduce((n, c) => n + c.packs, 0)), label: "packs" },
          { value: formatCount(downloads), label: "downloads" },
        ]}
        aside={apply}
      />
      <div className="mt-10">
        <CreatorDirectory creators={creators} />
      </div>
      <div className="shell mt-8 lg:hidden">{apply}</div>
    </div>
  );
}
