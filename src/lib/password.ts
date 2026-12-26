import bcrypt from "bcryptjs";

const ROUNDS = 12;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/** Pre-computed hash used to equalise timing when the email does not exist. */
export const DUMMY_HASH = "$2b$12$5gSDdu9agaDJd3KTB49gMejsYkyAL.5E2NryW9GCk/AnjFptWqbi2";
