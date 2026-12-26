/** Client-safe helpers that turn validation errors into `{ field: firstMessage }` for inline display. */
export type FieldErrors = Record<string, string>;

/** Flatten `{ field: string[] }` (Zod flattenError / API VALIDATION_ERROR details) into `{ field: firstMessage }`. */
export function firstErrors(fieldErrors: Record<string, string[] | undefined>): FieldErrors {
  const out: FieldErrors = {};
  for (const [key, messages] of Object.entries(fieldErrors)) {
    if (messages && messages.length > 0) out[key] = messages[0];
  }
  return out;
}

/** First message per field from Zod issues (nested paths are joined with "."). */
export function zodIssuesToErrors(issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
