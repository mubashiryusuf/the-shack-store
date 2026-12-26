"use client";

import { usePathname } from "next/navigation";

/** Renders its children everywhere except on the given routes (and their sub-routes). */
export function HideOnRoutes({ routes, children }: { routes: readonly string[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const hidden = routes.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  return hidden ? null : children;
}
