"use client";

import { IntentLink as Link } from "@/components/ui/intent-link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Floating "Request a pack" pill: appears after the first screen, hides near a request form. */
export function FloatingRequest() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const pastFold = window.scrollY > window.innerHeight * 0.9;
      const request = document.getElementById("request");
      const nearRequest = request ? request.getBoundingClientRect().top < window.innerHeight : false;
      setShow(pastFold && !nearRequest);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  // The request page is the form itself
  if (pathname === "/request") return null;

  return (
    <Link
      href="/request"
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      className={cn(
        "glass-strong fixed right-4 bottom-4 z-40 inline-flex h-10 items-center gap-2 rounded-full pr-4 pl-1.5 text-[12.5px] font-medium text-white transition-all duration-500 ease-(--ease-out-expo) hover:border-accent-400/50 sm:right-6 sm:bottom-6",
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
      )}
    >
      <span className="grid size-7 place-items-center rounded-full bg-accent-gradient text-on-accent">
        <MessageSquarePlus className="size-3.5" />
      </span>
      Request a pack
    </Link>
  );
}
