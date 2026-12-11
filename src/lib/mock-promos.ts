/**
 * Sponsor cards + promo banners (client, 8 Dec): source page ki right side pe dikhte hain.
 * Abhi mock hai; Phase D mein ye ek `promos` table banega aur admin panel se add / edit / on-off hoga
 * (impressions + clicks bhi track honge). Isliye fields wahi rakhe hain jo table mein aayenge.
 */
export type Promo = {
  id: string;
  /** sponsor = bahar ka brand (paid), banner = L4 ka apna promo (Premium, Discord, ...) */
  kind: "sponsor" | "banner";
  /** Kis jagah dikhe: source / pack page ki rail, ya download page ka sponsor gateway */
  placement: "source-rail" | "download-gateway";
  /** Chhota label upar: "Sponsored", "L4 Premium" */
  label: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  /** Image (16:9 ya 4:5). Video ho toh image uska poster ban jaati hai */
  image?: string;
  video?: string;
  /** Admin ka on/off switch */
  enabled: boolean;
  sort: number;
};

export const promos: Promo[] = [
  {
    id: "sponsor-slot",
    kind: "sponsor",
    placement: "source-rail",
    label: "Sponsored",
    title: "Your brand, in front of editors",
    text: "Image or video, your link, and tracked clicks. Shown next to every pack list.",
    cta: "Advertise with us",
    href: "mailto:contact@l4packs.com?subject=Sponsoring%20L4Packs",
    image: "https://image.tmdb.org/t/p/w1280/xMNH87maNLt9n2bMDYeI6db5VFm.jpg",
    enabled: true,
    sort: 1,
  },
  {
    id: "premium",
    kind: "banner",
    placement: "source-rail",
    label: "L4 Premium",
    title: "Unlimited downloads",
    text: "Skip the wait, get every pack in one click, and grab new drops first.",
    cta: "Coming soon",
    href: "/",
    enabled: true,
    sort: 2,
  },
  {
    id: "discord",
    kind: "banner",
    placement: "source-rail",
    label: "Community",
    title: "Join the L4 Discord",
    text: "New drops, pack requests and feedback on your edits.",
    cta: "Join the server",
    href: "/request",
    enabled: true,
    sort: 3,
  },
  {
    // Download page ka sponsor (client spec §6): har download request pe ek baar, countdown ke saath
    id: "gateway-sponsor",
    kind: "sponsor",
    placement: "download-gateway",
    label: "Sponsored",
    title: "Your brand here, seen on every download",
    text: "Sponsors keep every pack free. Your image or video shows here for a few seconds while the download gets ready.",
    cta: "Advertise with us",
    href: "mailto:contact@l4packs.com?subject=Sponsoring%20L4Packs",
    image: "https://image.tmdb.org/t/p/w1280/xMNH87maNLt9n2bMDYeI6db5VFm.jpg",
    enabled: true,
    sort: 1,
  },
];

/** Ek jagah ke chalu promos, admin ke order mein */
export const promosFor = (placement: Promo["placement"]) =>
  promos.filter((p) => p.enabled && p.placement === placement).sort((a, b) => a.sort - b.sort);
