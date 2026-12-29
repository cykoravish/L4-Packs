import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SfxFolder } from "@/components/site/audio-kit";
import { FolderTile } from "@/components/site/folder-tile";
import { KitHeader } from "@/components/site/kit";
import { getKit } from "@/db/queries/site";
import { sfxFolders } from "@/lib/kit-pages";
import { pageMeta } from "@/lib/seo";
import { countOf } from "@/lib/utils";

export const revalidate = 21600;
export async function generateStaticParams() {
  return sfxFolders(await getKit()).map((f) => ({ folder: f.id }));
}

async function load(params: PageProps<"/sfx/[folder]">["params"]) {
  const [kit, { folder: id }] = await Promise.all([getKit(), params]);
  const folders = sfxFolders(kit);
  const folder = folders.find((f) => f.id === id);
  return folder && { folder, sounds: kit.sfx.filter((s) => s.group === id), others: folders.filter((f) => f.count && f.id !== id).slice(0, 6) };
}

export async function generateMetadata({ params }: PageProps<"/sfx/[folder]">): Promise<Metadata> {
  const data = await load(params);
  if (!data) return {};
  const { folder } = data;
  return {
    ...pageMeta({
      title: `${folder.label} sound effects`,
      description: `${countOf(folder.count, "sound")} in the ${folder.label} folder: free SFX for your edits, listen first and download.`,
      path: `/sfx/${folder.id}`,
    }),
    // Khaali folder Google mein nahi
    ...(!folder.count && { robots: { index: false } }),
  };
}

// Ek SFX folder: breadcrumb se wapas folders pe, sounds ke cards, neeche baaki folders
export default async function Page({ params }: PageProps<"/sfx/[folder]">) {
  const data = await load(params);
  if (!data) notFound();
  const { folder, sounds, others } = data;
  return (
    <div className="pt-14">
      <KitHeader active="sfx" crumb={folder.label} title={folder.label} text={`${countOf(folder.count, "sound")} in this folder. Press play to listen, then download the ones you like.`} />
      <div className="shell mt-8">
        <SfxFolder items={sounds} label={folder.label} />
        {others.length > 0 && (
          <section aria-labelledby="more-folders" className="mt-16">
            <h2 id="more-folders" className="font-display text-[1.35rem] leading-none font-bold tracking-[-0.025em]">More folders</h2>
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
              {others.map((f) => (
                <li key={f.id}>
                  <FolderTile f={f} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
