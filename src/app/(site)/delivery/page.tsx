import type { Metadata } from "next";
import { LegalPage } from "@/components/site/info";
import { Email, operatorLine, PolicyLink } from "@/components/site/policy-bits";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Digital Delivery Policy",
  description: "How L4 Premium and downloads are delivered: online only, straight to your account, with no shipping.",
  path: "/delivery",
});

export default function DeliveryPage() {
  return (
    <LegalPage
      title="Digital Delivery Policy"
      path="/delivery"
      intro={
        <p>
          Everything on L4Packs is digital. We don&apos;t ship anything, so there is no postal delivery and no shipping fee.{" "}
          {operatorLine}
        </p>
      }
      sections={[
        {
          id: "premium",
          title: "How you get Premium",
          body: (
            <ul>
              <li>You join on Patreon, then connect your Patreon account under Account, Subscription. Premium goes to that L4Packs account.</li>
              <li>It normally starts as soon as you connect, or within a few minutes of the payment being confirmed.</li>
              <li>Some payments take longer to confirm. Please allow up to 24 hours.</li>
              <li>The Subscription page in your account shows when Premium is active.</li>
            </ul>
          ),
        },
        {
          id: "products",
          title: "Other digital products",
          body: (
            <p>
              If we sell a digital product, such as a preset or a project file, its page says what you get and which software it needs.
              After you pay, you download it from your account. No product is sent by post.
            </p>
          ),
        },
        {
          id: "downloads",
          title: "How downloads work",
          body: (
            <ul>
              <li>You download packs on l4packs.com after logging in with Discord. A pack is a video file, a single clip or a ZIP.</li>
              <li>Some packs are stored on Mega or Google Drive. For those, we send you to the file there.</li>
              <li>Packs can be several GB. Check the size on the pack page and make sure you have enough space and a stable connection.</li>
            </ul>
          ),
        },
        {
          id: "missing",
          title: "If something didn't arrive",
          body: (
            <>
              <p>
                If Premium isn&apos;t active 24 hours after you paid, email <Email to="support" /> or use the{" "}
                <PolicyLink href="/contact#message">contact form</PolicyLink>. Add your Discord username and the payment ID. Check first
                that you connected the same Patreon account you paid with.
              </p>
              <p>
                We activate your access, or refund you if we can&apos;t. The details are in our{" "}
                <PolicyLink href="/refunds">refund policy</PolicyLink>.
              </p>
            </>
          ),
        },
        {
          id: "broken",
          title: "If a file doesn't work",
          body: <p>If a download is broken or a link is dead, tell us through the contact form and add the link to the pack. We fix the file or remove the pack.</p>,
        },
      ]}
    />
  );
}
