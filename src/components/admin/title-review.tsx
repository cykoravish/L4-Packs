"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { decideSource } from "@/app/admin/sources/actions";
import { primaryBtn } from "@/components/site/button-styles";
import { cn } from "@/lib/utils";
import { AdminLink as Link } from "./admin-link";

const plainBtn = "inline-flex h-10 items-center rounded-xl border border-white/12 px-4 text-[13.5px] text-white/85 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50";

/** Creator ka naya title: owner yahin approve kare; creator ko dikhe ki ab kya hoga */
export function TitleReview({ slug, by, manage }: { slug: string; by: string | null; manage: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    const r = await decideSource(slug, approve).catch(() => null);
    if (!r?.ok) setError(r?.message ?? "Couldn't reach the server. Try again.");
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl bg-amber-300/[0.08] p-4 sm:px-5">
      <div className="min-w-0 flex-1 basis-72">
        <h2 className="text-[14.5px] font-semibold text-amber-100">Waiting for approval</h2>
        <p className="mt-0.5 text-[13px] leading-relaxed text-white/65">
          {manage
            ? `${by ?? "A creator"} added this title. It isn't on the site yet. If it's wrong or not needed, keep it hidden or delete it below.`
            : "The owner checks it before it shows on the site. Until then you can still change it, and pick it in the upload form."}
        </p>
        {error && (
          <p role="alert" className="mt-2 text-[13px] text-rose-200">
            {error}
          </p>
        )}
      </div>
      {manage ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => decide(false)} className={plainBtn}>
            Keep hidden
          </button>
          <button type="button" disabled={busy} onClick={() => decide(true)} className={cn(primaryBtn, "h-10")}>
            Approve title
          </button>
        </div>
      ) : (
        <Link href="/admin/sources" className={plainBtn}>
          My titles
        </Link>
      )}
    </section>
  );
}
