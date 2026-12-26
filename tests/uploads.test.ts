import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { hashPassword } from "@/lib/password";
import { AdminUserModel } from "@/modules/admin/admin.model";
import { POST as loginPOST } from "@/app/api/v1/auth/login/route";
import { POST as uploadPOST } from "@/app/api/v1/admin/uploads/route";
import { GET as mediaGET } from "@/app/api/v1/media/[id]/route";

const ORIGIN = { origin: "http://localhost:3000", host: "localhost:3000" };

async function adminCookie(): Promise<string> {
  await AdminUserModel.create({ name: "Owner", email: "owner@example.com", passwordHash: await hashPassword("correct horse battery"), role: "owner" });
  const login = await loginPOST(
    new Request("http://localhost:3000/api/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", ...ORIGIN },
      body: JSON.stringify({ email: "owner@example.com", password: "correct horse battery" }),
    }),
  );
  expect(login.status).toBe(200);
  return (login.headers.get("set-cookie") ?? "").split(";")[0];
}

describe("image uploads", () => {
  it("resizes uploads to WebP, stores them and serves them publicly with long caching", async () => {
    const cookie = await adminCookie();
    const png = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: { r: 212, g: 166, b: 60 } } }).png().toBuffer();
    const form = new FormData();
    form.append("file", new File([new Uint8Array(png)], "sign.png", { type: "image/png" }));

    const res = await uploadPOST(new Request("http://localhost:3000/api/v1/admin/uploads", { method: "POST", headers: { cookie, ...ORIGIN }, body: form }));
    expect(res.status).toBe(201);
    const { data } = await res.json();
    expect(data.url).toMatch(/^\/api\/v1\/media\/[0-9a-f]{24}$/);
    expect(data.contentType).toBe("image/webp");
    expect(data.width).toBe(1600);
    expect(data.height).toBe(800);

    const img = await mediaGET(new Request(`http://localhost:3000${data.url}`), { params: Promise.resolve({ id: data.id }) });
    expect(img.status).toBe(200);
    expect(img.headers.get("content-type")).toBe("image/webp");
    expect(img.headers.get("cache-control")).toContain("immutable");
    const bytes = Buffer.from(await img.arrayBuffer());
    expect((await sharp(bytes).metadata()).format).toBe("webp");
  });

  it("rejects non-images, missing sessions and unknown media ids", async () => {
    const cookie = await adminCookie();
    const text = new FormData();
    text.append("file", new File(["hello"], "notes.txt", { type: "text/plain" }));
    const bad = await uploadPOST(new Request("http://localhost:3000/api/v1/admin/uploads", { method: "POST", headers: { cookie, ...ORIGIN }, body: text }));
    expect(bad.status).toBe(400);

    const anon = new FormData();
    anon.append("file", new File([new Uint8Array([1, 2, 3])], "x.png", { type: "image/png" }));
    const noSession = await uploadPOST(new Request("http://localhost:3000/api/v1/admin/uploads", { method: "POST", headers: ORIGIN, body: anon }));
    expect(noSession.status).toBe(401);

    const missing = await mediaGET(new Request("http://localhost:3000/api/v1/media/x"), { params: Promise.resolve({ id: "000000000000000000000000" }) });
    expect(missing.status).toBe(404);
    const invalid = await mediaGET(new Request("http://localhost:3000/api/v1/media/x"), { params: Promise.resolve({ id: "not-an-id" }) });
    expect(invalid.status).toBe(404);
  });
});
