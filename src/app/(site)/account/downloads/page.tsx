import type { Metadata } from "next";
import { DownloadsView } from "@/components/site/account-views";

export const metadata: Metadata = { title: "Download history" };

export default function Page() {
  return <DownloadsView />;
}
