"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { PencilLine } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { can, canUploadAnyPack, isOwner, toAccess } from "@/lib/permissions";
import { cn } from "@/lib/utils";

// Pages static hain (sabke liye ek hi HTML), isliye Edit button browser mein aata hai. Asli jaanch server pe.
// Dialog ka code sirf kholne pe aata hai: aam visitor use kabhi download nahi karta.
const Dialog = dynamic(() => import("./quick-edit-dialog"), { ssr: false });

const useAccess = () => {
  const { data } = authClient.useSession();
  return data ? { id: data.user.id, ...toAccess(data.user as Parameters<typeof toAccess>[0]) } : null;
};

export function QuickEditTitle({ slug }: { slug: string }) {
  const me = useAccess();
  return me && can(me, "content.manage") ? <EditButton kind="title" id={slug} label="Edit title" /> : null;
}

export function QuickEditPack({ id, creatorId, compact }: { id: number; creatorId: string | null; compact?: boolean }) {
  const me = useAccess();
  return me && (isOwner(me) || (creatorId === me.id && canUploadAnyPack(me))) ? <EditButton kind="pack" id={String(id)} label="Edit pack" compact={compact} /> : null;
}

function EditButton({ kind, id, label, compact }: { kind: "title" | "pack"; id: string; label: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
        className={cn(
          "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium text-white/80 ring-1 ring-white/12 transition-colors hover:text-white hover:ring-white/30",
          compact ? "w-10" : "px-3.5",
        )}
      >
        <PencilLine className="size-4" /> {!compact && label}
      </button>
      {open && <Dialog kind={kind} id={id} onClose={() => setOpen(false)} />}
    </>
  );
}
