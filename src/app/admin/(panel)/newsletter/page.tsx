import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { listSubscribers } from "@/modules/newsletter/newsletter.service";
import { getSettings } from "@/modules/settings/settings.service";
import { formatDateTime } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader, TableWrap, Td, Th } from "@/components/admin/ui";
import { Pagination, normalizeSearchParams } from "@/components/admin/pagination";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Newsletter" };

const PAGE_SIZE = 50;

export default async function NewsletterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = normalizeSearchParams(await searchParams);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const [result, settings] = await Promise.all([listSubscribers({ page, limit: PAGE_SIZE }), getSettings()]);

  return (
    <>
      <PageHeader title="Newsletter" description="Email addresses that subscribed through the store." />

      <div
        className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
          settings.newsletterEnabled ? "border-emerald-300 bg-emerald-50 text-emerald-950" : "border-amber-300 bg-amber-50 text-amber-950"
        }`}
        role="status"
      >
        <p className="flex items-center gap-2">
          <Badge tone={settings.newsletterEnabled ? "emerald" : "amber"}>{settings.newsletterEnabled ? "Enabled" : "Disabled"}</Badge>
          {settings.newsletterEnabled
            ? "The newsletter sign-up form is shown on the store."
            : "The newsletter sign-up form is hidden and new subscriptions are rejected."}
        </p>
        <Link href="/admin/settings#newsletter" className="font-medium underline underline-offset-2">
          Change in settings
        </Link>
      </div>

      <Card className="overflow-hidden">
        {result.items.length === 0 ? (
          <EmptyState icon={<Mail className="size-8" aria-hidden="true" />} title="No subscribers yet" description="New sign-ups will appear here." />
        ) : (
          <TableWrap label="Newsletter subscribers">
            <thead>
              <tr>
                <Th>Email</Th>
                <Th>Subscribed</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 bg-white">
              {result.items.map((s) => (
                <tr key={s.id} className="hover:bg-neutral-50">
                  <Td>
                    <a href={`mailto:${s.email}`} className="underline-offset-2 hover:underline">
                      {s.email}
                    </a>
                  </Td>
                  <Td className="whitespace-nowrap text-neutral-600">{formatDateTime(s.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
        <Pagination basePath="/admin/newsletter" params={{}} page={result.page} totalPages={result.totalPages} total={result.total} limit={result.limit} />
      </Card>
    </>
  );
}
