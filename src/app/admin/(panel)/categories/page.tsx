import type { Metadata } from "next";
import Link from "next/link";
import { FolderTree, ImageOff, Pencil, Plus } from "lucide-react";
import { listAdminCategories } from "@/modules/categories/category.service";
import { Badge, Card, EmptyState, PageHeader, TableWrap, Td, Th, buttonClass } from "@/components/admin/ui";
import { CategoryDeleteButton } from "@/components/admin/category-delete-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Menu sections" };

export default async function CategoriesPage() {
  const categories = await listAdminCategories();

  return (
    <>
      <PageHeader
        title="Menu sections"
        description="The headings on the menu page, in order."
        actions={
          <Link href="/admin/categories/new" className={buttonClass("primary")}>
            <Plus className="size-4" aria-hidden="true" />
            New section
          </Link>
        }
      />
      <Card className="overflow-hidden">
        {categories.length === 0 ? (
          <EmptyState
            icon={<FolderTree className="size-8" aria-hidden="true" />}
            title="No sections yet"
            description="Add a section before adding menu items."
            action={
              <Link href="/admin/categories/new" className={buttonClass("primary")}>
                New section
              </Link>
            }
          />
        ) : (
          <TableWrap label="Menu sections">
            <thead>
              <tr>
                <Th>Section</Th>
                <Th>Slug</Th>
                <Th className="text-right">Items</Th>
                <Th className="text-right">Sort order</Th>
                <Th>Status</Th>
                <Th className="text-right">
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 bg-white">
              {categories.map((c) => (
                <tr key={c.id} className="hover:bg-neutral-50">
                  <Td className="min-w-[220px]">
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-neutral-200 bg-neutral-50">
                        {c.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.image} alt="" className="size-full object-cover" loading="lazy" />
                        ) : (
                          <ImageOff className="size-4 text-neutral-400" aria-hidden="true" />
                        )}
                      </div>
                      <Link href={`/admin/categories/${c.id}/edit`} className="font-medium text-neutral-900 underline-offset-2 hover:underline">
                        {c.name}
                      </Link>
                    </div>
                  </Td>
                  <Td className="font-mono text-xs text-neutral-600">{c.slug}</Td>
                  <Td className="text-right tabular-nums">
                    {(c.productCount ?? 0) > 0 ? (
                      <Link href={`/admin/products?categoryId=${c.id}`} className="underline-offset-2 hover:underline">
                        {c.productCount}
                      </Link>
                    ) : (
                      0
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">{c.sortOrder}</Td>
                  <Td>{c.isActive ? <Badge tone="emerald">Active</Badge> : <Badge>Inactive</Badge>}</Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/admin/categories/${c.id}/edit`}
                        className="inline-flex size-8 items-center justify-center rounded-md text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                        aria-label={`Edit ${c.name}`}
                        title="Edit"
                      >
                        <Pencil className="size-4" aria-hidden="true" />
                      </Link>
                      <CategoryDeleteButton id={c.id} name={c.name} productCount={c.productCount} />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>
    </>
  );
}
