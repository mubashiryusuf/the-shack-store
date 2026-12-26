"use client";

import { useState } from "react";
import { CircleExclamationPoint, Eye, EyeOff } from "lucide-react";
import { firstErrors, type FieldErrors } from "@/lib/form-errors";
import { ApiClientError } from "@/services/api-client";
import { fieldDescribedBy } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** Shared pieces of the storefront account / tracking forms. */

export type Errors = Partial<FieldErrors>;

export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="mb-8 flex gap-3 border border-danger/50 p-4 text-sm text-danger">
      <CircleExclamationPoint className="mt-0.5 size-4 shrink-0" aria-hidden="true" strokeWidth={1.5} />
      <p>{message}</p>
    </div>
  );
}

export function PasswordInput({
  id,
  value,
  onChange,
  error,
  hint,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  autoComplete: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        name={id}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        required
        maxLength={200}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        invalid={Boolean(error)}
        aria-describedby={fieldDescribedBy(id, error, hint)}
        className="pr-12"
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-silver-400 hover:text-silver-50"
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
      >
        {show ? <EyeOff className="size-4" aria-hidden="true" strokeWidth={1.4} /> : <Eye className="size-4" aria-hidden="true" strokeWidth={1.4} />}
      </button>
    </div>
  );
}

/** Split an API failure into inline field errors and/or a form-level message. */
export function apiErrorMessage(error: unknown, fallback: string): { fields: Errors; message: string | null } {
  if (!(error instanceof ApiClientError)) return { fields: {}, message: fallback };
  if (error.code === "VALIDATION_ERROR") {
    const fields = firstErrors(error.fieldErrors);
    return { fields, message: Object.keys(fields).length > 0 ? null : error.message };
  }
  return { fields: {}, message: error.message || fallback };
}
