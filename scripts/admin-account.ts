/**
 * Recover or update the admin login from the command line (there is no
 * "forgot password" screen). Changing the password signs the admin out everywhere.
 *
 *   npm run admin:account -- --list
 *   npm run admin:account -- --email owner@example.com --password "New-Strong-Pass-123"
 *   npm run admin:account -- --email old@x.com --new-email owner@example.com
 *
 * With --password and an email that doesn't exist yet, a new owner admin is created.
 * Passwords must be at least 12 characters. The password is never printed.
 */
import { existsSync } from "node:fs";
import path from "node:path";

for (const file of [".env.local", ".env"]) {
  const full = path.resolve(process.cwd(), file);
  if (existsSync(full)) process.loadEnvFile(full);
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const { connectToDatabase, disconnectFromDatabase } = await import("../src/lib/mongodb");
  const { AdminUserModel } = await import("../src/modules/admin/admin.model");
  const { hashPassword } = await import("../src/lib/password");

  await connectToDatabase();
  try {
    if (process.argv.includes("--list")) {
      const admins = await AdminUserModel.find({}, { email: 1, name: 1, role: 1, isActive: 1 }).lean();
      for (const a of admins) console.log(`${a.email}  (${a.name}, ${a.role}${a.isActive ? "" : ", inactive"})`);
      if (admins.length === 0) console.log("No admin accounts yet.");
      return;
    }

    const email = arg("email")?.trim().toLowerCase();
    const newEmail = arg("new-email")?.trim().toLowerCase();
    const password = arg("password");
    if (!email || (!password && !newEmail)) {
      throw new Error('Usage: --email <email> [--password "<new password>"] [--new-email <email>]  (or --list)');
    }
    if (password !== undefined && password.length < 12) throw new Error("Password must be at least 12 characters.");

    const existing = await AdminUserModel.findOne({ email });
    if (!existing) {
      if (!password) throw new Error(`No admin with email ${email}. Use --list to see admins.`);
      await AdminUserModel.create({ name: "Store Owner", email: newEmail ?? email, passwordHash: await hashPassword(password), role: "owner" });
      console.log(`Created owner admin ${newEmail ?? email}.`);
      return;
    }

    const set: Record<string, unknown> = { isActive: true, failedLoginAttempts: 0, lockedUntil: null };
    if (newEmail) {
      if (await AdminUserModel.exists({ email: newEmail, _id: { $ne: existing._id } })) throw new Error(`${newEmail} is already used.`);
      set.email = newEmail;
    }
    if (password) set.passwordHash = await hashPassword(password);
    await AdminUserModel.updateOne({ _id: existing._id }, { $set: set, $inc: { sessionVersion: password ? 1 : 0 } });
    console.log(
      `Updated admin ${newEmail ?? email}:${newEmail ? " email changed;" : ""}${password ? " password changed (signed out everywhere);" : ""} lockout cleared.`,
    );
  } finally {
    await disconnectFromDatabase();
  }
}

main().catch((error: unknown) => {
  console.error("Admin account update failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
