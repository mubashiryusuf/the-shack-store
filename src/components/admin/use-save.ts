"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "./toast";
import { useApiErrorHandler, type FieldErrors } from "./use-api-error";

/** Saves something, says so, re-reads the page, and keeps the field errors when it fails. */
export function useSave() {
  const router = useRouter();
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  async function save(request: () => Promise<unknown>, message: string): Promise<boolean> {
    if (saving) return false;
    setSaving(true);
    setErrors({});
    try {
      await request();
      toast.success(message);
      router.refresh();
      return true;
    } catch (error) {
      setErrors(handleError(error, "Could not save. Please try again."));
      return false;
    } finally {
      setSaving(false);
    }
  }
  return { save, saving, errors, clearErrors: () => setErrors({}) };
}
