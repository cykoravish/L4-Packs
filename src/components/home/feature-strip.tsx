import { Film, Gift, Layers, RefreshCw } from "lucide-react";

const features = [
  { icon: Film, title: "4K · REMUX · 1080p" },
  { icon: Layers, title: "Scenepacks & clip packs" },
  { icon: RefreshCw, title: "New drops every week" },
  { icon: Gift, title: "Free, no sign-up" },
];

/** Quiet one-line row of value props under the search bar. */
export function FeatureStrip() {
  return (
    <div className="mx-auto mt-14 max-w-6xl px-5 sm:px-8">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-white/[0.06] py-5 lg:grid-cols-4">
        {features.map((f) => (
          <li key={f.title} className="flex items-center justify-center gap-2.5 text-[13px] text-white/55">
            <f.icon className="size-4 shrink-0 text-accent-300/80" />
            <span className="truncate">{f.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
