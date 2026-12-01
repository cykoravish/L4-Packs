import Image from "next/image";
import Link from "next/link";
import mark from "@/assets/l4-mark.png";
import { cn } from "@/lib/utils";

/**
 * Official L4 mark (client ne 1 Dec ko bheja) + "PACKS": mark khud "L4" hai, toh saath mein sirf PACKS
 * likhte hain aur dono milke "L4PACKS" padhte hain (pehle L4 do baar dikh raha tha).
 * Hover pe mark halka jhukta aur chamakta hai.
 */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" aria-label="L4PACKS home" className={cn("group/logo inline-flex items-center gap-1", className)}>
      <span className="relative grid h-8 w-10 place-items-center">
        {/* mark ke peeche lime glow, sirf hover pe */}
        <span
          aria-hidden
          className="absolute inset-0 scale-75 rounded-full bg-accent-400/40 opacity-0 blur-md transition-[opacity,scale] duration-500 group-hover/logo:scale-100 group-hover/logo:opacity-100"
        />
        <Image
          src={mark}
          alt=""
          preload
          quality={85}
          sizes="40px"
          className="relative h-[26px] w-auto transition-transform duration-500 ease-(--ease-spring) group-hover/logo:-skew-x-6 group-hover/logo:scale-105"
        />
      </span>
      {!compact && (
        <span className="font-display text-[17px] font-extrabold tracking-[0.02em] text-white">PACKS</span>
      )}
    </Link>
  );
}
