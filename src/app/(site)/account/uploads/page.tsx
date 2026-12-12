import type { Metadata } from "next";
import { UploadsView } from "@/components/site/account-views";

export const metadata: Metadata = { title: "My uploads" };

export default function Page() {
  return <UploadsView />;
}
