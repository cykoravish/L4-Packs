import type { Metadata } from "next";
import { LegalPage } from "@/components/site/info";
import { Email, operatorLine, PolicyLink } from "@/components/site/policy-bits";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Refund and Cancellation Policy",
  description: "When L4Packs refunds a payment, when it doesn't, how to cancel Premium and how to ask for help with a payment.",
  path: "/refunds",
});

/** Rules client ne tay kiye (17 Dec): refund nahi, siwaye duplicate / failed payment / access na milne ke, aur jahan kanoon kahe. */
export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund and Cancellation Policy"
      path="/refunds"
      intro={
        <p>
          This policy covers payments made on l4packs.com for L4 Premium and any digital products we sell. {operatorLine} In this
          policy, “we” means L4Packs.
        </p>
      }
      sections={[
        {
          id: "no-refunds",
          title: "No refunds after a successful purchase",
          body: (
            <>
              <p>
                Premium and digital products are available right after you pay, and they can&apos;t be returned. Once a payment went
                through and your access is active, we don&apos;t refund it. This includes:
              </p>
              <ul>
                <li>changing your mind after buying,</li>
                <li>not using Premium, or using it only a little,</li>
                <li>a pack, character or title we don&apos;t have. You can search the whole library for free before you buy,</li>
                <li>an account closed for breaking our <PolicyLink href="/terms">terms</PolicyLink>.</li>
              </ul>
            </>
          ),
        },
        {
          id: "when-we-refund",
          title: "When we fix it or refund you",
          body: (
            <ul>
              <li>
                <strong>You were charged twice.</strong> We refund the extra payment in full.
              </li>
              <li>
                <strong>The payment failed, but money left your account.</strong> Your bank usually sends it back by itself. If it
                reached us, we activate your purchase or refund it, whichever you prefer.
              </li>
              <li>
                <strong>You paid but didn&apos;t get access.</strong> We activate it. If we can&apos;t, you get a full refund.
              </li>
              <li>
                <strong>We stop offering Premium while you have paid time left.</strong> We refund the part you couldn&apos;t use.
              </li>
            </ul>
          ),
        },
        {
          id: "how-to-ask",
          title: "How to ask for help with a payment",
          body: (
            <>
              <p>
                Email <Email to="support" /> or use the <PolicyLink href="/contact#message">contact form</PolicyLink>. Please write as
                soon as you notice the problem, and include:
              </p>
              <ul>
                <li>your Discord username on L4Packs,</li>
                <li>the payment ID from your receipt, or the date and amount,</li>
                <li>what went wrong.</li>
              </ul>
              <p>Never send us your card number, PIN, OTP or password. We don&apos;t need them and will never ask.</p>
            </>
          ),
        },
        {
          id: "timing",
          title: "How long a refund takes",
          body: (
            <p>
              We aim to reply within 3 working days. An approved refund goes back to the payment method you used. Banks and card
              companies usually need 5 to 10 working days to show it. We refund the amount you paid to us. Fees or exchange rate
              differences charged by your bank are outside our control.
            </p>
          ),
        },
        {
          id: "cancel",
          title: "Cancelling Premium",
          body: (
            <>
              <p>
                You can stop Premium at any time by writing to <Email to="support" />. You keep Premium until the end of the period you
                paid for. After that your account goes back to the free plan, and your download history stays.
              </p>
              <p>
                Cancelling stops future payments. It doesn&apos;t refund the current period. If a plan renews by itself, we tell you
                that clearly before you pay.
              </p>
            </>
          ),
        },
        {
          id: "chargebacks",
          title: "Before you open a dispute",
          body: (
            <p>
              Please contact us before you dispute a payment with your bank. Most problems are quicker to fix directly. We may pause
              Premium on an account while a dispute is open.
            </p>
          ),
        },
        {
          id: "law",
          title: "Your legal rights",
          body: (
            <>
              <p>
                Some countries give buyers rights that a policy can&apos;t take away, for example when a digital service is faulty or
                isn&apos;t what was described. Nothing here limits those rights. Where the law gives you a refund, you get it.
              </p>
              <p>
                In the EU, the UK and some other places you can normally withdraw from an online purchase within 14 days. For digital
                content that right can end once you agree to get access immediately. If that applies to you, we ask for your agreement
                before you pay.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
