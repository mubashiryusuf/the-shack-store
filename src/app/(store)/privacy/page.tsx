import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { PRIVACY_SECTIONS } from "@/content/legal";
import { PageHeader } from "@/components/ui/page-header";
import { loadStoreInfo } from "../_lib/queries";
import { LegalDocument } from "@/components/legal/legal-document";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description: "What The Shack stores when you place an order, why, and who can see it.",
  path: "/privacy",
});

export default async function PrivacyPage() {
  return (
    <>
      <PageHeader
        title="Privacy"
        description="What we store when you place an order, and why."
      />
      <LegalDocument sections={PRIVACY_SECTIONS} info={await loadStoreInfo()} />
    </>
  );
}
