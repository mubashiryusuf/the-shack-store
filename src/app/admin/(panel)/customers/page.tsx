import type { Metadata } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { listCustomers } from "@/modules/customers/customer.service";
import { formatDateTime, formatPrice } from "@/lib/utils";
import { Card, EmptyState, PageHeader, TableWrap, Td, Th, buttonClass } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/filter-bar";
import { Pagination, normalizeSearchParams } from "@/components/admin/pagination";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Customers" };

const PAGE_SIZE = 20;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = normalizeSearchParams(await searchParams);
  const search = params.search?.trim().slice(0, 100) || undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const result = await listCustomers({ search, page, limit: PAGE_SIZE });

  return (
    <>
      <PageHeader
        title="Customers"
        description="Built from order history and grouped by phone number. Total spent follows the dashboard revenue definition."
      />
      <Card className="overflow-hidden">
        <FilterBar action="/admin/customers" searchValue={search} searchPlaceholder="Search name, phone, email or city" hasFilters={Boolean(search)} />
        {result.items.length === 0 ? (
          <EmptyState
            icon={<Users className="size-8" aria-hidden="true" />}
            title={search ? "No customers match your search" : "No customers yet"}
            description={search ? "Try a different name or phone number." : "Customers appear here after their first order."}
            action={
              search ? (
                <Link href="/admin/customers" className={buttonClass("outline")}>
                  Clear search
                </Link>
              ) : undefined
            }
          />
        ) : (
          <TableWrap label="Customers">
            <thead>
              <tr>
                <Th>Customer</Th>
                <Th>Phone</Th>
                <Th>Email</Th>
                <Th>City</Th>
                <Th className="text-right">Orders</Th>
                <Th className="text-right">Total spent</Th>
                <Th>Last order</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 bg-white">
              {result.items.map((c) => (
                <tr key={c.phone} className="hover:bg-neutral-50">
                  <Td className="min-w-[160px] font-medium">{c.name}</Td>
                  <Td className="whitespace-nowrap tabular-nums">
                    <Link
                      href={`/admin/orders?search=${encodeURIComponent(c.phone)}`}
                      className="underline-offset-2 hover:underline"
                      aria-label={`View orders for ${c.name} (${c.phone})`}
                    >
                      {c.phone}
                    </Link>
                  </Td>
                  <Td className="text-neutral-600">{c.email || <span className="text-neutral-400">—</span>}</Td>
                  <Td className="text-neutral-600">{c.city}</Td>
                  <Td className="text-right tabular-nums">
                    <Link href={`/admin/orders?search=${encodeURIComponent(c.phone)}`} className="underline-offset-2 hover:underline">
                      {c.orderCount}
                    </Link>
                  </Td>
                  <Td className="text-right font-medium whitespace-nowrap tabular-nums">{formatPrice(c.totalSpent)}</Td>
                  <Td className="whitespace-nowrap text-neutral-600">{c.lastOrderAt ? formatDateTime(c.lastOrderAt) : "—"}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
        <Pagination
          basePath="/admin/customers"
          params={{ search }}
          page={result.page}
          totalPages={result.totalPages}
          total={result.total}
          limit={result.limit}
        />
      </Card>
    </>
  );
}
