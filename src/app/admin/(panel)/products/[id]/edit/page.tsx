import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { getProductById } from "@/modules/products/product.service";
import { listAdminCategories } from "@/modules/categories/category.service";
import { formatDateTime } from "@/lib/utils";
import { Badge, PageHeader, buttonClass } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { loadOr404 } from "@/components/admin/load-or-404";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit menu item" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, categories] = await Promise.all([loadOr404(() => getProductById(id)), listAdminCategories()]);

  return (
    <>
      <Link href="/admin/products" className={buttonClass("ghost", "sm", "-ml-3 mb-2")}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        Menu items
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {product.name}
            {product.isArchived ? <Badge>Archived</Badge> : product.isActive ? <Badge tone="emerald">Published</Badge> : <Badge>Draft</Badge>}
          </span>
        }
        description={`Last updated ${formatDateTime(product.updatedAt)}`}
        actions={
          product.isActive && !product.isArchived ? (
            <a href={"/menu"} target="_blank" rel="noopener noreferrer" className={buttonClass("outline", "sm")}>
              <ExternalLink className="size-3.5" aria-hidden="true" />
              View in store
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : null
        }
      />
      <ProductForm
        key={product.updatedAt}
        product={product}
        categories={categories.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive, attributeTemplate: c.attributeTemplate }))}
      />
    </>
  );
}
