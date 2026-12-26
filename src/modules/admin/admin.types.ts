import { z } from "zod";

export interface AdminUserDTO {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin";
  lastLoginAt: string | null;
}

export const loginSchema = z.object({
  email: z.email("Enter a valid email").max(200).transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1, "Password is required").max(200),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(12, "Use at least 12 characters").max(200),
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: "New password must be different",
    path: ["newPassword"],
  });

export type LoginInput = z.input<typeof loginSchema>;

/** Failed-login lockout policy. */
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
