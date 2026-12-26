"use client";

import { ErrorContent } from "@/components/layout/error-content";

export default function StoreError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorContent error={error} retry={retry} />;
}
