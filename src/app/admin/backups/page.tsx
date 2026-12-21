import type { Metadata } from "next";
import { Clock, Download, Files, HardDrive } from "lucide-react";
import { AdminHeading, Panel, StatCard } from "@/components/admin/admin-bits";
import { BackupNow } from "@/components/admin/backup-controls";
import { FreshNotice } from "@/components/admin/user-controls";
import { getBackups } from "@/db/queries/backups";
import { BACKUP_PREFIX, KEEP_DAYS, KEEP_MONTHS, RESTORE_TESTED, STALE_HOURS } from "@/lib/db-backup";
import { isFresh, requireAdmin } from "@/lib/guard";
import { countOf, formatDay, formatSize, formatTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Backups" };

/** DB ke roz ke backups (Phase 7): kab bane, download, aur wapas laane ke do tareeke (owner ke liye seedhi bhasha mein). */
export default async function BackupsPage() {
  const actor = await requireAdmin("owner");
  const { ready, files, total, latest, ago, stale } = await getBackups();
  const fresh = isFresh(actor);

  return (
    <>
      <AdminHeading title="Backups" text={`A full copy of the database every night. Every copy from the last ${KEEP_DAYS} days is kept, plus one a month for a year.`} />

      {!ready && (
        <p className="mt-6 rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-[13px] leading-relaxed text-amber-100">
          Not connected: the CF_D1_TOKEN secret is missing (a Cloudflare API token with D1: Edit). No backups are being made.
        </p>
      )}
      {ready && stale && (
        <p className="mt-6 rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-[13px] leading-relaxed text-amber-100">
          {latest ? `The last backup is older than ${STALE_HOURS} hours, so the nightly backup may be failing.` : "There is no backup yet."} Make one now, and tell the developer
          if this stays.
        </p>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <StatCard icon={<Clock />} label="Last backup" value={ago ?? undefined} note={latest ? `${formatDay(latest.at)}, ${formatTime(latest.at)}` : "None yet"} />
        <StatCard icon={<Files />} label="Copies kept" value={files.length} note="Nightly at 3:30 am (India)" />
        <StatCard icon={<HardDrive />} label="Space used" value={files.length ? formatSize(total) : undefined} note="In private file storage" />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel title="Saved copies" text="Each file has every table and row, as it was at that moment." action={<BackupNow disabled={!ready} />}>
          {!fresh && files.length > 0 && <FreshNotice />}
          {files.length ? (
            <ul className="mt-4 max-h-[34rem] divide-y divide-white/[0.06] overflow-y-auto overscroll-contain pr-1">
              {files.map((f) => {
                const name = f.key.slice(BACKUP_PREFIX.length);
                return (
                  <li key={f.key} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] text-white/90 tabular-nums">
                        {formatDay(f.at)}, {formatTime(f.at)}
                      </span>
                      <span className="mt-0.5 block text-[12px] text-white/50">
                        {f.trigger === "manual" ? `Made by ${f.by ?? "the owner"}` : "Nightly"}, {formatSize(f.size)}
                      </span>
                    </span>
                    {fresh && (
                      <a
                        href={`/api/admin/backup?name=${encodeURIComponent(name)}`}
                        download
                        aria-label={`Download the backup from ${formatDay(f.at)}, ${formatTime(f.at)}`}
                        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-[13px] text-white/85 transition-colors hover:border-white/30 hover:text-white"
                      >
                        <Download className="size-3.5" /> Download
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-[13px] text-white/55">{ready ? "The first one is made tonight, or press Back up now." : "Nothing here."}</p>
          )}
          <p className="mt-4 text-[12px] leading-relaxed text-white/50">
            These files hold every member&apos;s name and login sessions. Keep downloaded copies private. Copies older than {KEEP_DAYS} days are kept one a month, for{" "}
            {countOf(KEEP_MONTHS, "month")}.
          </p>
        </Panel>

        <Panel title="Bringing data back" text="Both are done by the developer. Tell them what went wrong and roughly when.">
          <dl className="grid gap-4 text-[13px] leading-relaxed">
            <div>
              <dt className="font-semibold text-white/90">Rewind, up to 7 days back</dt>
              <dd className="mt-1 text-white/65">
                Cloudflare keeps every change to the database for 7 days, so it can be put back to any minute in that time, for example just before a wrong delete. It takes a
                few seconds. Anything saved after that minute is lost.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white/90">From a saved copy, older than that</dt>
              <dd className="mt-1 text-white/65">The copy is loaded into a new database and checked, then the site switches to it. About 15 minutes.</dd>
            </div>
            <div>
              <dt className="font-semibold text-white/90">Not in these backups</dt>
              <dd className="mt-1 text-white/65">
                Uploaded files (videos, ZIPs, audio, pictures) live in file storage, not in the database. A file deleted for good can&apos;t be brought back, so the trash
                keeps them until you empty it.
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-[12px] text-white/50">Last restore test: {RESTORE_TESTED}.</p>
        </Panel>
      </div>
    </>
  );
}
