import type { Metadata } from "next";
import Link from "next/link";
import { Boxes } from "lucide-react";
import { loadMenu } from "@/app/(store)/_lib/queries";
import { basketKey } from "@/components/order/basket-key";
import { RecipeEditor } from "@/components/admin/recipe-editor";
import { StockList } from "@/components/admin/stock-list";
import { Card, EmptyState, PageHeader, buttonClass } from "@/components/admin/ui";
import { tradingNow } from "@/modules/pickups/pickup.rules";
import { getRecipes, listStock } from "@/modules/stock/stock.service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Stock" };

export default async function StockPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const dishes = (await searchParams).view === "dishes";
  const stock = await listStock();
  const tab = (active: boolean) => buttonClass(active ? "primary" : "secondary");
  return (
    <>
      <PageHeader title="Stock" description={dishes ? "Set what each menu item uses. Each sale then takes it out of the stock by itself." : "What is in the kitchen. Sales take out what each menu item uses; update oil, sauce and spices yourself."} />
      <nav aria-label="Stock views" className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/stock" aria-current={dishes ? undefined : "page"} className={tab(!dishes)}>
          Stock list
        </Link>
        <Link href="/admin/stock?view=dishes" aria-current={dishes ? "page" : undefined} className={tab(dishes)}>
          What each item uses
        </Link>
      </nav>
      {!dishes ? (
        <StockList items={stock} today={tradingNow().date} />
      ) : stock.length === 0 ? (
        <Card>
          <EmptyState icon={<Boxes className="size-6" aria-hidden="true" />} title="Add your stock list first" description="Then you can say that a zinger uses 1 bun, 1 chicken piece and 1 box." action={<Link href="/admin/stock" className={buttonClass()}>Go to the stock list</Link>} />
        </Card>
      ) : (
        <Recipes stock={stock} />
      )}
    </>
  );
}

async function Recipes({ stock }: { stock: Awaited<ReturnType<typeof listStock>> }) {
  const [menu, recipes] = await Promise.all([loadMenu(), getRecipes()]);
  const sections = menu.map((s) => ({
    slug: s.slug,
    name: s.name,
    dishes: s.dishes.map((d) => {
      const sizes = d.variants.filter((v) => v.isActive).map((v) => ({ key: basketKey(d.id, v.sku), name: v.name }));
      return { id: d.id, name: d.name, sizes: sizes.length ? sizes : [{ key: d.id, name: "" }] };
    }),
  }));
  return <RecipeEditor sections={sections} recipes={recipes} stock={stock} />;
}
