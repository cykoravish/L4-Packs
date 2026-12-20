import { InstagramIcon, TikTokIcon, XIcon, YouTubeIcon } from "@/components/ui/brand-icons";
import type { SiteSettings, SocialKey } from "@/lib/site-settings";
import { cn } from "@/lib/utils";

// Footer + mobile menu ke chhote social buttons. Sirf woh jo admin → Settings mein bhare hain (Discord ka apna bada button).
const icons: [Exclude<SocialKey, "discord">, string, typeof InstagramIcon][] = [
  ["instagram", "Instagram", InstagramIcon],
  ["youtube", "YouTube", YouTubeIcon],
  ["tiktok", "TikTok", TikTokIcon],
  ["x", "X", XIcon],
];

export function SocialLinks({ social, className }: { social: SiteSettings["social"]; className: string }) {
  return icons.map(([k, label, Icon]) =>
    social[k] ? (
      <a key={k} href={social[k]!} target="_blank" rel="noreferrer" aria-label={`L4 on ${label}`} className={cn("grid place-items-center", className)}>
        <Icon className="size-4" />
      </a>
    ) : null,
  );
}
