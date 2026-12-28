import type { Metadata } from "next";
import { loadDeals, loadFavourites } from "@/app/(store)/_lib/queries";
import { HomepageForm, type HomepageItem } from "@/components/admin/homepage-form";
import { PageHeader } from "@/components/admin/ui";
import { toOrderDish } from "@/components/order/dish";
import { pickHomeDeals } from "@/content/home";
import type { ProductDTO } from "@/modules/products/product.types";
import { getSettings } from "@/modules/settings/settings.service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Homepage" };

const toItem = (p: ProductDTO): HomepageItem => {
  const { id, name, price, image } = toOrderDish(p);
  return { id, name, price, image };
};

export default async function HomepagePage() {
  const [{ home, updatedAt }, deals, wheel] = await Promise.all([getSettings(), loadDeals(), loadFavourites()]);
  return (
    <>
      <PageHeader title="Homepage" description="Change the words, photos and deals on the first page of your site." />
      <HomepageForm key={updatedAt ?? "new"} home={home} deals={deals.map(toItem)} chosenDeals={pickHomeDeals(deals, home.dealIds).map((d) => d.id)} wheel={wheel.map(toItem)} />
    </>
  );
}
