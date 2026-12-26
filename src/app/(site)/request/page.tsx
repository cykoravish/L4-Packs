import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { pageMeta } from "@/lib/seo";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { RequestDesk } from "@/components/site/request-desk";
import { listRequests } from "@/db/queries/requests";

// ISR: page static banta hai, aur request / vote / admin change ke baad, warna har 30 min mein, background mein naya banta hai
export const revalidate = 1800;

export const metadata: Metadata = pageMeta({
  title: "Request a character",
  description: "Can't find who you need? Request a scenepack or clip pack. The most wanted get cut first.",
  path: "/request",
});

// Request page (naya flow, 12 Dec): composer (pehle check, phir request) + queue ke teen lanes.
// Requests D1 se aati hain (cached), baaki sab browser mein.
export default async function RequestPage() {
  const requests = await listRequests();
  const count = (s: string) => requests.filter((r) => r.status === s).length;

  return (
    // pt-14: fixed header ki jagah
    <div className="pt-14">
      <div className="shell pt-8 sm:pt-12">
        <nav aria-label="Breadcrumb" className="cfh-in flex items-center gap-1.5 text-[12.5px] text-white/45">
          <Link href="/" className="hover:text-white">Home</Link>
          <ChevronRight className="size-3.5" />
          <span className="text-white/70">Requests</span>
        </nav>
        <div className="cfh-in mx-auto mt-6 max-w-3xl text-center">
          <h1 className="font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[0.95] font-extrabold tracking-[-0.045em] text-balance">
            Can&apos;t find them? <span className="text-accent-300">Ask.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/60">
            Type the character. If they&apos;re already here we&apos;ll show you, if someone asked first you can +1 it, and if not, it goes in the queue.
          </p>
          <p className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 font-mono text-[11.5px] text-white/50">
            <span><span className="text-white">{count("open")}</span> queued</span>
            <span><span className="text-white">{count("in-progress")}</span> cutting now</span>
            <span><span className="text-white">{count("done")}</span> dropped</span>
          </p>
        </div>

        <div className="mt-8">
          <RequestDesk requests={requests} />
        </div>
      </div>
    </div>
  );
}
