"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { Button, Card } from "@/components/admin/ui";

export default function AdminPanelError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <TriangleAlert className="mx-auto size-8 text-red-700" aria-hidden="true" />
      <h1 className="mt-3 text-lg font-semibold text-neutral-900">This page could not be loaded</h1>
      <p className="mt-1 text-sm text-neutral-600">
        A server error occurred while loading data. Check the database connection and try again.
      </p>
      {digest ? <p className="mt-2 font-mono text-xs text-neutral-400">Reference: {digest}</p> : null}
      <Button className="mt-5" onClick={() => retry()}>
        Try again
      </Button>
    </Card>
  );
}
