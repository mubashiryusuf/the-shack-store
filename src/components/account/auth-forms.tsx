"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import {
  CUSTOMER_PASSWORD_MIN,
  customerLoginSchema,
  registerSchema,
  type CustomerAccountDTO,
} from "@/modules/accounts/account.types";
import { zodIssuesToErrors } from "@/lib/form-errors";
import { apiClient } from "@/services/api-client";
import { Button } from "@/components/ui/button";
import { Field, fieldDescribedBy } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormAlert, PasswordInput, apiErrorMessage, type Errors } from "./form-utils";

export function CustomerLoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    const parsed = customerLoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(zodIssuesToErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await apiClient.post<CustomerAccountDTO>("/account/login", parsed.data);
      router.replace(next);
      router.refresh();
    } catch (error) {
      setPending(false);
      const { fields, message } = apiErrorMessage(error, "Sign-in failed. Please try again.");
      setErrors(fields);
      setFormError(message);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormAlert message={formError} />
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-6">
        <Field id="login-email" label="Email" required error={errors.email}>
          <Input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            maxLength={200}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={Boolean(errors.email)}
            aria-describedby={fieldDescribedBy("login-email", errors.email)}
          />
        </Field>
        <Field id="login-password" label="Password" required error={errors.password}>
          <PasswordInput id="login-password" value={password} onChange={setPassword} error={errors.password} autoComplete="current-password" />
        </Field>
        <Button type="submit" size="lg" fullWidth>
          {pending ? (
            <>
              <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" strokeWidth={1.5} />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </Button>
      </fieldset>
      <p className="mt-8 text-center text-sm text-silver-400">
        New to The Shack?{" "}
        <Link href={`/account/register?next=${encodeURIComponent(next)}`} className="text-silver-100 underline underline-offset-4 hover:text-white">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function CustomerRegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const [values, setValues] = useState({ name: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const set = (name: keyof typeof values) => (value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(zodIssuesToErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await apiClient.post<CustomerAccountDTO>("/account/register", values);
      router.replace(next);
      router.refresh();
    } catch (error) {
      setPending(false);
      const { fields, message } = apiErrorMessage(error, "We could not create your account. Please try again.");
      setErrors(fields);
      setFormError(message);
    }
  }

  const passwordHint = `At least ${CUSTOMER_PASSWORD_MIN} characters`;

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormAlert message={formError} />
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-6">
        <Field id="reg-name" label="Full name" required error={errors.name}>
          <Input
            id="reg-name"
            name="name"
            autoComplete="name"
            required
            maxLength={100}
            value={values.name}
            onChange={(e) => set("name")(e.target.value)}
            invalid={Boolean(errors.name)}
            aria-describedby={fieldDescribedBy("reg-name", errors.name)}
          />
        </Field>
        <Field id="reg-email" label="Email" required error={errors.email}>
          <Input
            id="reg-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            maxLength={200}
            value={values.email}
            onChange={(e) => set("email")(e.target.value)}
            invalid={Boolean(errors.email)}
            aria-describedby={fieldDescribedBy("reg-email", errors.email)}
          />
        </Field>
        <Field id="reg-phone" label="Phone" required error={errors.phone} hint="e.g. 03001234567">
          <Input
            id="reg-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            maxLength={20}
            value={values.phone}
            onChange={(e) => set("phone")(e.target.value)}
            invalid={Boolean(errors.phone)}
            aria-describedby={fieldDescribedBy("reg-phone", errors.phone, "e.g. 03001234567")}
          />
        </Field>
        <Field id="reg-password" label="Password" required error={errors.password} hint={passwordHint}>
          <PasswordInput
            id="reg-password"
            value={values.password}
            onChange={set("password")}
            error={errors.password}
            hint={passwordHint}
            autoComplete="new-password"
          />
        </Field>
        <Button type="submit" size="lg" fullWidth>
          {pending ? (
            <>
              <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" strokeWidth={1.5} />
              Creating account…
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </fieldset>
      <p className="mt-8 text-center text-sm text-silver-400">
        Already have an account?{" "}
        <Link href={`/account/login?next=${encodeURIComponent(next)}`} className="text-silver-100 underline underline-offset-4 hover:text-white">
          Sign in
        </Link>
      </p>
    </form>
  );
}
