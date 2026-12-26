"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, LoaderCircle, LogOut } from "lucide-react";
import {
  CUSTOMER_PASSWORD_MIN,
  customerChangePasswordSchema,
  profileUpdateSchema,
  type CustomerAccountDTO,
} from "@/modules/accounts/account.types";
import { PROVINCES } from "@/modules/orders/order.validation";
import { apiClient } from "@/services/api-client";
import { Button } from "@/components/ui/button";
import { Field, fieldDescribedBy } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { zodIssuesToErrors } from "@/lib/form-errors";
import { FormAlert, PasswordInput, apiErrorMessage, type Errors } from "./form-utils";

function Saved({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <p role="status" className="flex min-h-5 items-center gap-2 text-sm text-silver-300">
      {show ? (
        <>
          <CircleCheck className="size-4" aria-hidden="true" strokeWidth={1.4} />
          {children}
        </>
      ) : null}
    </p>
  );
}

function SubmitLabel({ pending, idle, busy }: { pending: boolean; idle: string; busy: string }) {
  return pending ? (
    <>
      <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" strokeWidth={1.5} />
      {busy}
    </>
  ) : (
    <>{idle}</>
  );
}

type ProfileField = "name" | "phone" | "shippingAddress" | "city" | "province" | "postalCode";

export function ProfileForm({ account }: { account: CustomerAccountDTO }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<ProfileField, string>>({
    name: account.name,
    phone: account.phone,
    shippingAddress: account.shippingAddress,
    city: account.city,
    province: account.province,
    postalCode: account.postalCode,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  const control = (name: ProfileField, hint?: string) => ({
    id: `pf-${name}`,
    name,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = e.target.value;
      setValues((v) => ({ ...v, [name]: value }));
      setSaved(false);
      if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
    },
    invalid: Boolean(errors[name]),
    "aria-describedby": fieldDescribedBy(`pf-${name}`, errors[name], hint),
  });

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    setSaved(false);
    const parsed = profileUpdateSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(zodIssuesToErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await apiClient.patch<CustomerAccountDTO>("/account/me", values);
      setSaved(true);
      router.refresh();
    } catch (error) {
      const { fields, message } = apiErrorMessage(error, "We could not save your details. Please try again.");
      setErrors(fields);
      setFormError(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <FormAlert message={formError} />
      <fieldset disabled={pending} className="grid min-w-0 gap-6 sm:grid-cols-2">
        <Field id="pf-name" label="Full name" required error={errors.name}>
          <Input {...control("name")} autoComplete="name" maxLength={100} required />
        </Field>
        <Field id="pf-phone" label="Phone" required error={errors.phone} hint="e.g. 03001234567">
          <Input {...control("phone", "e.g. 03001234567")} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} required />
        </Field>
        <Field id="pf-email" label="Email" required hint="Your sign-in email can't be changed here." className="sm:col-span-2">
          <Input id="pf-email" value={account.email} readOnly disabled aria-describedby="pf-email-hint" />
        </Field>
        <Field
          id="pf-shippingAddress"
          label="Default delivery address"
          error={errors.shippingAddress}
          hint="Pre-filled at checkout. House / flat number, street, area"
          className="sm:col-span-2"
        >
          <Textarea
            {...control("shippingAddress", "Pre-filled at checkout. House / flat number, street, area")}
            autoComplete="street-address"
            rows={3}
            maxLength={500}
          />
        </Field>
        <Field id="pf-city" label="City" error={errors.city}>
          <Input {...control("city")} autoComplete="address-level2" maxLength={80} />
        </Field>
        <Field id="pf-province" label="Province" error={errors.province}>
          <Select {...control("province")} autoComplete="address-level1">
            <option value="">Select province</option>
            {PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="pf-postalCode" label="Postal code" error={errors.postalCode}>
          <Input {...control("postalCode")} inputMode="numeric" autoComplete="postal-code" maxLength={12} />
        </Field>
        <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit">
            <SubmitLabel pending={pending} idle="Save details" busy="Saving…" />
          </Button>
          <Saved show={saved}>Your details have been saved.</Saved>
        </div>
      </fieldset>
    </form>
  );
}

export function ChangePasswordForm() {
  const [values, setValues] = useState({ currentPassword: "", newPassword: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (name: keyof typeof values) => (value: string) => {
    setValues((v) => ({ ...v, [name]: value }));
    setSaved(false);
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    setSaved(false);
    const parsed = customerChangePasswordSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(zodIssuesToErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setPending(true);
    try {
      await apiClient.post<CustomerAccountDTO>("/account/change-password", values);
      setValues({ currentPassword: "", newPassword: "" });
      setSaved(true);
    } catch (error) {
      const { fields, message } = apiErrorMessage(error, "We could not change your password. Please try again.");
      setErrors(fields);
      setFormError(message);
    } finally {
      setPending(false);
    }
  }

  const hint = `At least ${CUSTOMER_PASSWORD_MIN} characters`;
  return (
    <form onSubmit={onSubmit} noValidate>
      <FormAlert message={formError} />
      <fieldset disabled={pending} className="grid min-w-0 gap-6 sm:grid-cols-2">
        <Field id="cp-currentPassword" label="Current password" required error={errors.currentPassword}>
          <PasswordInput
            id="cp-currentPassword"
            value={values.currentPassword}
            onChange={set("currentPassword")}
            error={errors.currentPassword}
            autoComplete="current-password"
          />
        </Field>
        <Field id="cp-newPassword" label="New password" required error={errors.newPassword} hint={hint}>
          <PasswordInput
            id="cp-newPassword"
            value={values.newPassword}
            onChange={set("newPassword")}
            error={errors.newPassword}
            hint={hint}
            autoComplete="new-password"
          />
        </Field>
        <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit" variant="outline">
            <SubmitLabel pending={pending} idle="Change password" busy="Saving…" />
          </Button>
          <Saved show={saved}>Password changed. Other devices have been signed out.</Saved>
        </div>
      </fieldset>
    </form>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function signOut() {
    setPending(true);
    try {
      await apiClient.post("/account/logout");
    } catch {
      // The cookie is cleared server-side whenever the request reaches us; refresh either way.
    }
    router.replace("/");
    router.refresh();
  }
  return (
    <Button variant="ghost" size="sm" onClick={signOut} disabled={pending}>
      <LogOut className="size-4" aria-hidden="true" strokeWidth={1.4} />
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
