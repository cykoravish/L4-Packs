import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DownloadGateway, type GatewayPack } from "@/components/site/download-gateway";
import { rowTitle } from "@/components/site/pack-bits";
import { getCatalog, getKit, getPackClips } from "@/db/queries/site";
import { getDownloadSettings } from "@/db/queries/site-config";
import { catalogIndex, prebuiltPacks } from "@/lib/catalog";
import { kitPages } from "@/lib/kit-pages";
import type { FileKit } from "@/lib/kit-rules";
import { getGatewaySponsors } from "@/db/queries/promos";
import { clipNoun, hasClipLibrary } from "@/lib/pack-meta";
import { DownloadSkeleton } from "@/components/ui/skeleton";

// Download page (client spec §6): har request ek baar sponsor gateway se guzarti hai.
// Kya download hoga (?clips=3,7,8) browser mein padha jaata hai, taaki page static rahe.
// Gateway settings admin se; limit, pass aur file browser mangata hai (/api/download), page static rehta hai.
export const revalidate = 21600;
export async function generateStaticParams() {
  return prebuiltPacks((await getCatalog()).packs);
}

const findPack = async (id: string) => catalogIndex(await getCatalog()).findPack(id);

/** `kit-12`: creator kit file, jab admin ne us type pe gateway lagaya ho (lib/download-rules.ts KitRule) */
async function findKitItem(id: string) {
  const m = /^kit-(\d+)$/.exec(id);
  if (!m) return null;
  const kit = await getKit();
  const lists: [FileKit, { id: string; title: string; subtitle?: string; size: string; image?: string | null }[]][] = [
    ["music", kit.music],
    ["sfx", kit.sfx],
    ["voice-line", kit.voice],
    ["picture", kit.pictures.map((p) => ({ ...p, subtitle: p.groupLabel }))],
    ["overlay", kit.overlays.map((p) => ({ ...p, subtitle: p.groupLabel }))],
  ];
  for (const [kind, list] of lists) {
    const item = list.find((x) => x.id === m[1]);
    if (item) return { kind, item, page: kitPages.find((k) => k.kind === kind)! };
  }
  return null;
}

export async function generateMetadata({ params }: PageProps<"/download/[id]">): Promise<Metadata> {
  const id = (await params).id;
  const [pack, kit] = await Promise.all([findPack(id), findKitItem(id)]);
  return {
    title: pack ? `Download ${rowTitle(pack)}` : kit ? `Download ${kit.item.title}` : "Download",
    // Download pages Google mein nahi chahiye
    robots: { index: false, follow: false },
  };
}

export default async function DownloadPage({ params }: PageProps<"/download/[id]">) {
  const id = (await params).id;
  const kit = await findKitItem(id);
  if (kit) {
    const [settings, sponsors] = await Promise.all([getDownloadSettings(), getGatewaySponsors()]);
    const info: GatewayPack = {
      id,
      kitId: Number(kit.item.id),
      character: kit.item.title,
      title: kit.item.subtitle || kit.page.label,
      sourceTitle: kit.page.label,
      image: kit.item.image ?? null,
      thumb: "",
      sizeGb: 0,
      sizeText: kit.item.size,
      quality: "Original",
      kind: "video",
      back: kit.page.href,
      counts: settings.kit[kit.kind].counted,
    };
    return (
      <div className="pt-14">
        <Suspense fallback={<DownloadSkeleton />}>
          <DownloadGateway pack={info} clips={[]} sponsors={sponsors} settings={settings} />
        </Suspense>
      </div>
    );
  }

  const pack = await findPack(id);
  if (!pack) notFound();

  const library = hasClipLibrary(pack);
  const [clips, settings, sponsors] = await Promise.all([library ? getPackClips(Number(pack.id)) : [], getDownloadSettings(), getGatewaySponsors()]);
  const info: GatewayPack = {
    id: pack.id,
    character: pack.character,
    title: rowTitle(pack),
    sourceTitle: pack.sourceTitle,
    image: pack.image,
    thumb: pack.thumb,
    sizeGb: pack.sizeGb,
    quality: pack.quality,
    kind: pack.host !== "r2" ? "external" : library ? "library" : "video",
    hostName: pack.host === "mega" ? "Mega" : pack.host === "drive" ? "Google Drive" : undefined,
    clipCount: pack.clips,
    noun: clipNoun(pack),
  };

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <Suspense fallback={<DownloadSkeleton />}>
        <DownloadGateway
          pack={info}
          clips={clips}
          sponsors={sponsors}
          settings={settings}
        />
      </Suspense>
    </div>
  );
}
