import { ok } from "@/lib/api-response";
import { connectToDatabase } from "@/lib/mongodb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liveness + database connectivity probe. Never exposes error details. */
export async function GET() {
  try {
    const conn = await connectToDatabase();
    await conn.connection.db?.admin().ping();
    return ok({ status: "ok" as const, database: "connected" as const });
  } catch (error) {
    console.error("[health] database check failed", error);
    return ok({ status: "ok" as const, database: "error" as const }, { status: 503 });
  }
}
