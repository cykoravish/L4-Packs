import type { Metadata } from "next";
import { IntentLink as Link } from "@/components/ui/intent-link";
import { LegalPage } from "@/components/site/info";
import { emails } from "@/components/site/site-nav";
import { downloadSettings } from "@/lib/mock-download";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Terms of Service",
  description: "The rules for using L4PACKS: accounts, downloads, Premium, uploads and acceptable use.",
  path: "/terms",
});

// /terms (12 Dec, client point 10): sirf layout + structure. Asli text client launch se pehle dega.
export default function TermsPage() {
  const { freeLimit } = downloadSettings;
  return (
    <LegalPage
      title="Terms of Service"
      updated="12 Dec 2026"
      related={[
        { label: "Privacy Policy", href: "/privacy" },
        { label: "DMCA and copyright", href: "/dmca" },
        { label: "Contact", href: "/contact" },
      ]}
      intro={
        <p>
          These terms explain how you can use L4PACKS. By browsing the site, logging in or downloading, you agree to them. If
          something here is unclear, <Link href="/contact" className="text-accent-300 hover:underline">ask us</Link>.
        </p>
      }
      sections={[
        {
          id: "using",
          title: "Using L4",
          body: <p>L4 gives video editors access to scenepacks, clip packs and creator resources for editing. You can browse, search and watch previews without an account.</p>,
        },
        {
          id: "accounts",
          title: "Accounts",
          body: (
            <>
              <p>Downloading and uploading need an account. Accounts are created by logging in with Discord.</p>
              <ul>
                <li>Keep your Discord account secure; activity on your L4 account is your responsibility.</li>
                <li>One person, one account. Accounts made to get around limits may be closed.</li>
              </ul>
            </>
          ),
        },
        {
          id: "downloads",
          title: "Downloads and limits",
          body: (
            <ul>
              <li>Free accounts get {freeLimit} downloads a day. The limit and reset period may change.</li>
              <li>One download request counts as one download, including full and selected-clip ZIPs.</li>
              <li>Free downloads may go through a short sponsor page first.</li>
              <li>Download links are personal and expire. Sharing or automating them is not allowed.</li>
            </ul>
          ),
        },
        {
          id: "premium",
          title: "L4 Premium",
          body: <p>Premium removes the download limit and the sponsor page. Plans, prices, billing and cancellation terms will be added here when Premium launches.</p>,
        },
        {
          id: "content",
          title: "Content and copyright",
          body: (
            <p>
              Footage on L4 belongs to its rights holders and is shared for editing and fan works. Rights holders can request removal
              through our <Link href="/dmca" className="text-accent-300 hover:underline">DMCA page</Link>.
            </p>
          ),
        },
        {
          id: "uploads",
          title: "Creators and uploads",
          body: <p>Approved creators can upload packs and resources. You confirm you have the right to share what you upload, and we may edit, move or remove uploads that break these terms.</p>,
        },
        {
          id: "acceptable-use",
          title: "Acceptable use",
          body: (
            <ul>
              <li>No scraping, bulk downloading or bots.</li>
              <li>No reselling packs or presenting them as your own paid product.</li>
              <li>No attempts to bypass limits, the sponsor page or our security.</li>
            </ul>
          ),
        },
        {
          id: "sponsors",
          title: "Sponsors and outside links",
          body: <p>Some pages show sponsors and link to other sites. We are not responsible for their content, products or policies.</p>,
        },
        {
          id: "changes",
          title: "Changes and closing accounts",
          body: <p>We may update these terms and will change the date above when we do. We may suspend accounts that break them.</p>,
        },
        {
          id: "contact",
          title: "Contact",
          body: (
            <p>
              Questions about these terms: <a href={`mailto:${emails.support}`} className="font-mono text-white hover:text-accent-200">{emails.support}</a>
            </p>
          ),
        },
      ]}
    />
  );
}
