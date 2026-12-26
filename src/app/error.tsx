"use client";

import { ErrorContent } from "@/components/layout/error-content";

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="theme-store flex min-h-dvh flex-1 flex-col font-sans">
      <main className="flex flex-1 flex-col">
        <ErrorContent error={error} retry={retry} />
      </main>
    </div>
  );
}
