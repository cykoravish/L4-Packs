import type { Metadata } from "next";
import { LegalPage } from "@/components/site/info";
import { Email, operatorLine, PolicyLink } from "@/components/site/policy-bits";
import { operator } from "@/lib/business";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Privacy Policy",
  description: "What L4Packs collects when you log in, download, pay or write to us, why, and the choices you have.",
  path: "/privacy",
});

// Naya tool ya data jode (analytics, payment, Discord bot) toh yeh list bhi update karo
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      path="/privacy"
      intro={
        <p>
          This policy explains what personal data l4packs.com collects and what we do with it. {operatorLine} We collect only what we
          need to run the site, and we don&apos;t sell it.
        </p>
      }
      sections={[
        {
          id: "collect",
          title: "What we collect",
          body: (
            <ul>
              <li><strong>When you log in with Discord:</strong> your Discord ID, name, profile picture and email address. We never see your Discord password.</li>
              <li><strong>While you are logged in:</strong> the IP address and browser of each login, so your account stays secure.</li>
              <li><strong>When you download:</strong> what you downloaded and when, for your history and the free limit. We also keep a scrambled version of your IP address, to spot fake downloads.</li>
              <li><strong>When you take part:</strong> your requests, votes, reports, applications and uploads.</li>
              <li><strong>When you use our Discord server:</strong> your roles there, what you send through our bot (requests, applications, support tickets with their chat) and any moderation action, such as a warning. The bot checks messages for spam but doesn&apos;t save them.</li>
              <li><strong>When you write to us:</strong> your name, email address and message. We also keep a scrambled version of your IP address for a short time to stop spam.</li>
              <li><strong>When you connect Patreon:</strong> your Patreon ID and name, your tier on our page, whether it is active and the next payment date. You pay on Patreon, so we never receive your card details.</li>
            </ul>
          ),
        },
        {
          id: "use",
          title: "How we use it",
          body: (
            <ul>
              <li>To log you in and show your account, history and remaining downloads.</li>
              <li>To activate Premium and help with payments.</li>
              <li>To answer your messages.</li>
              <li>To stop abuse, such as bots, spam and attempts to get around limits.</li>
              <li>To see which packs and pages are popular, using totals.</li>
              <li>To follow the law, for example keeping payment records.</li>
            </ul>
          ),
        },
        {
          id: "cookies",
          title: "Cookies and browser storage",
          body: (
            <p>
              We use a cookie to keep you logged in, and a few small settings saved in your browser. The site needs these to work. We
              don&apos;t use advertising cookies. If we add analytics later, we list it here first.
            </p>
          ),
        },
        {
          id: "sharing",
          title: "Who else handles your data",
          body: (
            <>
              <p>We share data only with the services that help us run the site, and only what they need:</p>
              <ul>
                <li><strong>Cloudflare</strong> hosts the site, its database, files and email forwarding.</li>
                <li><strong>Discord</strong> handles the login.</li>
                <li><strong>Patreon</strong> handles Premium payments.</li>
                <li><strong>MusicBrainz</strong> is asked for song names and covers when a creator uploads music. It gets the song name, not your account.</li>
                <li><strong>Google</strong> hosts the inbox where your messages to us arrive.</li>
              </ul>
              <p>
                If you open a Mega, Google Drive, YouTube or sponsor link, that site has its own privacy policy. Sponsors only get totals
                from us, such as views and clicks. We may also share data when the law requires it.
              </p>
            </>
          ),
        },
        {
          id: "where",
          title: "Where it is stored and for how long",
          body: (
            <>
              <p>These services can store data in countries other than yours. We keep:</p>
              <ul>
                <li>your account and history until you delete your account,</li>
                <li>messages and support tickets for as long as we need them to help you,</li>
                <li>payment records for as long as tax and accounting law requires,</li>
                <li>a record of bans and serious abuse, so they can&apos;t be avoided by deleting an account.</li>
              </ul>
            </>
          ),
        },
        {
          id: "choices",
          title: "Your choices",
          body: (
            <>
              <p>
                You can delete your account yourself under Account, Settings. It is removed after 7 days, and logging in before that keeps
                it. For a copy of your data or a correction, write to <Email to="support" /> from the email address on your account. We
                reply within 30 days and may check that the account is yours.
              </p>
              <p>
                You can also remove L4Packs under Authorized Apps in your Discord settings. Depending on where you live, you may have more
                rights, including complaining to your data protection authority.
              </p>
            </>
          ),
        },
        {
          id: "security",
          title: "Security",
          body: (
            <p>
              The site uses encrypted connections, and only people who need access to personal data have it. No website is completely safe. If
              something happens that puts your data at risk, we tell you as the law requires.
            </p>
          ),
        },
        {
          id: "children",
          title: "Children",
          body: <p>L4Packs is not for children under 13. If you think a child gave us personal data, write to us and we delete it.</p>,
        },
        {
          id: "changes",
          title: "Changes",
          body: <p>If this policy changes, we update the date at the top. For big changes, we post a notice on the site.</p>,
        },
        {
          id: "contact",
          title: "Contact and complaints",
          body: (
            <p>
              Privacy questions and complaints go to {operator.name} at <Email to="support" />, or through the{" "}
              <PolicyLink href="/contact#message">contact form</PolicyLink>.
            </p>
          ),
        },
      ]}
    />
  );
}
