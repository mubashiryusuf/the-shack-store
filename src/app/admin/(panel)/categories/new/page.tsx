import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader, buttonClass } from "@/components/admin/ui";
import { CategoryForm } from "@/components/admin/category-form";

export const metadata: Metadata = { title: "Add menu section" };

export default function NewCategoryPage() {
  return (
    <>
      <Link href="/admin/categories" className={buttonClass("ghost", "sm", "-ml-3 mb-2")}>
        <ChevronLeft className="size-4" aria-hidden="true" />
        Menu sections
      </Link>
      <PageHeader title="Add menu section" />
      <CategoryForm />
    </>
  );
}
