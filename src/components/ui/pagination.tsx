import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaginationProps {
  page: number;
  totalPages: number;
  basePath: string;
  /** Current query params (without page); preserved on every link. */
  params?: Record<string, string | undefined>;
}

function hrefFor(basePath: string, params: Record<string, string | undefined>, page: number) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && k !== "page") qs.set(k, v);
  }
  if (page > 1) qs.set("page", String(page));
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

/** Compact page list: 1 … (p-1) p (p+1) … N */
function pageList(page: number, totalPages: number): Array<number | "gap"> {
  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out: Array<number | "gap"> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

export function Pagination({ page, totalPages, basePath, params = {} }: PaginationProps) {
  if (totalPages <= 1) return null;
  const linkBase =
    "inline-flex h-10 min-w-10 items-center justify-center border px-3 text-xs tracking-[0.14em] transition-colors";
  return (
    <nav aria-label="Pagination" className="mt-16 flex items-center justify-center gap-2">
      {page > 1 ? (
        <Link
          href={hrefFor(basePath, params, page - 1)}
          className={cn(linkBase, "border-ink-500 text-silver-200 hover:border-silver-300")}
          rel="prev"
        >
          <ChevronLeft className="size-4" aria-hidden="true" strokeWidth={1.5} />
          <span className="sr-only">Previous page</span>
        </Link>
      ) : null}
      <ul className="flex items-center gap-2">
        {pageList(page, totalPages).map((p, i) =>
          p === "gap" ? (
            <li key={`gap-${i}`} className="px-1 text-silver-600" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={p}>
              <Link
                href={hrefFor(basePath, params, p)}
                aria-current={p === page ? "page" : undefined}
                aria-label={`Page ${p}`}
                className={cn(
                  linkBase,
                  p === page
                    ? "border-silver-100 bg-silver-100 text-ink-950"
                    : "border-ink-500 text-silver-200 hover:border-silver-300",
                )}
              >
                {p}
              </Link>
            </li>
          ),
        )}
      </ul>
      {page < totalPages ? (
        <Link
          href={hrefFor(basePath, params, page + 1)}
          className={cn(linkBase, "border-ink-500 text-silver-200 hover:border-silver-300")}
          rel="next"
        >
          <ChevronRight className="size-4" aria-hidden="true" strokeWidth={1.5} />
          <span className="sr-only">Next page</span>
        </Link>
      ) : null}
    </nav>
  );
}
