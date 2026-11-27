import { Clapperboard, Gamepad2, Sparkles, Tv } from "lucide-react";
import type { CategoryId } from "@/lib/mock-data";

const icons = {
  anime: Sparkles,
  movie: Clapperboard,
  series: Tv,
  game: Gamepad2,
} satisfies Record<CategoryId, unknown>;

export function CategoryIcon({ id, className }: { id: CategoryId; className?: string }) {
  const Icon = icons[id];
  return <Icon className={className} />;
}
