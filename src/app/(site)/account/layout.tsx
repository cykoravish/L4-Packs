import type { Metadata } from "next";
import { AccountShell } from "@/components/site/account-shell";

// Account pages: private, search engines se bahar
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** /account/* (12 Dec, client point 12): ek hi frame, session browser mein (pages static) */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pt-14">
      <AccountShell>{children}</AccountShell>
    </div>
  );
}
