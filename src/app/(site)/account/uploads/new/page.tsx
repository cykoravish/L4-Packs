import type { Metadata } from "next";
import { UploadForm } from "@/components/site/upload-form";

export const metadata: Metadata = { title: "Upload a pack" };

export default function Page() {
  return <UploadForm />;
}
