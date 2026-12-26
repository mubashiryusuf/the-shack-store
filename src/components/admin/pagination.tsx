import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonClass } from "./ui";
import { cn } from "@/lib/utils";

export type QueryParams = Record<string, string | undefined>;

export function buildHref(basePath: string, params: QueryParams, overrides: QueryParams = {}): string {
  const merged = { ...params, ...overrides };
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v !== undefined && v !== "") qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

/** Normalises Next's searchParams record (string | string[] | undefined) into single strings. */
export function normalizeSearchParams(sp: Record<string, string | string[] | undefined>): QueryParams {
  const out: QueryParams = {};
  for (const [k, v] of Object.entries(sp)) {
    out[k] = Array.isArray(v) ? v[0] : v;
  }
  return out;
}

function pageWindow(page: number, totalPages: number): (number | "gap")[] {
  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev > 1) out.push("gap");
    out.push(p);
    prev = p;
  }
  return out;
}

export function Pagination({
  basePath,
  params,
  page,
  totalPages,
  total,
  limit,
}: {
  basePath: string;
  params: QueryParams;
  page: number;
  totalPages: number;
  total: number;
  limit: number;
}) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const disabled = "pointer-events-none opacity-40";

  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3 text-sm"
      aria-label="Pagination"
    >
      <p className="text-neutral-600">
        {total === 0 ? "No results" : (
          <>
            Showing <span className="font-medium text-neutral-900">{from}</span>–
            <span className="font-medium text-neutral-900">{to}</span> of{" "}
            <span className="font-medium text-neutral-900">{total}</span>
          </>
        )}
      </p>
      {totalPages > 1 ? (
        <div className="flex flex-wrap items-center gap-1">
          <Link
            href={buildHref(basePath, params, { page: String(page - 1) })}
            className={cn(buttonClass("outline", "sm"), page <= 1 && disabled)}
            aria-disabled={page <= 1}
            tabIndex={page <= 1 ? -1 : undefined}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Link>
          {pageWindow(page, totalPages).map((p, i) =>
            p === "gap" ? (
              <span key={`gap-${i}`} className="px-1 text-neutral-400" aria-hidden="true">
                …
              </span>
            ) : (
              <Link
                key={p}
                href={buildHref(basePath, params, { page: String(p) })}
                className={buttonClass(p === page ? "primary" : "ghost", "sm", "min-w-8 px-2")}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}
              >
                {p}
              </Link>
            ),
          )}
          <Link
            href={buildHref(basePath, params, { page: String(page + 1) })}
            className={cn(buttonClass("outline", "sm"), page >= totalPages && disabled)}
            aria-disabled={page >= totalPages}
            tabIndex={page >= totalPages ? -1 : undefined}
            aria-label="Next page"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </nav>
  );
}
