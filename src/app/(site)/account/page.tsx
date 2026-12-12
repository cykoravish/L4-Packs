import type { Metadata } from "next";
import { ProfileView } from "@/components/site/account-views";

export const metadata: Metadata = { title: "Your account" };

export default function Page() {
  return <ProfileView />;
}
