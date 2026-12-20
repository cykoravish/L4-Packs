import type { Metadata } from "next";
import { CopyEmail } from "@/components/site/copy-email";
import { CopyrightNotice } from "@/components/site/copyright-notice";
import { LegalPage } from "@/components/site/info";
import { operatorLine, PolicyLink } from "@/components/site/policy-bits";
import { getSiteSettings } from "@/db/queries/site-settings";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "DMCA and Copyright Policy",
  description: "How rights holders can ask L4Packs to remove content, what to include in a notice, and what happens next.",
  path: "/dmca",
});

/** Notice form (admin Reports + email) ya dmca@ pe email (Email Routing, client ke Gmail pe forward) */
export default async function DmcaPage() {
  const { emails } = await getSiteSettings();
  return (
    <LegalPage
      title="DMCA and Copyright Policy"
      path="/dmca"
      intro={
        <p>
          We respect copyright. If you own something on l4packs.com, or act for the owner, you can ask us to remove it. You don&apos;t
          need an account. {operatorLine}
        </p>
      }
      sections={[
        {
          id: "form",
          title: "Send a notice",
          body: (
            <>
              <p>Fill in the form below. It goes straight to our team.</p>
              <CopyrightNotice />
              <p>Or email us with the subject “Copyright removal” and the details listed in the next section:</p>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                <CopyEmail email={emails.dmca} />
              </div>
            </>
          ),
        },
        {
          id: "notice",
          title: "What to include",
          body: (
            <ol>
              <li>Your name, your company if you have one, and your email address.</li>
              <li>The work you own, for example the title of the film, series, game or song.</li>
              <li>The exact l4packs.com links you want removed.</li>
              <li>A statement that you believe in good faith that the owner, its agent or the law hasn&apos;t allowed this use.</li>
              <li>A statement, under penalty of perjury, that your notice is accurate and that you are the owner or allowed to act for the owner.</li>
              <li>Your signature. Typing your full name is enough.</li>
            </ol>
          ),
        },
        {
          id: "next",
          title: "What happens next",
          body: (
            <ul>
              <li>We review your notice and ask you if something is missing.</li>
              <li>If it is complete, we remove the content or block access to it as soon as we can.</li>
              <li>We tell the person who uploaded it, and can share your notice with them.</li>
            </ul>
          ),
        },
        {
          id: "counter",
          title: "If your upload was removed by mistake",
          body: (
            <>
              <p>You can send a counter-notice to the same address. Include:</p>
              <ol>
                <li>Your name, address and email.</li>
                <li>What was removed and the link where it was.</li>
                <li>A statement, under penalty of perjury, that you believe in good faith it was removed by mistake.</li>
                <li>A statement that you accept the courts that are responsible for your address, and documents from the person who sent the notice.</li>
                <li>Your signature. Typing your full name is enough.</li>
              </ol>
              <p>We send it to the person who complained. If they don&apos;t start legal action within 14 working days, we may put the content back.</p>
            </>
          ),
        },
        {
          id: "repeat",
          title: "Repeat infringers",
          body: <p>People who upload infringing content again and again lose their upload access, and we can close their account.</p>,
        },
        {
          id: "false",
          title: "False notices",
          body: <p>Please only send a notice if you are sure. Someone who knowingly sends a false notice can be liable for the damage it causes.</p>,
        },
        {
          id: "other",
          title: "Other questions",
          body: (
            <p>
              For anything that isn&apos;t a copyright notice, use the <PolicyLink href="/contact">contact page</PolicyLink>.
            </p>
          ),
        },
      ]}
    />
  );
}
