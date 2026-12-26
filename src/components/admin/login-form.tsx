"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, TriangleAlert } from "lucide-react";
import { loginSchema, type AdminUserDTO } from "@/modules/admin/admin.types";
import { ApiClientError, apiClient } from "@/services/api-client";
import { safeAdminRedirect } from "@/lib/utils";
import { Button, Field, Input, describedBy } from "./ui";
import { zodIssuesToErrors, type FieldErrors } from "./use-api-error";

function safeNext(next: string | undefined): string {
  return safeAdminRedirect(next) ?? "/admin/dashboard";
}

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(zodIssuesToErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await apiClient.post<AdminUserDTO>("/auth/login", parsed.data);
      router.replace(safeNext(next));
      router.refresh();
    } catch (error) {
      setPending(false);
      if (error instanceof ApiClientError) {
        if (error.status === 429 || error.code === "RATE_LIMITED") {
          setFormError(error.message || "Too many sign-in attempts. Please wait a few minutes and try again.");
        } else if (error.code === "VALIDATION_ERROR") {
          const fe = error.fieldErrors;
          setErrors({ email: fe.email?.[0] ?? "", password: fe.password?.[0] ?? "" });
          setFormError(error.message);
        } else {
          setFormError(error.message || "Sign-in failed. Please try again.");
        }
      } else {
        setFormError("Sign-in failed. Please try again.");
      }
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {formError ? (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{formError}</p>
        </div>
      ) : null}

      <Field id="email" label="Email" error={errors.email || undefined}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          autoFocus
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          invalid={!!errors.email}
          aria-describedby={describedBy("email", errors.email || undefined)}
        />
      </Field>

      <Field id="password" label="Password" error={errors.password || undefined}>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!errors.password}
            aria-describedby={describedBy("password", errors.password || undefined)}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-neutral-500 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 rounded-r-md"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </Field>

      <Button type="submit" className="w-full" loading={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
