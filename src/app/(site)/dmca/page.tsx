import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { LegalPage } from "@/components/site/info";
import { CopyEmail } from "@/components/site/copy-email";
import { emails } from "@/components/site/site-nav";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "DMCA and copyright",
  description: "How rights holders can ask L4PACKS to remove content, what to include in a notice, and what happens next.",
  path: "/dmca",
});

/**
 * /dmca (12 Dec, client point 10): removal request kaise bhejein + contact.
 * Abhi support@ pe jaata hai; alag dmca@ address chahiye toh Email Routing mein ek rule jodna hoga.
 */
export default function DmcaPage() {
  return (
    <LegalPage
      title="DMCA and copyright"
      updated="12 Dec 2026"
      related={[
        { label: "Terms of Service", href: "/terms" },
        { label: "Privacy Policy", href: "/privacy" },
        { label: "Contact", href: "/contact" },
      ]}
      intro={
        <p>
          We respect the rights of creators and studios. If you own the rights to something on L4 and want it removed, send us a
          notice and we will act on it.
        </p>
      }
      sections={[
        {
          id: "notice",
          title: "What to include",
          body: (
            <>
              <p>So we can find and review the content quickly, your notice should include:</p>
              <ol>
                <li>Your name, company (if any) and contact email.</li>
                <li>The work you own, and proof or a description of your rights.</li>
                <li>The exact L4 links: the pack page, source page or resource.</li>
                <li>A statement that you believe in good faith the use is not authorised.</li>
                <li>A statement that the information is accurate, and your signature (typed is fine).</li>
              </ol>
            </>
          ),
        },
        {
          id: "send",
          title: "How to send it",
          body: (
            <>
              <p>Email your notice with the subject “Copyright removal” to:</p>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                <CopyEmail email={emails.support} />
              </div>
            </>
          ),
        },
        {
          id: "next",
          title: "What happens next",
          body: (
            <ul>
              <li>We confirm we received your notice.</li>
              <li>We review it and remove or disable the content if the notice is complete and valid.</li>
              <li>We let the uploader know, and remove repeat offenders&apos; upload access.</li>
            </ul>
          ),
        },
        {
          id: "counter",
          title: "Counter-notice",
          body: <p>If your upload was removed by mistake, you can send a counter-notice to the same address explaining why. We will review it and reply.</p>,
        },
        {
          id: "other",
          title: "Other questions",
          body: (
            <p>
              For anything that is not a removal request, use the <Link href="/contact" className="text-accent-300 hover:underline">contact page</Link>.
            </p>
          ),
        },
      ]}
    />
  );
}
