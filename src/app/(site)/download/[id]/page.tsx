import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DownloadGateway, type GatewayPack } from "@/components/site/download-gateway";
import { rowTitle } from "@/components/site/pack-bits";
import { getCatalog, getDownloadSettings, getPackClips } from "@/db/queries/site";
import { catalogIndex } from "@/lib/catalog";
import { mockUsedDownloads } from "@/lib/mock-download";
import { promosFor } from "@/lib/mock-promos";
import { hasClipLibrary } from "@/lib/pack-meta";
import { DownloadSkeleton } from "@/components/ui/skeleton";

// Download page (client spec §6): har request ek baar sponsor gateway se guzarti hai.
// Kya download hoga (?clips=3,7,8) browser mein padha jaata hai, taaki page static rahe.
// Gateway settings admin se (Phase 5 step 1); used count + asli download step 2 mein.
export const revalidate = 3600;
export function generateStaticParams() {
  return [];
}

const findPack = async (id: string) => catalogIndex(await getCatalog()).findPack(id);

export async function generateMetadata({ params }: PageProps<"/download/[id]">): Promise<Metadata> {
  const pack = await findPack((await params).id);
  return {
    title: pack ? `Download ${pack.character} · ${rowTitle(pack)}` : "Download",
    // Download pages Google mein nahi chahiye
    robots: { index: false, follow: false },
  };
}

export default async function DownloadPage({ params }: PageProps<"/download/[id]">) {
  const pack = await findPack((await params).id);
  if (!pack) notFound();

  const library = hasClipLibrary(pack);
  const [clips, settings] = await Promise.all([library ? getPackClips(Number(pack.id)) : [], getDownloadSettings()]);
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
  };

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <Suspense fallback={<DownloadSkeleton />}>
        <DownloadGateway
          pack={info}
          clips={clips}
          promo={promosFor("download-gateway")[0] ?? null}
          settings={{ ...settings, usedDownloads: mockUsedDownloads }}
        />
      </Suspense>
    </div>
  );
}
