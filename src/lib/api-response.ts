import { NextResponse } from "next/server";
import { isAppError } from "./errors";

/**
 * Uniform REST envelope used by every /api/v1 endpoint.
 *   success → { success: true, data, meta? }
 *   failure → { success: false, error: { code, message, details? } }
 * The same shape is consumed by src/services/api-client.ts.
 */
export type PaginationMeta = { page: number; limit: number; total: number; totalPages: number };
export type ApiSuccess<T> = { success: true; data: T; meta?: PaginationMeta };
export type ApiFailure = { success: false; error: { code: string; message: string; details?: unknown } };
export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

const NO_STORE = { "Cache-Control": "no-store" };

export function ok<T>(data: T, init?: { status?: number; meta?: PaginationMeta; headers?: HeadersInit }) {
  const body: ApiSuccess<T> = init?.meta ? { success: true, data, meta: init.meta } : { success: true, data };
  return NextResponse.json(body, { status: init?.status ?? 200, headers: { ...NO_STORE, ...init?.headers } });
}

export function fail(status: number, code: string, message: string, details?: unknown) {
  const body: ApiFailure = { success: false, error: details === undefined ? { code, message } : { code, message, details } };
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** Map any thrown value to a safe response. Never leaks stack traces. */
export function handleError(error: unknown) {
  if (isAppError(error)) return fail(error.status, error.code, error.message, error.details);
  if (error instanceof SyntaxError) return fail(400, "BAD_REQUEST", "Malformed JSON body");
  console.error("[api] unhandled error", error);
  return fail(500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}

/** Wrap a route handler so all errors are converted to the envelope. */
export function withErrorHandling<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      return handleError(error);
    }
  };
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 100_000) throw new SyntaxError("Body too large");
  return text ? JSON.parse(text) : {};
}
