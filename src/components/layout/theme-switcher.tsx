"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_THEME, THEME_STORAGE_KEY, themes, type ThemeId } from "@/lib/themes";
import { cn } from "@/lib/utils";

/**
 * Preview-only palette switcher, so the client can compare the three colour
 * directions on the live preview. Remove it once a palette is chosen.
 */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const getTheme = () => (document.documentElement.dataset.theme as ThemeId | undefined) ?? DEFAULT_THEME;
const getServerTheme = () => DEFAULT_THEME;

function applyTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {}
}

export function ThemeSwitcher() {
  const current = useSyncExternalStore(subscribe, getTheme, getServerTheme);

  return (
    <div
      role="radiogroup"
      aria-label="Colour palette (preview)"
      className="glass-strong fixed bottom-4 left-4 z-40 flex items-center gap-1 rounded-full p-1 sm:bottom-6 sm:left-6"
    >
      <span className="hidden pr-1 pl-2.5 font-mono text-[9.5px] tracking-[0.16em] text-white/40 uppercase sm:block">
        Palette
      </span>
      {themes.map((t) => {
        const active = current === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={t.label}
            onClick={() => applyTheme(t.id)}
            className={cn(
              "flex h-8 items-center gap-2 rounded-full px-2 text-[12px] font-medium transition-colors duration-300",
              active ? "bg-white/[0.09] text-white" : "text-white/50 hover:text-white/85",
            )}
          >
            <span
              className={cn("size-3.5 rounded-full ring-1 ring-white/20", active && "ring-white/60")}
              style={{ background: t.swatch }}
            />
            <span className={cn(!active && "max-sm:hidden")}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}
