"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/** Email ke saath "copy" button: mailto kai logon ke paas koi app nahi kholta */
export function CopyEmail({ email, className }: { email: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <a href={`mailto:${email}`} className="font-mono text-[13px] text-white hover:text-accent-200">
        {email}
      </a>
      <button
        type="button"
        aria-label={`Copy ${email}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(email);
            setDone(true);
            window.setTimeout(() => setDone(false), 1600);
          } catch {}
        }}
        className="tap grid size-7 place-items-center rounded-lg text-white/45 transition-colors hover:bg-white/[0.06] hover:text-white"
      >
        {done ? <Check className="size-3.5 text-accent-300" /> : <Copy className="size-3.5" />}
      </button>
    </span>
  );
}
