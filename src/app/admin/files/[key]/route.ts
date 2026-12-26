import { getCurrentAdmin } from "@/lib/admin-session";
import { getOrderFile } from "@/modules/order-files/order-file.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Types a browser can safely preview; everything else downloads. */
const INLINE = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

/**
 * Admin-only download of a customer's design file or payment receipt.
 * Lives under /admin so the proxy sends signed-out visitors (e.g. from an
 * order email link) to the login page first; the session is re-checked here.
 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    const url = new URL(request.url);
    const login = new URL("/admin/login", url);
    login.searchParams.set("next", url.pathname);
    return Response.redirect(login, 303);
  }

  const { key } = await params;
  const file = await getOrderFile(key);
  if (!file) return new Response("File not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });

  const inline = INLINE.has(file.contentType);
  const asciiName = file.name.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
  return new Response(new Uint8Array(file.data), {
    status: 200,
    headers: {
      "Content-Type": inline ? file.contentType : "application/octet-stream",
      "Content-Length": String(file.data.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // Customer files are untrusted: never let them run scripts on this origin.
      "Content-Security-Policy": "sandbox",
    },
  });
}
