import { describe, expect, it } from "vitest";
import { SESSION_COOKIE, signSession, verifySession } from "@/lib/auth";
import { isAppError } from "@/lib/errors";
import { hashPassword } from "@/lib/password";
import { AdminUserModel } from "@/modules/admin/admin.model";
import {
  authenticate,
  changePassword,
  ensureInitialAdmin,
  getAdminForSession,
  revokeSessions,
} from "@/modules/admin/admin.service";
import { MAX_FAILED_LOGINS } from "@/modules/admin/admin.types";
import { subscribe } from "@/modules/newsletter/newsletter.service";
import { sectionSeo } from "@/content/section-seo";
import { getSettings, updateSettings } from "@/modules/settings/settings.service";
import { DEFAULT_SETTINGS } from "@/modules/settings/settings.types";
import { GET as dashboardGET } from "@/app/api/v1/admin/dashboard/route";
import { PATCH as settingsPATCH } from "@/app/api/v1/admin/settings/route";
import { POST as loginPOST } from "@/app/api/v1/auth/login/route";
import { POST as orderPOST } from "@/app/api/v1/orders/route";

const SECRET = process.env.AUTH_SECRET as string;
const EMAIL = "owner@example.com";
const PASSWORD = "correct horse battery staple";

async function createAdmin() {
  return AdminUserModel.create({ name: "Owner", email: EMAIL, passwordHash: await hashPassword(PASSWORD), role: "owner" });
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (isAppError(error)) return error.code;
    throw error;
  }
  return "OK";
}

describe("session tokens", () => {
  it("signs and verifies, rejecting tampered tokens and wrong secrets", async () => {
    const token = await signSession({ sub: "a".repeat(24), email: EMAIL, ver: 3 }, SECRET);
    expect(await verifySession(token, SECRET)).toEqual({ sub: "a".repeat(24), email: EMAIL, ver: 3 });
    expect(await verifySession(token, `${SECRET}x`)).toBeNull();
    expect(await verifySession(`${token.slice(0, -2)}xx`, SECRET)).toBeNull();
    expect(await verifySession(undefined, SECRET)).toBeNull();
  });
});

describe("authenticate", () => {
  it("logs in with correct credentials and returns a valid session token", async () => {
    await createAdmin();
    const { admin, token } = await authenticate({ email: "OWNER@example.com", password: PASSWORD });
    expect(admin.email).toBe(EMAIL);
    expect(admin.lastLoginAt).not.toBeNull();
    expect(admin).not.toHaveProperty("passwordHash");
    const payload = await verifySession(token, SECRET);
    expect(payload?.sub).toBe(admin.id);
    expect(await getAdminForSession(payload!)).toMatchObject({ id: admin.id });
  });

  it("uses one generic error for unknown email and wrong password", async () => {
    await createAdmin();
    for (const input of [
      { email: "nobody@example.com", password: PASSWORD },
      { email: EMAIL, password: "wrong password!!" },
      { email: "not-an-email", password: "x" },
    ]) {
      try {
        await authenticate(input);
        throw new Error("should fail");
      } catch (error) {
        expect(isAppError(error) && error.code).toBe("UNAUTHORIZED");
        expect((error as Error).message).toBe("Invalid email or password");
      }
    }
  });

  it("locks the account after repeated failures, even for the right password", async () => {
    await createAdmin();
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
      expect(await codeOf(authenticate({ email: EMAIL, password: `wrong-${i}` }))).toBe("UNAUTHORIZED");
    }
    expect(await codeOf(authenticate({ email: EMAIL, password: PASSWORD }))).toBe("UNAUTHORIZED");
    // After the lockout window the correct password works again.
    const later = new Date(Date.now() + 16 * 60 * 1000);
    expect(await codeOf(authenticate({ email: EMAIL, password: PASSWORD }, later))).toBe("OK");
  });

  it("revokes sessions on logout and password change", async () => {
    await createAdmin();
    const { admin, token } = await authenticate({ email: EMAIL, password: PASSWORD });
    const payload = (await verifySession(token, SECRET))!;
    await revokeSessions(admin.id);
    expect(await getAdminForSession(payload)).toBeNull();

    const second = await authenticate({ email: EMAIL, password: PASSWORD });
    expect(await codeOf(changePassword(admin.id, { currentPassword: "nope", newPassword: "another long password" }))).toBe(
      "VALIDATION_ERROR",
    );
    const changed = await changePassword(admin.id, { currentPassword: PASSWORD, newPassword: "another long password" });
    expect(await getAdminForSession((await verifySession(second.token, SECRET))!)).toBeNull();
    expect(await getAdminForSession((await verifySession(changed.token, SECRET))!)).not.toBeNull();
    expect(await codeOf(authenticate({ email: EMAIL, password: "another long password" }))).toBe("OK");
  });

  it("creates the initial admin only once and enforces password length", async () => {
    expect(await codeOf(ensureInitialAdmin({ email: EMAIL, password: "short", name: "Owner" }))).toBe("VALIDATION_ERROR");
    expect(await ensureInitialAdmin({ email: EMAIL, password: PASSWORD, name: "Owner" })).toEqual({ created: true });
    expect(await ensureInitialAdmin({ email: "x@example.com", password: PASSWORD, name: "X" })).toEqual({ created: false });
    expect(await AdminUserModel.countDocuments()).toBe(1);
  });
});

describe("settings & newsletter", () => {
  it("returns defaults when no settings document exists and upserts partial updates", async () => {
    const defaults = await getSettings();
    expect(defaults).toMatchObject({ storeName: DEFAULT_SETTINGS.storeName, updatedAt: null });
    const updated = await updateSettings({ deliveryFee: 199 });
    expect(updated.deliveryFee).toBe(199);
    expect(updated.storeName).toBe(DEFAULT_SETTINGS.storeName);
    const again = await updateSettings({ tagline: "New tagline" });
    expect(again.deliveryFee).toBe(199);
    expect(again.updatedAt).not.toBeNull();
  });

  it("subscribes idempotently only when enabled", async () => {
    expect(await codeOf(subscribe({ email: "a@example.com" }))).toBe("FORBIDDEN");
    await updateSettings({ newsletterEnabled: true });
    expect(await subscribe({ email: "A@example.com" })).toEqual({ subscribed: true });
    expect(await subscribe({ email: "a@example.com" })).toEqual({ subscribed: true });
  });
});

describe("route handlers", () => {

  it("admin route returns 401 without a session cookie", async () => {
    const response = await dashboardGET(new Request("http://localhost:3000/api/v1/admin/dashboard"));
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toMatchObject({ success: false, error: { code: "UNAUTHORIZED" } });
  });

  it("login sets the cookie; admin routes then work and enforce same-origin on writes", async () => {
    await createAdmin();
    const login = await loginPOST(
      new Request("http://localhost:3000/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" },
        body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
      }),
    );
    expect(login.status).toBe(200);
    const setCookie = login.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${SESSION_COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    const cookie = setCookie.split(";")[0];

    const ok = await dashboardGET(
      new Request("http://localhost:3000/api/v1/admin/dashboard", { headers: { cookie } }),
    );
    expect(ok.status).toBe(200);

    const crossSite = await settingsPATCH(
      new Request("http://localhost:3000/api/v1/admin/settings", {
        method: "PATCH",
        headers: { cookie, origin: "https://evil.example", host: "localhost:3000" },
        body: JSON.stringify({ deliveryFee: 1 }),
      }),
    );
    expect(crossSite.status).toBe(403);

    const sameSite = await settingsPATCH(
      new Request("http://localhost:3000/api/v1/admin/settings", {
        method: "PATCH",
        headers: { cookie, origin: "http://localhost:3000", host: "localhost:3000" },
        body: JSON.stringify({ deliveryFee: 1 }),
      }),
    );
    expect(sameSite.status).toBe(200);
  });

  it("order endpoint is rate limited with Retry-After", async () => {
    let last: Response | null = null;
    for (let i = 0; i < 11; i++) {
      last = await orderPOST(
        new Request("http://localhost:3000/api/v1/orders", {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.7" },
          body: "{}",
        }),
      );
    }
    expect(last?.status).toBe(429);
    expect(Number(last?.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

describe("Google search settings", () => {
  it("takes the whole Search Console tag, and refuses anything else", async () => {
    const code = "abcDEF123_-abcDEF123_-abcDEF";
    const saved = await updateSettings({ googleVerification: `<meta name="google-site-verification" content="${code}" />`, seoTitle: "Best burgers" });
    expect(saved).toMatchObject({ googleVerification: code, seoTitle: "Best burgers" });
    await expect(updateSettings({ googleVerification: "<script>alert(1)</script>" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("uses a section's own wording before the built-in one", () => {
    expect(sectionSeo({ slug: "burgers", name: "Burgers", seo: { title: "Mine", description: "" } })).toEqual({ title: "Mine", description: sectionSeo({ slug: "burgers", name: "Burgers" }).description });
  });
});
