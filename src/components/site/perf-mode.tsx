"use client";

import { useSyncExternalStore } from "react";
import { PERF_KEY } from "@/lib/perf-mode";
import { cn } from "@/lib/utils";

const CHANGE = "l4:perf";
const CALM = "(prefers-reduced-motion: reduce)";

const perfOn = () => document.documentElement.dataset.perf === "1";
const apply = (on: boolean) => {
  if (on) document.documentElement.dataset.perf = "1";
  else delete document.documentElement.dataset.perf;
};

function setPerf(on: boolean) {
  apply(on);
  try {
    if (on) localStorage.setItem(PERF_KEY, "1");
    else localStorage.removeItem(PERF_KEY);
  } catch {
    // Storage band (private mode): is page load tak chalega
  }
  window.dispatchEvent(new Event(CHANGE));
}

function subscribe(cb: () => void) {
  // Doosre tab mein badla toh yahan bhi
  const onStorage = (e: StorageEvent) => {
    if (e.key !== PERF_KEY) return;
    apply(e.newValue === "1");
    cb();
  };
  const calm = window.matchMedia(CALM);
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", onStorage);
  calm.addEventListener("change", cb);
  return () => {
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener("storage", onStorage);
    calm.removeEventListener("change", cb);
  };
}

/** Sajawati motion chale ya nahi: Performance Mode aur system ka "reduce motion" dono dekhta hai */
export const useMotion = () => useSyncExternalStore(subscribe, () => !perfOn() && !window.matchMedia(CALM).matches, () => false);

/** Performance Mode ka switch: footer, phone ka More menu, account settings */
export function PerfToggle({ className }: { className?: string }) {
  const on = useSyncExternalStore(subscribe, perfOn, () => false);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setPerf(!on)}
      className={cn("group/perf flex min-h-11 items-center gap-3 text-left", className)}
    >
      <span className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-accent-400" : "bg-white/15 group-hover/perf:bg-white/25")}>
        <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-full transition-transform duration-300", on ? "translate-x-4 bg-[#0b0c0d]" : "bg-white")} />
      </span>
      <span>
        <span className="block text-[13.5px] font-medium text-white/90">Performance Mode</span>
        <span className="block text-[12px] text-white/50">{on ? "On: effects are off on this device" : "Turns off particles, cursor and extra motion"}</span>
      </span>
    </button>
  );
}
