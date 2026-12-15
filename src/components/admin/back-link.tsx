import { ArrowLeft } from "lucide-react";
import { AdminLink as Link } from "./admin-link";

/** Detail page ke upar "← List" */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="mb-3 inline-flex items-center gap-1.5 text-[13px] text-white/55 transition-colors hover:text-white">
      <ArrowLeft className="size-4" /> {children}
    </Link>
  );
}
