import Image from "next/image";
import { UserAvatar } from "@/components/layout/user-menu";
import type { UploadDetail } from "@/db/queries/review";
import { previewUrl } from "@/lib/media";
import { toAccess } from "@/lib/permissions";
import { AdminHeading, RoleTag } from "./admin-bits";
import { OriginBadge, YoutubeBadge } from "@/components/ui/badges";
import { youtubeUrl } from "@/lib/kit-rules";
import { AdminLink as Link } from "./admin-link";
import { UploadMedia } from "./upload-media";
import { StatusTag } from "./upload-row";

/** Ek upload ka page (approval + All content): asli file, saari details, uploader, aur `children` = kya kar sakte ho */
export function UploadView({ u, linkUser, children }: { u: UploadDetail; linkUser: boolean; children: React.ReactNode }) {
  const person = (
    <>
      <UserAvatar user={u.uploader} className="size-10 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">{u.uploader.name}</span>
        <span className="block text-[12.5px] text-white/50">Uploaded {u.when}</span>
      </span>
      <RoleTag role={toAccess({ role: u.uploader.role }).role} />
    </>
  );
  const card = "flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4";
  const details = <Details rows={u.details} isNew={u.newName !== null} photo={u.newImage} />;
  return (
    <>
      <AdminHeading title={u.title} text={[u.place, u.facts].filter(Boolean).join(", ")} action={<StatusTag status={u.status} />} />
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <UploadMedia type={u.type} title={u.title} image={u.image} file={u.file} format={u.format} clipsUrl={u.clipsUrl} clips={u.clips} video={u.video} link={u.link} />
          {u.youtube && (
            <a href={youtubeUrl(u.youtube)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[13px] text-white/85 transition-colors hover:border-white/20 hover:text-white">
              <YoutubeBadge /> Compare with the original video on YouTube
            </a>
          )}
          {u.origin &&
            (u.origin.link ? (
              <a href={u.origin.link} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[13px] text-white/85 transition-colors hover:border-white/20 hover:text-white">
                <OriginBadge platform={u.origin.platform} /> <span className="min-w-0 wrap-anywhere">Open the original by {u.origin.creator}</span>
              </a>
            ) : (
              <p className="flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[13px] text-white/85">
                <OriginBadge platform={u.origin.platform} /> <span className="min-w-0 wrap-anywhere">Made by {u.origin.creator}. No link was added.</span>
              </p>
            ))}
          {/* Link wala pack: asli video yahan nahi chal sakta, chhota preview ho toh wahi */}
          {!u.file && previewUrl(u.preview) && <video src={previewUrl(u.preview)!} muted loop autoPlay playsInline controls className="aspect-video w-full rounded-2xl bg-black object-contain" />}
          <dl className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 max-lg:hidden">{details}</dl>
        </div>
        <aside className="min-w-0 space-y-3 lg:sticky lg:top-[72px]">
          {linkUser ? (
            <Link href={`/admin/users/${u.uploader.id}`} className={`${card} transition-colors hover:border-white/15`}>
              {person}
            </Link>
          ) : (
            <div className={card}>{person}</div>
          )}
          {children}
        </aside>
        {/* Phone pe buttons ke neeche, warna un tak pahunchne mein bahut scroll */}
        <dl className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 lg:hidden">{details}</dl>
      </div>
    </>
  );
}

export function SideNote({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "bad" }) {
  return <p className={`rounded-2xl p-4 text-[13px] leading-relaxed wrap-anywhere ${tone === "bad" ? "bg-rose-400/[0.08] text-rose-100" : "bg-white/[0.04] text-white/70"}`}>{children}</p>;
}

function Details({ rows, isNew, photo }: { rows: [string, string][]; isNew: boolean; photo: string | null }) {
  return rows.map(([label, value]) => (
    <div key={label} className="flex gap-4 py-2.5 text-[13.5px]">
      <dt className="w-32 shrink-0 text-white/50">{label}</dt>
      <dd className="min-w-0 text-white/90 wrap-anywhere">
        {value}
        {label === "Character" && isNew && (
          <>
            <span className="text-white/50">, new, added when you approve{photo ? "" : ". No photo yet"}</span>
            {photo && (
              <span className="relative mt-2 block aspect-[3/4] w-20 overflow-hidden rounded-lg bg-white/[0.06]">
                <Image src={photo} alt={`Photo of ${value}`} fill sizes="80px" className="object-cover" />
              </span>
            )}
          </>
        )}
      </dd>
    </div>
  ));
}
