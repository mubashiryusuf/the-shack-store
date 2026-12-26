// Plain JavaScript (not .ts) on purpose: the cPanel host's Linux is too old to
// run Next's SWC compiler, which is needed to read a next.config.ts at startup.

/** @type {{ key: string, value: string }[]} */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/**
 * Hosts the image optimizer may fetch from. Set IMAGE_REMOTE_HOSTS to a
 * comma-separated list (e.g. "res.cloudinary.com,images.example.com"; "*.example.com"
 * wildcards allowed) so /_next/image can't be used as an open proxy. When unset,
 * any HTTPS host is allowed so admin-pasted image URLs always render.
 */
const imageHosts = (process.env.IMAGE_REMOTE_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);
const remotePatterns =
  imageHosts.length > 0
    ? imageHosts.map((hostname) => ({ protocol: "https", hostname: hostname.replace(/^\*\./, "**.") }))
    : [{ protocol: "https", hostname: "**" }];

/** @type {import("next").NextConfig} */
const nextConfig = {
  // Cache Components is intentionally disabled: storefront pages read live
  // MongoDB data and are rendered dynamically (see README > Caching).
  poweredByHeader: false,
  // The development badge would sit on top of the bottom navigation on phones.
  devIndicators: false,
  serverExternalPackages: ["mongoose", "bcryptjs", "nodemailer"],
  images: {
    // Product/category images are admin-supplied URLs (CDN, Cloudinary, etc.).
    remotePatterns,
    // Resized photos are kept for a month, so they aren't made again for later visitors.
    // Give a changed photo a new file name.
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/food/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
    ];
  },
  // Takeaway orders have their own pages (/menu, /order, /my-order), so the shop engine's
  // cart, checkout and account pages are switched off. Remove a line here to bring a page back.
  async redirects() {
    const toMenu = (source) => ({ source, destination: "/menu", permanent: false });
    return [
      // Browsers and crawlers ask for /favicon.ico; the icon lives at /icon.png.
      { source: "/favicon.ico", destination: "/icon.png", permanent: false },
      ...["/cart", "/checkout", "/order-success", "/track-order", "/account", "/account/:path*", "/book"].map(toMenu),
      { source: "/my-booking", destination: "/my-order", permanent: false },
      { source: "/admin/bookings", destination: "/admin/pickups", permanent: false },
    ];
  },
};

export default nextConfig;
