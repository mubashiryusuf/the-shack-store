import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { listAdminCategories } from "@/modules/categories/category.service";
import { PageHeader, buttonClass } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Add menu item" };

export default async function NewProductPage() {
  const categories = await listAdminCategories();
  return (
    <>
      <Link href="/admin/products" className={buttonClass("ghost", "sm", "-ml-3 mb-2")}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        Menu items
      </Link>
      <PageHeader title="Add menu item" description="Dishes are saved as drafts unless you tick Published." />
      <ProductForm
        categories={categories.map((c) => ({ id: c.id, name: c.name, isActive: c.isActive, attributeTemplate: c.attributeTemplate }))}
      />
    </>
  );
}
