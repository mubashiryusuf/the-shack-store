import Link from "next/link";
import { Card, buttonClass } from "@/components/admin/ui";

export default function AdminNotFound() {
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <h1 className="text-lg font-semibold text-neutral-900">Not found</h1>
      <p className="mt-1 text-sm text-neutral-600">The record you are looking for does not exist or was deleted.</p>
      <Link href="/admin/dashboard" className={buttonClass("primary", "md", "mt-5")}>
        Back to dashboard
      </Link>
    </Card>
  );
}
