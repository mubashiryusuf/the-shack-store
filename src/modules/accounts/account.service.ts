import { signCustomerSession, type SessionPayload } from "@/lib/auth";
import { isDuplicateKeyError } from "@/lib/db-errors";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { DUMMY_HASH, hashPassword, verifyPassword } from "@/lib/password";
import { fieldError, objectIdSchema, parseOrThrow } from "@/lib/validations";
import type { CustomerAccountDoc } from "./account.model";
import {
  findAccountByEmailWithPassword,
  findAccountById,
  findAccountByIdWithPassword,
  incrementAccountSessionVersion,
  insertAccount,
  recordAccountLogin,
  updateAccountPassword,
  updateAccountProfile,
} from "./account.repository";
import {
  customerChangePasswordSchema,
  customerLoginSchema,
  profileUpdateSchema,
  registerSchema,
  type CustomerAccountDTO,
} from "./account.types";

const INVALID_CREDENTIALS = "Invalid email or password";

export function toCustomerAccountDTO(doc: CustomerAccountDoc): CustomerAccountDTO {
  return {
    id: String(doc._id),
    name: doc.name,
    email: doc.email,
    phone: doc.phone,
    shippingAddress: doc.shippingAddress ?? "",
    city: doc.city ?? "",
    province: doc.province ?? "",
    postalCode: doc.postalCode ?? "",
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function issueToken(account: CustomerAccountDoc): Promise<string> {
  return signCustomerSession({ sub: String(account._id), email: account.email, ver: account.sessionVersion }, env.authSecret);
}

/** Create a customer account and sign it in. */
export async function registerCustomer(input: unknown): Promise<{ account: CustomerAccountDTO; token: string }> {
  const data = parseOrThrow(registerSchema, input);
  const passwordHash = await hashPassword(data.password);
  try {
    const account = await insertAccount({ name: data.name, email: data.email, phone: data.phone, passwordHash });
    return { account: toCustomerAccountDTO(account), token: await issueToken(account) };
  } catch (error) {
    if (isDuplicateKeyError(error)) throw fieldError("email", "An account with this email already exists. Please sign in instead.");
    throw error;
  }
}

/**
 * Verify customer credentials. Every failure returns the same message, and a
 * bcrypt compare always runs (DUMMY_HASH for unknown emails) so timing does not
 * reveal whether an email is registered. Brute force is throttled per client
 * by the HTTP layer.
 */
export async function authenticateCustomer(input: unknown, now = new Date()): Promise<{ account: CustomerAccountDTO; token: string }> {
  const parsed = customerLoginSchema.safeParse(input);
  if (!parsed.success) {
    await verifyPassword("invalid", DUMMY_HASH);
    throw new AppError("UNAUTHORIZED", INVALID_CREDENTIALS);
  }
  const { email, password } = parsed.data;
  const account = await findAccountByEmailWithPassword(email);
  const passwordOk = await verifyPassword(password, account?.passwordHash ?? DUMMY_HASH);
  if (!account || !passwordOk || !account.isActive) throw new AppError("UNAUTHORIZED", INVALID_CREDENTIALS);

  const updated = (await recordAccountLogin(String(account._id), now)) ?? account;
  return { account: toCustomerAccountDTO(updated), token: await issueToken(updated) };
}

/** Resolve a verified JWT payload to an active account whose sessions have not been revoked. */
export async function getCustomerForSession(payload: SessionPayload): Promise<CustomerAccountDTO | null> {
  if (!objectIdSchema.safeParse(payload.sub).success) return null;
  const account = await findAccountById(payload.sub);
  if (!account || !account.isActive || account.sessionVersion !== payload.ver) return null;
  return toCustomerAccountDTO(account);
}

/** Sign out everywhere. */
export async function revokeCustomerSessions(accountId: string): Promise<void> {
  if (!objectIdSchema.safeParse(accountId).success) return;
  await incrementAccountSessionVersion(accountId);
}

export async function updateCustomerProfile(accountId: string, input: unknown): Promise<CustomerAccountDTO> {
  const data = parseOrThrow(profileUpdateSchema, input);
  const updated = await updateAccountProfile(accountId, data);
  if (!updated) throw new AppError("UNAUTHORIZED", "Please sign in again");
  return toCustomerAccountDTO(updated);
}

/** Change the password after checking the current one. Other sessions are revoked; a fresh token is returned. */
export async function changeCustomerPassword(accountId: string, input: unknown): Promise<{ account: CustomerAccountDTO; token: string }> {
  const { currentPassword, newPassword } = parseOrThrow(customerChangePasswordSchema, input);
  const account = await findAccountByIdWithPassword(accountId);
  if (!account || !account.isActive) throw new AppError("UNAUTHORIZED", "Please sign in again");
  if (!(await verifyPassword(currentPassword, account.passwordHash))) {
    throw fieldError("currentPassword", "Current password is incorrect");
  }
  const updated = await updateAccountPassword(accountId, await hashPassword(newPassword));
  if (!updated) throw new AppError("UNAUTHORIZED", "Please sign in again");
  return { account: toCustomerAccountDTO(updated), token: await issueToken(updated) };
}
