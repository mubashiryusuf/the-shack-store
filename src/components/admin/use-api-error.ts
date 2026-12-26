"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ApiClientError } from "@/services/api-client";
import { firstErrors, type FieldErrors } from "@/lib/form-errors";
import { useToast } from "./toast";

export { firstErrors, zodIssuesToErrors, type FieldErrors } from "@/lib/form-errors";

/**
 * Shared error handling for admin mutations:
 *  - 401 → redirect to the login page (session expired / revoked)
 *  - otherwise → error toast; returns server field errors for inline display.
 */
export function useApiErrorHandler() {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();

  return useCallback(
    (error: unknown, fallback = "Something went wrong. Please try again."): FieldErrors => {
      if (error instanceof ApiClientError) {
        if (error.status === 401) {
          toast.error("Your session has expired. Please sign in again.");
          router.replace(`/admin/login?next=${encodeURIComponent(pathname || "/admin/dashboard")}`);
          return {};
        }
        toast.error(error.message || fallback);
        return firstErrors(error.fieldErrors);
      }
      if ((error as Error | undefined)?.name === "AbortError") return {};
      toast.error(fallback);
      return {};
    },
    [router, pathname, toast],
  );
}
