"use client";

import { deleteForever, hide, show } from "@/app/admin/content/actions";
import { ConfirmDialog } from "./confirm-dialog";

type Props = { refs: string[]; name: string; refresh?: boolean; onClose: () => void; onDone: (message: string) => void };
const many = (refs: string[], name: string) => (refs.length === 1 ? name : `${refs.length} uploads`);

export function HideDialog({ refs, name, refresh, onClose, onDone }: Props) {
  return (
    <ConfirmDialog title={`Hide ${many(refs, name)}?`} confirmLabel="Hide" refresh={refresh} action={() => hide(refs)} onClose={onClose} onDone={onDone}>
      <p>Visitors can&apos;t see or download {refs.length === 1 ? "it" : "them"} any more. You can put {refs.length === 1 ? "it" : "them"} back at any time.</p>
    </ConfirmDialog>
  );
}

/** Chhupa hua wapas laate waqt pata chala ki wahi cheez pehle se site pe hai */
export function ShowTwiceDialog({ refs, name, refresh, onClose, onDone }: Props) {
  return (
    <ConfirmDialog title={`Show ${name} anyway?`} confirmLabel="Show both" refresh={refresh} action={() => show(refs, true)} onClose={onClose} onDone={onDone}>
      <p>The same upload is already on the site. If you continue, visitors see both.</p>
    </ConfirmDialog>
  );
}

/** `refs` null = poora trash */
export function PurgeDialog({ refs, name, refresh, onClose, onDone }: Omit<Props, "refs"> & { refs: string[] | null }) {
  return (
    <ConfirmDialog title={refs ? `Delete ${many(refs, name)} for good?` : "Empty the trash?"} confirmLabel="Delete for good" danger refresh={refresh} action={() => deleteForever(refs)} onClose={onClose} onDone={onDone}>
      <p>{refs ? (refs.length === 1 ? "The upload, its files and its download count are" : "The uploads, their files and their download counts are") : "Everything in the trash, with its files and download counts, is"} removed from L4. This can&apos;t be undone.</p>
    </ConfirmDialog>
  );
}
