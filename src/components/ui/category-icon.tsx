import {
  AudioWaveform,
  BookOpen,
  Clapperboard,
  Crown,
  Drama,
  Gamepad2,
  Blend,
  Image as ImageIcon,
  MessageSquareQuote,
  MicVocal,
  Music,
  PlayCircle,
  Radio,
  Sparkles,
  Trophy,
  Tv,
} from "lucide-react";
import type { CategoryId } from "@/lib/catalog";
import type { ResourceId } from "@/lib/kit-pages";

const icons = {
  anime: Sparkles,
  movie: Clapperboard,
  series: Tv,
  game: Gamepad2,
  manga: BookOpen,
  sports: Trophy,
  streamer: Radio,
  kpop: MicVocal,
  actor: Drama,
  celebrity: Crown,
} satisfies Record<CategoryId, unknown>;

const resourceIcons = {
  "voice-lines": MessageSquareQuote,
  music: Music,
  sfx: AudioWaveform,
  pictures: ImageIcon,
  overlays: Blend,
  tutorials: PlayCircle,
} satisfies Record<ResourceId, unknown>;

export function CategoryIcon({ id, className }: { id: CategoryId; className?: string }) {
  const Icon = icons[id];
  return <Icon className={className} />;
}

export function ResourceIcon({ id, className }: { id: ResourceId; className?: string }) {
  const Icon = resourceIcons[id];
  return <Icon className={className} />;
}
