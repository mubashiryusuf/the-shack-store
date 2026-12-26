import { connectToDatabase } from "@/lib/mongodb";
import { AppError, badRequest } from "@/lib/errors";
import { objectIdSchema } from "@/lib/validations";
import { MediaModel, type MediaDoc } from "./media.model";

/** Uploads larger than this are rejected (Netlify functions accept ~6 MB request bodies). */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
/** Longest edge after resizing; plenty for product and service galleries. */
const MAX_EDGE = 1600;

export interface UploadedMedia {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  size: number;
  contentType: string;
}

export function mediaUrl(id: string): string {
  return `/api/v1/media/${id}`;
}

/**
 * Validate, optimise (auto-rotate, resize, WebP) and store an uploaded image.
 * Falls back to storing the original bytes if the image library is unavailable.
 */
export async function storeUpload(file: File | null): Promise<UploadedMedia> {
  if (!file || typeof file === "string" || file.size === 0) throw badRequest("Choose an image to upload");
  if (!ALLOWED_TYPES.has(file.type)) throw badRequest("Upload a JPG, PNG, WebP, GIF or AVIF image");
  if (file.size > MAX_UPLOAD_BYTES) throw badRequest("Image is too large. The maximum is 5 MB");

  const input = Buffer.from(await file.arrayBuffer());
  let data: Buffer = input;
  let contentType = file.type;
  let width: number | null = null;
  let height: number | null = null;

  try {
    const sharp = (await import("sharp")).default;
    const animated = file.type === "image/gif";
    const pipeline = sharp(input, { animated, failOn: "error" })
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
    const out = await pipeline.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    data = out.data;
    contentType = "image/webp";
    width = out.info.width;
    height = animated && out.info.pageHeight ? out.info.pageHeight : out.info.height;
  } catch (error) {
    // A corrupt file is a user error; a missing image library is not: keep the original then.
    if (error instanceof Error && /unsupported image format|Input buffer|corrupt|bad seek|VipsJpeg|premature/i.test(error.message)) {
      throw badRequest("This file doesn't look like a valid image");
    }
    console.warn("[media] image optimisation unavailable, storing original", error);
  }

  await connectToDatabase();
  const doc = await MediaModel.create({
    data,
    contentType,
    size: data.length,
    width,
    height,
    originalName: (file.name || "").slice(0, 200),
  });
  const id = String(doc._id);
  return { id, url: mediaUrl(id), width, height, size: data.length, contentType };
}

/** Load an image for serving; null when the id is invalid or missing. */
export async function getMedia(id: string): Promise<{ data: Buffer; contentType: string } | null> {
  if (!objectIdSchema.safeParse(id).success) return null;
  await connectToDatabase();
  const doc = await MediaModel.findById(id, { data: 1, contentType: 1 }).lean<Pick<MediaDoc, "contentType"> & { data: unknown }>();
  if (!doc) return null;
  // Lean queries return BSON Binary rather than a Node Buffer.
  const raw = doc.data as Buffer | { buffer: Uint8Array };
  const data = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer);
  return { data, contentType: doc.contentType };
}

export function assertFormData(request: Request): void {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) {
    throw new AppError("BAD_REQUEST", "Send the image as multipart/form-data");
  }
}
