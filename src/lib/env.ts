/**
 * Server-only environment access. Never import this from a Client Component.
 * Values are read lazily so `next build` does not require secrets.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  get mongodbUri() {
    return required("MONGODB_URI");
  },
  get authSecret() {
    const secret = required("AUTH_SECRET");
    if (secret.length < 32) {
      throw new Error("AUTH_SECRET must be at least 32 characters long");
    }
    return secret;
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
};

/** Public site URL without trailing slash. Safe on server and client. */
export function siteUrl(): string {
  // URL is set by Netlify. Set NEXT_PUBLIC_SITE_URL once the domain is known, so canonicals and the sitemap are right.
  const url = process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}
