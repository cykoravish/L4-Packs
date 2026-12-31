import { IntentLink as Link } from "@/components/ui/intent-link";
import { L4Mark } from "./l4-mark";
import { cn } from "@/lib/utils";

/**
 * Official L4 mark (client ne 1 Dec ko bheja) + "PACKS": mark khud "L4" hai, toh saath mein sirf PACKS
 * likhte hain aur dono milke "L4PACKS" padhte hain (pehle L4 do baar dikh raha tha).
 * Hover pe mark halka jhukta aur chamakta hai. Mark ab SVG hai (ui/l4-mark.tsx), PNG nahi.
 */
export function Logo({ className, compact = false, small = false }: { className?: string; compact?: boolean; /** Site ka navbar (client, 30 Dec: logo thoda chhota) */ small?: boolean }) {
  return (
    <Link href="/" aria-label="L4PACKS home" className={cn("group/logo inline-flex items-center gap-1", className)}>
      <span className={cn("relative grid place-items-center", small ? "h-7 w-[34px]" : "h-8 w-10")}>
        {/* mark ke peeche lime glow, sirf hover pe */}
        <span
          aria-hidden
          className="absolute inset-0 scale-75 rounded-full bg-accent-400/40 opacity-0 blur-md transition-[opacity,scale] duration-500 group-hover/logo:scale-100 group-hover/logo:opacity-100"
        />
        <L4Mark
          className={cn("relative w-auto transition-transform duration-500 ease-(--ease-spring) group-hover/logo:-skew-x-6 group-hover/logo:scale-105", small ? "h-[22px]" : "h-[26px]")}
        />
      </span>
      {!compact && (
        <span className={cn("font-display font-extrabold tracking-[0.02em] text-white", small ? "text-[15px]" : "text-[17px]")}>PACKS</span>
      )}
    </Link>
  );
}
