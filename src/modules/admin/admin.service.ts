import { z } from "zod";
import { signSession, type SessionPayload } from "@/lib/auth";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { DUMMY_HASH, hashPassword, verifyPassword } from "@/lib/password";
import { fieldError, objectIdSchema, parseOrThrow } from "@/lib/validations";
import type { AdminUserDoc } from "./admin.model";
import {
  countAdmins,
  findAdminById,
  findAdminByEmailWithPassword,
  findAdminByIdWithPassword,
  incrementFailedLogins,
  incrementSessionVersion,
  insertAdmin,
  lockAdmin,
  recordSuccessfulLogin,
  updatePasswordHash,
} from "./admin.repository";
import { LOCKOUT_MINUTES, MAX_FAILED_LOGINS, changePasswordSchema, loginSchema, type AdminUserDTO } from "./admin.types";

const INVALID_CREDENTIALS = "Invalid email or password";

export function toAdminUserDTO(doc: AdminUserDoc): AdminUserDTO {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    role: doc.role,
    lastLoginAt: doc.lastLoginAt ? new Date(doc.lastLoginAt).toISOString() : null,
  };
}

function invalidCredentials(): AppError {
  return new AppError("UNAUTHORIZED", INVALID_CREDENTIALS);
}

async function issueToken(admin: AdminUserDoc): Promise<string> {
  return signSession({ sub: String(admin._id), email: admin.email, ver: admin.sessionVersion }, env.authSecret);
}

/**
 * Verify admin credentials and return a signed session token.
 * Every failure path returns the same generic message, and a bcrypt compare
 * is always performed (DUMMY_HASH for unknown emails) so response timing does
 * not reveal whether an account exists or is locked.
 */
export async function authenticate(
  input: unknown,
  now = new Date(),
  options: { allowWhileLocked?: boolean } = {},
): Promise<{ admin: AdminUserDTO; token: string }> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    await verifyPassword("invalid", DUMMY_HASH);
    throw invalidCredentials();
  }
  const { email, password } = parsed.data;
  const admin = await findAdminByEmailWithPassword(email);

  if (!admin) {
    await verifyPassword(password, DUMMY_HASH);
    throw invalidCredentials();
  }

  const passwordOk = await verifyPassword(password, admin.passwordHash);
  const locked = admin.lockedUntil !== null && new Date(admin.lockedUntil).getTime() > now.getTime();

  // A locked account rejects even the correct password until the lock expires —
  // unless the caller vouches that this client has no recent failures (the HTTP
  // layer tracks failures per IP+email), so attackers cannot lock the owner out.
  if (!admin.isActive) throw invalidCredentials();
  if (locked && !(passwordOk && options.allowWhileLocked)) throw invalidCredentials();

  if (!passwordOk) {
    const attempts = await incrementFailedLogins(String(admin._id));
    if (attempts >= MAX_FAILED_LOGINS) {
      await lockAdmin(String(admin._id), new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000));
    }
    throw invalidCredentials();
  }

  const updated = (await recordSuccessfulLogin(String(admin._id), now)) ?? admin;
  return { admin: toAdminUserDTO(updated), token: await issueToken(updated) };
}

/** Resolve a verified JWT payload to an active admin whose sessions have not been revoked. */
export async function getAdminForSession(payload: SessionPayload): Promise<AdminUserDTO | null> {
  if (!objectIdSchema.safeParse(payload.sub).success) return null;
  const admin = await findAdminById(payload.sub);
  if (!admin || !admin.isActive || admin.sessionVersion !== payload.ver) return null;
  return toAdminUserDTO(admin);
}

/** Invalidate every existing session of this admin (logout everywhere). */
export async function revokeSessions(adminId: string): Promise<void> {
  if (!objectIdSchema.safeParse(adminId).success) return;
  await incrementSessionVersion(adminId);
}

/**
 * Change the password after verifying the current one. All other sessions are
 * revoked; a fresh token is returned so the caller can re-issue its cookie.
 */
export async function changePassword(adminId: string, input: unknown): Promise<{ admin: AdminUserDTO; token: string }> {
  const { currentPassword, newPassword } = parseOrThrow(changePasswordSchema, input);
  if (!objectIdSchema.safeParse(adminId).success) throw new AppError("UNAUTHORIZED", "Please sign in again");
  const admin = await findAdminByIdWithPassword(adminId);
  if (!admin || !admin.isActive) throw new AppError("UNAUTHORIZED", "Please sign in again");
  if (!(await verifyPassword(currentPassword, admin.passwordHash))) {
    throw fieldError("currentPassword", "Current password is incorrect");
  }
  const updated = await updatePasswordHash(adminId, await hashPassword(newPassword));
  if (!updated) throw new AppError("UNAUTHORIZED", "Please sign in again");
  return { admin: toAdminUserDTO(updated), token: await issueToken(updated) };
}

const initialAdminSchema = z.object({
  email: z.email("ADMIN_EMAIL must be a valid email").max(200).transform((v) => v.trim().toLowerCase()),
  password: z.string().min(12, "ADMIN_PASSWORD must be at least 12 characters").max(200),
  name: z.string().trim().min(1).max(80),
});

/** Create the first (owner) admin only when no admin exists. Used by the seed script. */
export async function ensureInitialAdmin(input: { email: string; password: string; name: string }): Promise<{ created: boolean }> {
  if ((await countAdmins()) > 0) return { created: false };
  const data = parseOrThrow(initialAdminSchema, input);
  await insertAdmin({ name: data.name, email: data.email, passwordHash: await hashPassword(data.password), role: "owner" });
  return { created: true };
}
