import { fail, withErrorHandling } from "@/lib/api-response";
import type { IdParams } from "@/lib/route-utils";
import { getMedia } from "@/modules/media/media.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public image delivery for uploaded media. Content never changes for an id, so it is cached for a year. */
export const GET = withErrorHandling(async (_request: Request, { params }: IdParams) => {
  const { id } = await params;
  const media = await getMedia(id);
  if (!media) return fail(404, "NOT_FOUND", "Image not found");
  return new Response(new Uint8Array(media.data), {
    status: 200,
    headers: {
      "Content-Type": media.contentType,
      "Content-Length": String(media.data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
