"use client";

import { useState, type FormEvent } from "react";
import { changePasswordSchema } from "@/modules/admin/admin.types";
import { apiClient } from "@/services/api-client";
import { useToast } from "./toast";
import { Button, Card, CardBody, CardHeader, Field, Input, describedBy } from "./ui";
import { useApiErrorHandler, zodIssuesToErrors, type FieldErrors } from "./use-api-error";

export function ChangePasswordForm() {
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    const next: FieldErrors = parsed.success ? {} : zodIssuesToErrors(parsed.error.issues);
    if (!next.currentPassword && !currentPassword) next.currentPassword = "Enter your current password";
    if (newPassword !== confirmPassword) next.confirmPassword = "Passwords do not match";
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await apiClient.post<{ changed: true }>("/auth/change-password", { currentPassword, newPassword });
      toast.success("Password changed. Other sessions have been signed out.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      // A wrong current password comes back as VALIDATION_ERROR with fieldErrors.currentPassword.
      const fe = handleError(error, "Could not change the password.");
      if (Object.keys(fe).length > 0) setErrors(fe);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Change password" description="Use at least 12 characters. Changing your password signs out your other sessions." />
      <CardBody>
        <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4">
          <Field id="currentPassword" label="Current password" error={errors.currentPassword}>
            <Input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              invalid={!!errors.currentPassword}
              aria-describedby={describedBy("currentPassword", errors.currentPassword)}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </Field>
          <Field id="newPassword" label="New password" error={errors.newPassword} hint="At least 12 characters.">
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              invalid={!!errors.newPassword}
              aria-describedby={describedBy("newPassword", errors.newPassword, true)}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </Field>
          <Field id="confirmPassword" label="Confirm new password" error={errors.confirmPassword}>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              invalid={!!errors.confirmPassword}
              aria-describedby={describedBy("confirmPassword", errors.confirmPassword)}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </Field>
          <div>
            <Button type="submit" loading={saving}>
              {saving ? "Updating…" : "Change password"}
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}
