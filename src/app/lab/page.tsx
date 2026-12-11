import Link from "next/link";
import { L4Mark } from "@/components/ui/l4-mark";

const concepts = [
  { href: "/lab/a", key: "A", name: "Editing Suite", text: "The site feels like an editing app: program monitor, timeline, bins and a render queue." },
  { href: "/lab/b", key: "B", name: "Cinematic", text: "A weekly magazine: one big feature, editorial lists and a calm, filmic rhythm." },
  { href: "/lab/c", key: "C", name: "Character First", text: "Search leads: a wall of characters, one switchable library instead of many rows." },
];

export default function LabIndex() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6 py-20">
      <L4Mark className="h-8 w-auto" />
      <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight">Homepage concepts</h1>
      <p className="mt-2 text-sm text-white/55">Three directions for the new L4PACKS look. Same colours and logo, new layouts.</p>
      <div className="mt-10 grid gap-3">
        {concepts.map((c) => (
          <Link
            key={c.key}
            href={c.href}
            className="group flex items-start gap-5 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 transition-colors hover:border-accent-400/40"
          >
            <span className="font-mono text-2xl font-semibold text-accent-400">{c.key}</span>
            <span>
              <span className="block font-display text-lg font-bold group-hover:text-accent-200">{c.name}</span>
              <span className="mt-1 block text-sm text-white/55">{c.text}</span>
            </span>
          </Link>
        ))}
      </div>
    </main>
  );
}
