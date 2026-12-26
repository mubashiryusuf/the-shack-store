import { fail, readJson } from "./api-response";
import { assertSameOrigin } from "./admin-session";
import { isAppError } from "./errors";
import { clearKey, clientIp, peekCount, rateLimit } from "./rate-limit";
import { checkRateLimit } from "./route-utils";

/** Failed attempts allowed per (IP, email) before that client is throttled. */
const MAX_FAILURES_PER_CLIENT = 5;
const FAILURE_WINDOW_MS = 15 * 60_000;

/**
 * Shared brute-force protection for sign-in endpoints (admin and customer):
 *  - an overall per-IP rate limit,
 *  - a same-origin check (prevents login CSRF),
 *  - a per (IP, email) failure counter, so only the client that keeps failing
 *    is throttled and an attacker cannot lock the real user out of their own device.
 *
 * `attempt` receives the parsed body and the client's recent failure count. An
 * UNAUTHORIZED error counts as a failure; success clears the counter.
 */
export async function throttledLogin(
  request: Request,
  scope: string,
  attempt: (body: unknown, priorFailures: number) => Promise<Response>,
): Promise<Response> {
  const limited = checkRateLimit(request, scope, 20, FAILURE_WINDOW_MS);
  if (limited) return limited;
  assertSameOrigin(request);

  const body = await readJson(request);
  const rawEmail = (body as { email?: unknown } | null)?.email;
  const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase().slice(0, 200) : "";
  const failKey = `${scope}-fail:${clientIp(request.headers)}:${email}`;

  const priorFailures = peekCount(failKey);
  if (priorFailures >= MAX_FAILURES_PER_CLIENT) {
    const response = fail(429, "RATE_LIMITED", "Too many failed sign-in attempts. Please wait 15 minutes and try again.");
    response.headers.set("Retry-After", String(FAILURE_WINDOW_MS / 1000));
    return response;
  }

  try {
    const response = await attempt(body, priorFailures);
    clearKey(failKey);
    return response;
  } catch (error) {
    if (isAppError(error) && error.code === "UNAUTHORIZED") rateLimit(failKey, Number.MAX_SAFE_INTEGER, FAILURE_WINDOW_MS);
    throw error;
  }
}
