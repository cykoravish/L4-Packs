import type { ResourceId } from "@/lib/kit-pages";
import { cn } from "@/lib/utils";

// Creator Kit aur SFX folders ki rangeen artwork (client, 27 Dec §01 + §09: UI dark + lime, par artwork rangeen ho sakti
// hai). Sab chhoti SVG, koi image download nahi.

const palette = ["#ff6a2b", "#6a4cff", "#12b5a5", "#ff4f8b", "#f5b81f", "#2e7bff", "#8bc926", "#e5484d"];

const kitColor: Record<ResourceId, string> = {
  music: "#6a4cff",
  sfx: "#ff6a2b",
  "voice-lines": "#12b5a5",
  pictures: "#ff4f8b",
  overlays: "#f5b81f",
  tutorials: "#2e7bff",
};

const shapes: Record<ResourceId, React.ReactNode> = {
  // Vinyl record
  music: (
    <>
      <circle cx="138" cy="96" r="92" fill="#14102e" />
      {[78, 64, 50].map((r) => (
        <circle key={r} cx="138" cy="96" r={r} fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="1.5" />
      ))}
      <circle cx="138" cy="96" r="30" fill="#c3ef2e" />
      <circle cx="138" cy="96" r="5" fill="#14102e" />
    </>
  ),
  sfx: <Bars seed="sfx" x={18} width={164} mid={100} max={130} color="#2b0d00" />,
  "voice-lines": (
    <>
      <path d="M34 36h132a16 16 0 0 1 16 16v72a16 16 0 0 1-16 16H92l-34 30v-30H34a16 16 0 0 1-16-16V52a16 16 0 0 1 16-16Z" fill="#032b27" />
      <path d="M62 112c-10 0-17-8-17-19 0-15 11-28 28-33l5 9c-9 4-14 9-15 15 9 0 15 6 15 14s-7 14-16 14Zm56 0c-10 0-17-8-17-19 0-15 11-28 28-33l5 9c-9 4-14 9-15 15 9 0 15 6 15 14s-7 14-16 14Z" fill="#c3ef2e" />
    </>
  ),
  pictures: (
    <>
      <rect x="66" y="22" width="118" height="92" rx="10" fill="#fff" fillOpacity=".35" transform="rotate(9 125 68)" />
      <rect x="22" y="52" width="134" height="104" rx="10" fill="#3a0519" transform="rotate(-6 89 104)" />
      <path d="m32 148 34-46 24 28 18-20 38 34Z" fill="#ff9fc1" transform="rotate(-6 89 104)" />
      <circle cx="120" cy="80" r="11" fill="#c3ef2e" />
    </>
  ),
  overlays: (
    <g style={{ mixBlendMode: "multiply" }}>
      <circle cx="78" cy="78" r="56" fill="#ff7a4d" fillOpacity=".85" />
      <circle cx="128" cy="78" r="56" fill="#8bd130" fillOpacity=".85" />
      <circle cx="103" cy="122" r="56" fill="#4d9dff" fillOpacity=".75" />
    </g>
  ),
  tutorials: (
    <>
      <rect x="20" y="38" width="160" height="112" rx="16" fill="#041a44" />
      <path d="M84 70v48l42-24Z" fill="#c3ef2e" stroke="#c3ef2e" strokeWidth="8" strokeLinejoin="round" />
      <rect x="34" y="134" width="132" height="4" rx="2" fill="#fff" fillOpacity=".25" />
      <rect x="34" y="134" width="52" height="4" rx="2" fill="#c3ef2e" />
    </>
  ),
};

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Har naam ki apni waveform (hamesha wahi) */
function Bars({ seed, x, width, mid, max, color }: { seed: string; x: number; width: number; mid: number; max: number; color: string }) {
  const n = 15;
  const h = hash(seed);
  const step = width / n;
  // Kis taraf sabse oonchi: whoosh, impact, riser alag dikhte hain
  const peak = 2 + (h % (n - 4));
  return Array.from({ length: n }, (_, i) => {
    const rough = 0.55 + ((hash(`${seed}${i}`) % 100) / 100) * 0.45;
    const tall = Math.max(10, max * rough * Math.exp(-((i - peak) ** 2) / 22));
    return <rect key={i} x={(x + i * step).toFixed(1)} y={(mid - tall / 2).toFixed(1)} width={(step * 0.56).toFixed(1)} height={tall.toFixed(1)} rx={(step * 0.28).toFixed(1)} fill={color} />;
  });
}

/** Creator Kit ke ek page ki artwork, dibbe ko poora bharti hai */
export function KitArt({ id, className }: { id: ResourceId; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 250" preserveAspectRatio="xMidYMin slice" className={cn("size-full", className)} style={{ background: kitColor[id] }}>
      {shapes[id]}
    </svg>
  );
}

/** SFX folder: rang aur waveform folder ke naam se */
export function FolderArt({ name, index, className }: { name: string; index: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 200" className={cn("size-full", className)} style={{ background: palette[index % palette.length] }}>
      <Bars seed={name} x={20} width={160} mid={84} max={112} color="#0b0c0d" />
    </svg>
  );
}
