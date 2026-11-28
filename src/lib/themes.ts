/**
 * Colour palettes the client can compare on the preview (see globals.css for the values).
 * Kept outside the client component so the server layout can import the init script as a plain string.
 */
export const themes = [
  { id: "ember", label: "Ember", swatch: "linear-gradient(135deg,#ffc684,#ff6a2b)" },
  { id: "lime", label: "Lime", swatch: "linear-gradient(135deg,#ecffa6,#a2db1e)" },
  { id: "gold", label: "Gold", swatch: "linear-gradient(135deg,#f4e2b8,#b8904a)" },
] as const;

export type ThemeId = (typeof themes)[number]["id"];

export const DEFAULT_THEME: ThemeId = "ember";
export const THEME_STORAGE_KEY = "l4-theme";

const ids = JSON.stringify(themes.map((t) => t.id));

/** Runs in <head> before paint: `?theme=lime` wins, then localStorage, else the default (no attribute). */
export const themeInitScript = `try{var q=new URLSearchParams(location.search).get('theme'),s=localStorage.getItem('${THEME_STORAGE_KEY}'),t=[q,s].find(function(v){return ${ids}.indexOf(v)>-1});if(t){document.documentElement.dataset.theme=t;localStorage.setItem('${THEME_STORAGE_KEY}',t)}}catch(e){}`;
