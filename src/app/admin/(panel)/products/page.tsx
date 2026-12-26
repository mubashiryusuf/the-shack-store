import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, Package, Plus } from "lucide-react";
import { listAdminProducts } from "@/modules/products/product.service";
import { listAdminCategories } from "@/modules/categories/category.service";
import { dishPhoto } from "@/content/food";
import { LOW_STOCK_THRESHOLD, effectivePrice, type ProductDTO } from "@/modules/products/product.types";
import { formatPrice } from "@/lib/utils";
import { Badge, Card, EmptyState, PageHeader, TableWrap, Td, Th, buttonClass } from "@/components/admin/ui";
import { FilterBar, FilterSelect } from "@/components/admin/filter-bar";
import { Pagination, normalizeSearchParams } from "@/components/admin/pagination";
import { ProductRowActions } from "@/components/admin/product-row-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Menu items" };

const STATUSES = ["all", "active", "inactive", "archived"] as const;
const STATUS_LABELS: Record<(typeof STATUSES)[number], string> = {
  all: "All (not archived)",
  active: "Published",
  inactive: "Unpublished",
  archived: "Archived",
};
const PAGE_SIZE = 20;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = normalizeSearchParams(await searchParams);
  const search = params.search?.trim().slice(0, 100) || undefined;
  const categoryId = params.categoryId && /^[a-f\d]{24}$/i.test(params.categoryId) ? params.categoryId : undefined;
  const status = STATUSES.find((s) => s === params.status) ?? "all";
  const lowStock = params.lowStock === "true";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const [result, categories] = await Promise.all([
    listAdminProducts({ search, categoryId, status, lowStock: lowStock ? "true" : undefined, page, limit: PAGE_SIZE }),
    listAdminCategories(),
  ]);

  const cleanParams = {
    search,
    categoryId,
    status: status === "all" ? undefined : status,
    lowStock: lowStock ? "true" : undefined,
  };
  const hasFilters = Boolean(search || categoryId || status !== "all" || lowStock);

  return (
    <>
      <PageHeader
        title="Menu items"
        description="Dishes, prices and what shows on the site."
        actions={
          <Link href="/admin/products/new" className={buttonClass("primary")}>
            <Plus className="size-4" aria-hidden="true" />
            Add menu item
          </Link>
        }
      />

      <Card className="overflow-hidden">
        <FilterBar action="/admin/products" searchValue={search} searchPlaceholder="Search dishes by name" hasFilters={hasFilters}>
          <FilterSelect id="filter-category" name="categoryId" label="Section" defaultValue={categoryId}>
            <option value="">All sections</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect id="filter-status" name="status" label="Status" defaultValue={status}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </FilterSelect>
          <div className="flex h-10 items-center gap-2">
            <input
              id="filter-low-stock"
              type="checkbox"
              name="lowStock"
              value="true"
              defaultChecked={lowStock}
              className="size-4 accent-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            />
            <label htmlFor="filter-low-stock" className="text-sm whitespace-nowrap text-neutral-800">
              Low stock only
            </label>
          </div>
        </FilterBar>

        {result.items.length === 0 ? (
          <EmptyState
            icon={<Package className="size-8" aria-hidden="true" />}
            title={hasFilters ? "No dishes match these filters" : "No dishes yet"}
            description={hasFilters ? "Try a different search or reset the filters." : "Add your first dish to build the menu."}
            action={
              hasFilters ? (
                <Link href="/admin/products" className={buttonClass("outline")}>
                  Reset filters
                </Link>
              ) : (
                <Link href="/admin/products/new" className={buttonClass("primary")}>
                  Add menu item
                </Link>
              )
            }
          />
        ) : (
          <TableWrap label="Menu items">
            <thead>
              <tr>
                <Th>Dish</Th>
                <Th>Section</Th>
                <Th className="text-right">Price</Th>
                <Th className="text-right">Profit each</Th>
                <Th className="text-right">Stock</Th>
                <Th>Status</Th>
                <Th className="text-right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 bg-white">
              {result.items.map((p) => {
                const image = p.images[0];
                const builtIn = image ? null : dishPhoto(p); // what the site shows until a photo is uploaded
                const onSale = effectivePrice(p) < p.price;
                const low = p.stock <= LOW_STOCK_THRESHOLD;
                return (
                  <tr key={p.id} className="hover:bg-neutral-50">
                    <Td className="min-w-[260px]">
                      <div className="flex items-center gap-3">
                        <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-md border border-neutral-200 bg-neutral-50">
                          {image ? (
                            // Plain <img> on purpose: admin previews arbitrary image hosts.
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={image.url} alt="" className="size-full object-cover" loading="lazy" />
                          ) : builtIn ? (
                            <Image src={builtIn} alt="" width={44} height={44} className="size-full object-cover" />
                          ) : (
                            <ImageOff className="size-4 text-neutral-400" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/products/${p.id}/edit`}
                            className="block truncate font-medium text-neutral-900 underline-offset-2 hover:underline"
                          >
                            {p.name}
                          </Link>
                          {p.variants.length > 0 ? (
                            <p className="text-xs text-neutral-500">
                              {p.variants.length} option{p.variants.length === 1 ? "" : "s"}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-neutral-600">{p.category?.name ?? "—"}</Td>
                    <Td className="text-right whitespace-nowrap tabular-nums">
                      {onSale ? (
                        <>
                          <span className="font-medium text-neutral-900">{formatPrice(effectivePrice(p))}</span>
                          <span className="ml-1.5 text-xs text-neutral-500 line-through">{formatPrice(p.price)}</span>
                        </>
                      ) : (
                        <span className="font-medium">{formatPrice(p.price)}</span>
                      )}
                    </Td>
                    <Td className="text-right whitespace-nowrap tabular-nums">
                      <ProfitCell product={p} />
                    </Td>
                    <Td className="text-right tabular-nums">
                      {low ? (
                        <Badge tone={p.stock === 0 ? "red" : "amber"}>{p.stock === 0 ? "Out" : p.stock}</Badge>
                      ) : (
                        p.stock
                      )}
                    </Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {p.isArchived ? (
                          <Badge tone="neutral">Archived</Badge>
                        ) : p.isActive ? (
                          <Badge tone="emerald">Published</Badge>
                        ) : (
                          <Badge tone="neutral">Draft</Badge>
                        )}
                        {p.isFeatured ? <Badge tone="dark">Featured</Badge> : null}
                      </div>
                    </Td>
                    <Td className="text-right">
                      <ProductRowActions
                        product={{ id: p.id, name: p.name, isActive: p.isActive, isFeatured: p.isFeatured, isArchived: p.isArchived }}
                      />
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
        <Pagination
          basePath="/admin/products"
          params={cleanParams}
          page={result.page}
          totalPages={result.totalPages}
          total={result.total}
          limit={result.limit}
        />
      </Card>
    </>
  );
}

/** Profit per piece (selling price − cost). Products with options show the range across options with a cost. */
function ProfitCell({ product }: { product: ProductDTO }) {
  const rows =
    product.variants.length > 0
      ? product.variants.filter((v) => v.isActive && v.costPrice !== null).map((v) => effectivePrice(v) - (v.costPrice ?? 0))
      : product.costPrice !== null
        ? [effectivePrice(product) - product.costPrice]
        : [];
  if (rows.length === 0) return <span className="text-xs text-neutral-400">Add cost</span>;
  const min = Math.min(...rows);
  const max = Math.max(...rows);
  const tone = min < 0 ? "text-red-700" : "text-emerald-700";
  return (
    <span className={`font-medium ${tone}`}>
      {min === max ? formatPrice(min) : `${formatPrice(min)} – ${formatPrice(max)}`}
    </span>
  );
}
