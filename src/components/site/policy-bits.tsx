import { IntentLink as Link } from "@/components/ui/intent-link";
import { operator } from "@/lib/business";
import { emails } from "./site-nav";

// Policy pages ke text ke andar ke links

export function PolicyLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-accent-300 underline-offset-2 hover:underline">
      {children}
    </Link>
  );
}

export function Email({ to }: { to: keyof typeof emails }) {
  return (
    <a href={`mailto:${emails[to]}`} className="text-white underline underline-offset-2 hover:text-accent-200">
      {emails[to]}
    </a>
  );
}

/** "Kaun chalata hai" ki line, har policy mein ek jaisi */
export const operatorLine = `L4Packs is run by ${operator.name}, an individual based in ${operator.country}. It is not a registered company.`;
