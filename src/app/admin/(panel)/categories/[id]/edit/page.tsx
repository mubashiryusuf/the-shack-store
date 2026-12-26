import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getCategoryById } from "@/modules/categories/category.service";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, buttonClass } from "@/components/admin/ui";
import { CategoryForm } from "@/components/admin/category-form";
import { loadOr404 } from "@/components/admin/load-or-404";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit menu section" };

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const category = await loadOr404(() => getCategoryById(id));

  return (
    <>
      <Link href="/admin/categories" className={buttonClass("ghost", "sm", "-ml-3 mb-2")}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        Menu sections
      </Link>
      <PageHeader title={category.name} description={`Last updated ${formatDateTime(category.updatedAt)}`} />
      <CategoryForm key={category.updatedAt} category={category} />
    </>
  );
}
