import { notFound } from "next/navigation";
import { isAppError } from "@/lib/errors";

/** Run a service lookup; map NOT_FOUND / invalid-id validation errors to the 404 page. */
export async function loadOr404<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (isAppError(error) && (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR" || error.code === "BAD_REQUEST")) {
      notFound();
    }
    throw error;
  }
}
