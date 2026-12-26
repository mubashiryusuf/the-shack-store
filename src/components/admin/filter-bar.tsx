import Link from "next/link";
import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { Button, Input, buttonClass } from "./ui";

/**
 * URL-driven filter form (plain GET form, works without JavaScript).
 * Submitting resets pagination because `page` is not part of the form.
 */
export function FilterBar({
  action,
  searchName = "search",
  searchValue,
  searchPlaceholder,
  children,
  hasFilters,
}: {
  action: string;
  searchName?: string;
  searchValue?: string;
  searchPlaceholder: string;
  children?: ReactNode;
  hasFilters: boolean;
}) {
  return (
    <form method="get" action={action} role="search" className="flex flex-wrap items-end gap-3 border-b border-neutral-200 p-3 sm:p-4">
      <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1">
        <label htmlFor="filter-search" className="sr-only">
          {searchPlaceholder}
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
        <Input
          id="filter-search"
          name={searchName}
          type="search"
          defaultValue={searchValue}
          placeholder={searchPlaceholder}
          className="pl-9"
          maxLength={100}
        />
      </div>
      {children}
      <div className="flex w-full gap-2 sm:w-auto [&>*]:flex-1 sm:[&>*]:flex-none">
        <Button type="submit" variant="primary">
          Apply
        </Button>
        {hasFilters ? (
          <Link href={action} className={buttonClass("outline")}>
            Reset
          </Link>
        ) : null}
      </div>
    </form>
  );
}

export function FilterSelect({
  id,
  name,
  label,
  defaultValue,
  children,
}: {
  id: string;
  name: string;
  label: string;
  defaultValue?: string;
  children: ReactNode;
}) {
  return (
    <div className="w-full sm:w-auto">
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-neutral-600">
        {label}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue ?? ""}
        className="block h-10 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 pr-8 text-sm text-neutral-900 hover:border-neutral-300 focus:border-violet-500 focus:outline-none focus:ring-4 focus:ring-violet-500/20 sm:w-44"
      >
        {children}
      </select>
    </div>
  );
}
