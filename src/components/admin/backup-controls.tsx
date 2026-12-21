"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DatabaseBackup } from "lucide-react";
import { makeBackup } from "@/app/admin/backups/actions";
import { primaryBtn } from "@/components/site/button-styles";
import { cn } from "@/lib/utils";
import { DoneNote } from "./user-controls";

/** "Back up now": seedha chalta hai (koi popup nahi), kyunki yeh kuch mitata ya badalta nahi */
export function BackupNow({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<{ busy?: boolean; error?: string; done?: string }>({});
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={disabled || state.busy}
        onClick={async () => {
          setState({ busy: true });
          try {
            const r = await makeBackup();
            setState(r.ok ? { done: r.message } : { error: r.message });
            if (r.ok) router.refresh();
          } catch {
            setState({ error: "Couldn't reach the server. Check your connection and try again." });
          }
        }}
        className={cn(primaryBtn, "h-10 gap-2")}
      >
        <DatabaseBackup className="size-4" />
        {state.busy ? "Backing up…" : "Back up now"}
      </button>
      {state.error ? (
        <p role="alert" className="text-[13px] text-rose-200">
          {state.error}
        </p>
      ) : (
        <DoneNote text={state.done ?? null} />
      )}
    </div>
  );
}
