import { IntentLink as Link } from "@/components/ui/intent-link";
import { operator } from "@/lib/business";
import { getSiteSettings } from "@/db/queries/site-config";
import type { EmailKey } from "@/lib/site-settings";

// Policy pages ke text ke andar ke links

export function PolicyLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-accent-300 underline-offset-2 hover:underline">
      {children}
    </Link>
  );
}

/** Policy text ka email (admin → Settings). Server component */
export async function Email({ to }: { to: EmailKey }) {
  const { emails } = await getSiteSettings();
  return (
    <a href={`mailto:${emails[to]}`} className="text-white underline underline-offset-2 hover:text-accent-200">
      {emails[to]}
    </a>
  );
}

/** "Kaun chalata hai" ki line asli naam ke saath: sirf Terms, Privacy, Refunds */
export const operatorLine = `L4Packs is run by ${operator.name}, an individual based in ${operator.country}. It is not a registered company.`;

/** Wahi line brand naam se: Contact, DMCA, Delivery */
export const brandLine = `L4Packs is run by ${operator.brand}, based in ${operator.country}.`;
