export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** 92400 → "92.4k", 1200000 → "1.2M" */
export function formatCount(n: number) {
  if (n >= 1_000_000) return `${trim(n / 1_000_000)}M`;
  if (n >= 1_000) return `${trim(n / 1_000)}k`;
  return String(n);
}

function trim(n: number) {
  return n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, "");
}

export const openSearch = (query = "") =>
  window.dispatchEvent(new CustomEvent("l4:open-search", { detail: { query } }));
