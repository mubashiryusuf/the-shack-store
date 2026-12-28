import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { TERMS_SECTIONS } from "@/content/legal";
import { PageHeader } from "@/components/ui/page-header";
import { loadStoreInfo } from "../_lib/queries";
import { LegalDocument } from "@/components/legal/legal-document";

export const metadata: Metadata = pageMetadata({
  title: "Terms",
  description:
    "Terms for takeaway orders at The Shack, Park View City, Lahore.",
  path: "/terms",
});

export default async function TermsPage() {
  return (
    <>
      <PageHeader
        title="Terms"
        description={
          <>
            How takeaway orders work here. For what we store about you, see{" "}
            <Link href="/privacy" className="underline underline-offset-4">
              Privacy
            </Link>
            .
          </>
        }
      />
      <LegalDocument sections={TERMS_SECTIONS} info={await loadStoreInfo()} />
    </>
  );
}
