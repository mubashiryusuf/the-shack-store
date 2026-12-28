import type { Metadata } from "next";
import { FREE_DELIVERY, WEBSITE_ORDERS } from "@/content/business";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/ui/page-header";
import { Container } from "@/components/ui/container";
import { toOrderDish } from "@/components/order/dish";
import { MenuBoard } from "@/components/menu/menu-board";
import { JsonLd, menuJsonLd } from "@/components/business/json-ld";
import { loadMenu, loadStoreInfo } from "../_lib/queries";

export const metadata: Metadata = pageMetadata({
  title: "Menu and Prices: Burgers, Pizza, Shawarma, Deals",
  description: "The full menu with prices: zinger and smash burgers, pizza, shawarma, wings, wraps, pasta and family deals in Park View City, Lahore. Order on WhatsApp.",
  path: "/menu",
});

export default async function MenuPage() {
  const [sections, info] = await Promise.all([loadMenu(), loadStoreInfo()]);
  return (
    <>
      <PageHeader
        title="Menu"
        description={
          <>
            {WEBSITE_ORDERS ? "Add what you want, then choose when to collect it." : "Add what you want, then send it to us on WhatsApp."} You pay at the counter.
            <span className="mt-2 block">
              {FREE_DELIVERY}: <span className="whitespace-nowrap">{info.phone}</span>.
            </span>
          </>
        }
      />
      {sections.length > 0 ? (
        <>
        <JsonLd data={menuJsonLd(sections)} />
        <MenuBoard
          sections={sections.map((s) => ({
            slug: s.slug,
            name: s.name,
            description: s.description,
            dishes: s.dishes.map(toOrderDish),
          }))}
        />
        </>
      ) : (
        <Container className="py-20 text-lg">
          The menu isn&apos;t online yet. Call {info.phone} and we&apos;ll tell you what&apos;s cooking.
        </Container>
      )}
    </>
  );
}
