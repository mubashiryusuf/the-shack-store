/** Runs once when the server starts: opens the database connection so the first visitor doesn't wait for it. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { connectToDatabase } = await import("@/lib/mongodb");
  // Not awaited: the site still starts, and connects on the first request, if the database is slow or down.
  void Promise.resolve()
    .then(() => connectToDatabase())
    .catch((error: unknown) => console.error("[db] not connected at start", error));
}
