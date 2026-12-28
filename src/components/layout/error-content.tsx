"use client";

import { useStoreInfo } from "@/components/business/store-info-provider";
import { btn } from "@/components/shack/button";

/** Friendly error UI. Never renders error messages or stack traces. */
export function ErrorContent({ error, retry }: { error: unknown; retry: () => void }) {
  const info = useStoreInfo();
  const digest = error && typeof error === "object" && "digest" in error && typeof error.digest === "string" ? error.digest : null;
  return (
    <section className="flex flex-1 items-center justify-center px-6 pt-36 pb-24 text-center">
      <div>
        <h1 className="display text-4xl text-silver-50 sm:text-6xl">This page didn&apos;t load</h1>
        <p className="mx-auto mt-5 max-w-md text-lg">
          Try again in a moment. To order right now, call{" "}
          <a href={info.telHref} className="font-semibold underline underline-offset-4">
            {info.phone}
          </a>
          .
        </p>
        <button type="button" onClick={() => retry()} className={btn("hot", "mt-8 h-12 px-6")}>
          Try again
        </button>
        {digest ? <p className="mt-8 text-sm text-silver-500">Reference: {digest}</p> : null}
      </div>
    </section>
  );
}
