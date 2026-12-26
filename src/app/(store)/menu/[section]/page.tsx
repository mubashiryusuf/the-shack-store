import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sectionSeo } from "@/content/section-seo";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/ui/page-header";
import { JsonLd, breadcrumbJsonLd, menuJsonLd } from "@/components/business/json-ld";
import { MenuBoard } from "@/components/menu/menu-board";
import { basketKey } from "@/components/order/basket-key";
import { toOrderDish } from "@/components/order/dish";
import { loadMenu } from "../../_lib/queries";

type Props = { params: Promise<{ section: string }> };

const findSection = async ({ params }: Props) => {
  const { section: slug } = await params;
  const sections = await loadMenu();
  return { sections, section: sections.find((s) => s.slug === slug) };
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { section } = await findSection(props);
  return section ? pageMetadata({ ...sectionSeo(section), path: `/menu/${section.slug}` }) : {};
}

/** One menu section on its own page, so a search for e.g. "pizza Park View City" has a page to land on. */
export default async function MenuSectionPage(props: Props) {
  const { sections, section } = await findSection(props);
  if (!section) notFound();
  const all = sections.flatMap((s) => s.dishes).map(toOrderDish);
  const prices = Object.fromEntries(all.flatMap((d) => (d.options.length ? d.options.map((o) => [basketKey(d.id, o.sku), o.price]) : [[d.id, d.price]])));
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(section)} />
      <JsonLd data={menuJsonLd([section], `/menu/${section.slug}`)} />
      <PageHeader title={section.name} description={<p>{sectionSeo(section).description}</p>} />
      <MenuBoard
        key={section.slug}
        sections={[{ slug: section.slug, name: section.name, description: section.description, dishes: section.dishes.map(toOrderDish) }]}
        pages={sections.map(({ slug, name }) => ({ slug, name }))}
        prices={prices}
      />
    </>
  );
}
