import type { Metadata } from "next";
import { LegalPage } from "@/components/site/info";
import { emails } from "@/components/site/site-nav";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Privacy Policy",
  description: "What L4PACKS collects when you log in with Discord and download, why, and the choices you have.",
  path: "/privacy",
});

// /privacy (12 Dec, client point 10): structure abhi; analytics tools final hone pe list update karni hai.
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="12 Dec 2026"
      related={[
        { label: "Terms of Service", href: "/terms" },
        { label: "DMCA and copyright", href: "/dmca" },
        { label: "Contact", href: "/contact" },
      ]}
      intro={<p>We keep data collection small: enough to run accounts, count downloads fairly and keep the site fast. This page explains what that means.</p>}
      sections={[
        {
          id: "collect",
          title: "What we collect",
          body: (
            <ul>
              <li><strong>From Discord login:</strong> your Discord id, username, avatar and email.</li>
              <li><strong>Downloads:</strong> which packs you downloaded and when, for your history and the free limit.</li>
              <li><strong>Requests and uploads:</strong> what you request, vote on or upload.</li>
              <li><strong>Basic visit data:</strong> pages viewed and rough location, counted in aggregate.</li>
            </ul>
          ),
        },
        {
          id: "use",
          title: "How we use it",
          body: (
            <ul>
              <li>To log you in and show your account, history and remaining downloads.</li>
              <li>To prevent abuse, such as bots or getting around limits.</li>
              <li>To understand which packs and pages are popular.</li>
            </ul>
          ),
        },
        {
          id: "cookies",
          title: "Cookies",
          body: <p>We use a login cookie to keep you signed in. The analytics tools we use will be listed here before launch.</p>,
        },
        {
          id: "sponsors",
          title: "Sponsors",
          body: <p>Sponsors see totals like impressions and clicks. We do not sell your personal data or share it with sponsors.</p>,
        },
        {
          id: "storage",
          title: "Where data is stored",
          body: <p>The site and its data run on Cloudflare. Login runs through Discord, under Discord&apos;s own privacy policy.</p>,
        },
        {
          id: "choices",
          title: "Your choices",
          body: <p>You can log out at any time, and you can ask us to delete your account and its data. Account settings will include this option.</p>,
        },
        {
          id: "changes",
          title: "Changes",
          body: <p>If this policy changes, we update the date above.</p>,
        },
        {
          id: "contact",
          title: "Contact",
          body: (
            <p>
              Privacy questions: <a href={`mailto:${emails.support}`} className="font-mono text-white hover:text-accent-200">{emails.support}</a>
            </p>
          ),
        },
      ]}
    />
  );
}
