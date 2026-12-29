import type { Metadata } from "next";
import { LegalPage } from "@/components/site/info";
import { Email, operatorLine, PolicyLink } from "@/components/site/policy-bits";
import { operator } from "@/lib/business";
import { getDownloadSettings, getPremiumPlan } from "@/db/queries/site-config";
import { perPeriod } from "@/lib/download-rules";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Terms and Conditions",
  description: "The rules for using L4Packs: accounts, downloads, Premium, uploads and acceptable use.",
  path: "/terms",
});

// Price aur free limit seedhe settings se, taaki yahan purana number na reh jaaye
// Free limit admin se badalta hai: catalog tag ke saath naya
export const revalidate = 21600;

export default async function TermsPage() {
  const [{ freeLimit, freePeriod }, { inr, usd, period }] = await Promise.all([getDownloadSettings(), getPremiumPlan()]);
  return (
    <LegalPage
      title="Terms and Conditions"
      path="/terms"
      intro={
        <p>
          These terms apply when you use l4packs.com. {operatorLine} By using the site, logging in, downloading or paying, you agree to
          these terms. If you don&apos;t agree, please don&apos;t use the site. If something is unclear,{" "}
          <PolicyLink href="/contact">ask us</PolicyLink>.
        </p>
      }
      sections={[
        {
          id: "service",
          title: "What L4Packs is",
          body: (
            <p>
              L4Packs is an online library for video editors. It has scenepacks, clip packs, music, sound effects, voice lines, pictures
              and tutorials. Anyone can browse, search and watch previews. Downloading and uploading need an account.
            </p>
          ),
        },
        {
          id: "accounts",
          title: "Your account",
          body: (
            <ul>
              <li>You create an account by logging in with Discord.</li>
              <li>You must be at least 13, or older if Discord requires that in your country. If you are under 18, ask a parent or guardian before you pay for anything.</li>
              <li>Keep your Discord account safe. You are responsible for what happens on your L4Packs account.</li>
              <li>One person, one account. Don&apos;t make extra accounts to get around limits, and don&apos;t share or sell your account.</li>
            </ul>
          ),
        },
        {
          id: "downloads",
          title: "Downloads and limits",
          body: (
            <ul>
              <li>Free accounts get {freeLimit} downloads {perPeriod[freePeriod]}. We may change the limit or when it resets.</li>
              <li>One request counts as one download, whether it is a video, a single clip or a ZIP.</li>
              <li>Free downloads may show a short sponsor page first.</li>
              <li>Download links are for you only. Don&apos;t share them.</li>
            </ul>
          ),
        },
        {
          id: "premium",
          title: "L4 Premium and payments",
          body: (
            <>
              <p>
                Premium costs {inr} a {period} in India and {usd} a {period} everywhere else. It removes the daily download limit and the
                sponsor page. The <PolicyLink href="/premium">Premium page</PolicyLink> shows what is included.
              </p>
              <ul>
                <li>You see the full price before you pay. Your bank may add its own fees or convert the currency.</li>
                <li>You join and pay on Patreon. Its own terms apply to the payment too.</li>
                <li>Premium works on the L4Packs account you connect your Patreon to. It renews on Patreon until you cancel there.</li>
                <li>Premium pays for how you use the service: no daily limit and no waiting. It doesn&apos;t sell you the footage or give you any rights to it.</li>
                <li>Premium is for one person and can&apos;t be moved to another account.</li>
                <li>We may change the price. A change never affects a period you already paid for.</li>
                <li>
                  Refunds and cancelling are covered by our <PolicyLink href="/refunds">refund policy</PolicyLink>, and how you get
                  access by our <PolicyLink href="/delivery">delivery policy</PolicyLink>.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "content",
          title: "Content and copyright",
          body: (
            <>
              <p>
                Films, shows, games, music, characters and their names belong to their owners. L4Packs doesn&apos;t own them and isn&apos;t
                connected to or approved by the studios, publishers or artists.
              </p>
              <p>
                We don&apos;t give you a licence to this material. You are responsible for how you use it in your edits, including the
                copyright law in your country and the rules of the platform where you post.
              </p>
              <p>
                If you own something and want it removed, use our <PolicyLink href="/dmca">DMCA page</PolicyLink>. The L4Packs name, logo
                and website design are ours.
              </p>
            </>
          ),
        },
        {
          id: "uploads",
          title: "Creators and uploads",
          body: (
            <ul>
              <li>Only people we approve can upload. We check uploads before they go live, except from creators we trust to publish directly. We can still check those later.</li>
              <li>Only upload what you are allowed to share. You are responsible for your uploads.</li>
              <li>You let us store, show and share your uploads on L4Packs, and edit their details.</li>
              <li>We can refuse or remove any upload, or take away upload access.</li>
            </ul>
          ),
        },
        {
          id: "acceptable-use",
          title: "What you can't do",
          body: (
            <ul>
              <li>Copy the library with bots, scripts or bulk downloads.</li>
              <li>Sell packs, re-upload them as your own or put them behind a paywall.</li>
              <li>Get around download limits, the sponsor page or our security.</li>
              <li>Upload malware, private information about someone, sexual content or anything illegal.</li>
              <li>Harass other people, or pretend to be someone else.</li>
            </ul>
          ),
        },
        {
          id: "closing",
          title: "Suspending and closing accounts",
          body: (
            <p>
              We can suspend or close an account that breaks these terms. You can stop using L4Packs at any time and delete your account
              under Account, Settings. If you think we got it wrong, write to <Email to="support" /> and we will look again.
            </p>
          ),
        },
        {
          id: "sponsors",
          title: "Sponsors and other websites",
          body: (
            <p>
              Some pages show sponsors or link to other sites, such as Mega, Google Drive, YouTube and Discord. We don&apos;t control them
              and aren&apos;t responsible for what they offer.
            </p>
          ),
        },
        {
          id: "liability",
          title: "What we can promise",
          body: (
            <>
              <p>
                We work to keep the site running and the files clean, but we can&apos;t promise that it is always online, free of errors or
                has every pack you need. Packs can change or be removed. Keep your own copies and backups of your projects.
              </p>
              <p>
                As far as the law allows, we aren&apos;t responsible for indirect losses, such as lost work or income. If we do owe you
                something, it is at most what you paid us in the 12 months before the problem. Nothing here limits rights or liability that
                the law doesn&apos;t allow us to limit.
              </p>
            </>
          ),
        },
        {
          id: "law",
          title: "Law and disputes",
          body: (
            <p>
              These terms follow the laws of {operator.country}, and courts in {operator.country} handle disputes. If you are a consumer
              elsewhere, you keep the protection your local law gives you. Please write to us first, most things can be solved by email.
            </p>
          ),
        },
        {
          id: "changes",
          title: "Changes to these terms",
          body: <p>We may update these terms and change the date at the top when we do. For big changes, we post a notice on the site.</p>,
        },
        {
          id: "contact",
          title: "Contact",
          body: (
            <p>
              Questions about these terms: <Email to="support" /> or the <PolicyLink href="/contact#message">contact form</PolicyLink>.
            </p>
          ),
        },
      ]}
    />
  );
}
