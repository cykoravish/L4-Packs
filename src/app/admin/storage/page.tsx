import type { Metadata } from "next";
import { AdminHeading, Panel } from "@/components/admin/admin-bits";
import { LimitsForm, LooseFiles } from "@/components/admin/storage-controls";
import { looseFiles, STORAGE_LIST, storageUsage, type StoredFile } from "@/db/queries/uploads";
import { requireAdmin } from "@/lib/guard";
import { partCount, uploadKinds, WARN_AT } from "@/lib/upload-rules";
import { cn, formatSize } from "@/lib/utils";

export const metadata: Metadata = { title: "Storage" };

function fileText(f: StoredFile) {
  const parts = [uploadKinds[f.kind].label, formatSize(f.size)];
  if (f.status === "uploading") parts.push(`${Math.floor((f.parts / partCount(f.size)) * 100)}% uploaded`);
  if (f.status === "deleting") parts.push("being deleted");
  return parts.join(", ");
}

/** Jagah kitni bhari, limits, aur woh files jo kahin nahi lagi. Poora Storage hissa (kaunsi file kahan lagi) Phase 7 mein. */
export default async function StoragePage() {
  await requireAdmin("owner");
  const [usage, files] = await Promise.all([storageUsage(), looseFiles()]);
  const share = usage.used / usage.total;
  const percent = Math.min(100, share * 100);
  const warn = share >= WARN_AT;

  return (
    <>
      <AdminHeading title="Storage" text="Space used by uploaded files, and how big they can be." />
      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-4">
          <Panel title="Used space">
            <p className="font-display text-[1.75rem] leading-none font-bold tracking-[-0.03em] tabular-nums">
              {formatSize(usage.used)} <span className="text-[1rem] font-medium tracking-normal text-white/50">of {formatSize(usage.total)}</span>
            </p>
            <div
              role="meter"
              aria-label="Used space"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percent)}
              className="mt-4 h-2 overflow-hidden rounded-full bg-white/[0.08]"
            >
              <span className={cn("block h-full rounded-full", warn ? "bg-amber-300" : "bg-accent-400")} style={{ width: `${percent}%` }} />
            </div>
            {warn && (
              <p className="mt-3 text-[13px] leading-relaxed text-amber-200">
                {share >= 1 ? "Storage is full, so new uploads are blocked." : "Storage is almost full. New uploads stop when it reaches the limit."} Delete files you
                don&apos;t need or raise the limit.
              </p>
            )}
            {usage.kinds.length > 0 && (
              <dl className="mt-4 divide-y divide-white/[0.06] text-[13px]">
                {usage.kinds.map((k) => (
                  <div key={k.kind} className="flex justify-between gap-4 py-2">
                    <dt className="text-white/65">
                      {uploadKinds[k.kind].label} <span className="text-white/45">({k.files})</span>
                    </dt>
                    <dd className="tabular-nums">{formatSize(k.bytes)}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="mt-4 text-[12px] leading-relaxed text-white/50">
              Posters, photos and the page cache are not counted here. Cloudflare includes 10 GB for free. Above that it charges about $0.015 per GB each month.
            </p>
          </Panel>

          <Panel title="Files not used by anything" text="Unfinished uploads are removed on their own after 3 days. Finished files stay until you delete them.">
            <LooseFiles
              files={files.map((f) => ({
                id: f.id,
                name: f.name,
                text: fileText(f),
                by: f.by ?? "Deleted account",
                when: f.when,
              }))}
            />
            {files.length === STORAGE_LIST && <p className="mt-3 text-[12px] text-white/50">Showing the newest {STORAGE_LIST}.</p>}
          </Panel>
        </div>
        <LimitsForm limits={usage.limits} />
      </div>
    </>
  );
}
