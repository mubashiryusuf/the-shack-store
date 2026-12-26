import type { Metadata } from "next";
import { BUSINESS, FREE_DELIVERY } from "@/content/business";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/ui/page-header";
import { Container } from "@/components/ui/container";
import { toOrderDish } from "@/components/order/dish";
import { MenuBoard } from "@/components/menu/menu-board";
import { loadMenu } from "../_lib/queries";

export const metadata: Metadata = pageMetadata({
  title: "Menu",
  description: "Burgers, pizza, shawarmas, wings, wraps, pasta and family deals from The Shack, Park View City, Lahore. Prices and online ordering.",
  path: "/menu",
});

export default async function MenuPage() {
  const sections = await loadMenu();
  return (
    <>
      <PageHeader
        title="Menu"
        description={
          <>
            Add what you want, then choose when to collect it. You pay at the counter.
            <span className="mt-2 block">
              {FREE_DELIVERY}: <span className="whitespace-nowrap">{BUSINESS.phone}</span>.
            </span>
          </>
        }
      />
      {sections.length > 0 ? (
        <MenuBoard
          sections={sections.map((s) => ({
            slug: s.slug,
            name: s.name,
            description: s.description,
            dishes: s.dishes.map(toOrderDish),
          }))}
        />
      ) : (
        <Container className="py-20 text-lg">
          The menu isn&apos;t online yet. Call {BUSINESS.phone} and we&apos;ll tell you what&apos;s cooking.
        </Container>
      )}
    </>
  );
}
