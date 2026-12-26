/** Helpers for interpreting MongoDB driver errors. Framework-agnostic. */

type MongoDuplicateKeyError = {
  code: number;
  keyPattern?: Record<string, unknown>;
  keyValue?: Record<string, unknown>;
  message?: string;
};

export function isDuplicateKeyError(error: unknown): error is MongoDuplicateKeyError {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === 11000;
}

/** Name of the first field that caused an E11000 duplicate key error, if it can be determined. */
export function duplicateKeyField(error: unknown): string | null {
  if (!isDuplicateKeyError(error)) return null;
  const pattern = error.keyPattern ?? error.keyValue;
  if (pattern) {
    const [first] = Object.keys(pattern);
    if (first) return first;
  }
  // Fallback: parse "index: slug_1 dup key" from the message.
  const match = /index: ([\w.]+?)_-?1/.exec(error.message ?? "");
  return match?.[1] ?? null;
}
