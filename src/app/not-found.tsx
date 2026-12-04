import { IntentLink as Link } from "@/components/ui/intent-link";
import { ArrowLeft } from "lucide-react";
import { SiteShell } from "@/components/layout/site-shell";
import { Browse } from "@/components/home/browse";
import { SearchButton } from "@/components/ui/search-button";

// Root not-found renders outside the (site) layout, so it brings the site chrome itself.
export default function NotFound() {
  return (
    <SiteShell>
      <section className="shell flex min-h-[62svh] flex-col items-center justify-center pt-28 pb-10 text-center">
        <p
          aria-hidden
          className="text-ghost font-display text-[clamp(7rem,22vw,13rem)] leading-none font-extrabold tracking-[-0.06em] select-none"
        >
          404
        </p>
        <h1 className="mt-2 font-display text-[clamp(1.4rem,2.5vw,1.9rem)] font-bold tracking-[-0.02em] text-white">
          This page didn&apos;t make the cut
        </h1>
        <p className="mt-2 max-w-md text-[14.5px] text-(--subtle)">
          The link is broken or the page has moved. Search for a character, or pick a category below.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <Link
            href="/"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-accent-gradient px-5 text-[14px] font-semibold text-on-accent"
          >
            <ArrowLeft className="size-4" /> Back home
          </Link>
          <SearchButton>Search packs</SearchButton>
        </div>
      </section>
      <Browse heading={false} />
    </SiteShell>
  );
}
