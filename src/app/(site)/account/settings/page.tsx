import type { Metadata } from "next";
import { SettingsView } from "@/components/site/account-views";

export const metadata: Metadata = { title: "Account settings" };

export default function Page() {
  return <SettingsView />;
}
