import { randomBytes } from "node:crypto";
import { connectToDatabase } from "@/lib/mongodb";
import { badRequest } from "@/lib/errors";
import type { OrderFileRef } from "@/modules/orders/order.types";
import { OrderFileModel, ORDER_FILE_KINDS, type OrderFileDoc, type OrderFileKind } from "./order-file.model";

/** Maximum size of one customer upload. */
export const MAX_ORDER_FILE_BYTES = 10 * 1024 * 1024;
/** Uploads not claimed by an order within this time are deleted automatically. */
const UNCLAIMED_TTL_MS = 3 * 24 * 60 * 60 * 1000;

export const ORDER_FILE_KEY_PATTERN = /^[A-Za-z0-9_-]{32}$/;

type Format = "jpg" | "png" | "webp" | "pdf" | "cdr" | "dxf";

const FORMAT_INFO: Record<Format, { contentType: string; label: string }> = {
  jpg: { contentType: "image/jpeg", label: "JPG" },
  png: { contentType: "image/png", label: "PNG" },
  webp: { contentType: "image/webp", label: "WebP" },
  pdf: { contentType: "application/pdf", label: "PDF" },
  cdr: { contentType: "application/vnd.corel-draw", label: "CDR" },
  dxf: { contentType: "image/vnd.dxf", label: "DXF" },
};

const EXTENSIONS: Record<string, Format> = {
  jpg: "jpg",
  jpeg: "jpg",
  png: "png",
  webp: "webp",
  pdf: "pdf",
  cdr: "cdr",
  dxf: "dxf",
};

/** Formats each kind of upload accepts. */
export const ACCEPTED_FORMATS: Record<OrderFileKind, Format[]> = {
  design: ["jpg", "png", "webp", "pdf", "cdr", "dxf"],
  receipt: ["jpg", "png", "webp", "pdf"],
};

function startsWith(buf: Buffer, bytes: number[], offset = 0): boolean {
  return bytes.every((b, i) => buf[offset + i] === b);
}

/**
 * Check the file's real content, not just its name, so a renamed file of
 * another type is refused. CorelDRAW files are RIFF (older versions) or ZIP
 * (X4 and later) containers; DXF is a text format (or the binary DXF sentinel).
 */
function contentMatches(format: Format, buf: Buffer): boolean {
  switch (format) {
    case "jpg":
      return startsWith(buf, [0xff, 0xd8, 0xff]);
    case "png":
      return startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "webp":
      return buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP";
    case "pdf":
      return buf.toString("latin1", 0, 1024).includes("%PDF-");
    case "cdr":
      return (
        (buf.toString("latin1", 0, 4) === "RIFF" && /^cdr/i.test(buf.toString("latin1", 8, 11))) ||
        startsWith(buf, [0x50, 0x4b, 0x03, 0x04])
      );
    case "dxf": {
      if (buf.toString("latin1", 0, 18) === "AutoCAD Binary DXF") return true;
      const head = buf.toString("latin1", 0, 4096);
      // Text DXF: group codes and values, no NUL bytes, with a SECTION (or EOF) marker.
      return !head.includes("\u0000") && /^\s*0\s*\r?\n\s*(SECTION|EOF)\b/i.test(head);
    }
  }
}

function acceptedList(kind: OrderFileKind): string {
  return ACCEPTED_FORMATS[kind].map((f) => FORMAT_INFO[f].label).join(", ");
}

export function isOrderFileKind(value: unknown): value is OrderFileKind {
  return typeof value === "string" && (ORDER_FILE_KINDS as readonly string[]).includes(value);
}

export function toOrderFileRef(doc: Pick<OrderFileDoc, "key" | "originalName" | "size" | "contentType">): OrderFileRef {
  return { key: doc.key, name: doc.originalName, size: doc.size, contentType: doc.contentType };
}

/** File name safe to store and show: no path parts or control characters. */
function cleanName(name: string, format: Format): string {
  const base = (name.split(/[\\/]/).pop() ?? "")
    .replace(/[\u0000-\u001F\u007F<>"]/g, "")
    .trim()
    .slice(0, 150);
  return base || `upload.${format}`;
}

/** Validate and store a customer upload. Returns a reference the order will claim. */
export async function storeOrderFile(file: File | null, kind: OrderFileKind): Promise<OrderFileRef> {
  if (!file || typeof file === "string" || file.size === 0) throw badRequest("Choose a file to upload");
  if (file.size > MAX_ORDER_FILE_BYTES) throw badRequest("This file is too large. The maximum is 10 MB");

  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  const format = EXTENSIONS[ext];
  if (!format || !ACCEPTED_FORMATS[kind].includes(format)) {
    throw badRequest(`Upload a ${acceptedList(kind)} file`);
  }

  const data = Buffer.from(await file.arrayBuffer());
  if (!contentMatches(format, data)) {
    throw badRequest(`This file doesn't look like a valid ${FORMAT_INFO[format].label} file. Please check it and try again`);
  }

  await connectToDatabase();
  const doc = await OrderFileModel.create({
    key: randomBytes(24).toString("base64url"),
    kind,
    data,
    contentType: FORMAT_INFO[format].contentType,
    size: data.length,
    originalName: cleanName(file.name, format),
    orderId: null,
    expiresAt: new Date(Date.now() + UNCLAIMED_TTL_MS),
  });
  return toOrderFileRef(doc);
}

/** Unclaimed uploads of the given kind, keyed by `key`. Claimed or unknown keys are left out. */
export async function findClaimableFiles(keys: string[], kind: OrderFileKind): Promise<Map<string, OrderFileRef>> {
  const valid = [...new Set(keys)].filter((k) => ORDER_FILE_KEY_PATTERN.test(k));
  if (valid.length === 0) return new Map();
  await connectToDatabase();
  const docs = await OrderFileModel.find(
    { key: { $in: valid }, kind, orderId: null },
    { key: 1, originalName: 1, size: 1, contentType: 1 },
  ).lean<Pick<OrderFileDoc, "key" | "originalName" | "size" | "contentType">[]>();
  return new Map(docs.map((d) => [d.key, toOrderFileRef(d)]));
}

/** Attach uploads to a placed order so they are kept permanently. */
export async function claimFiles(keys: string[], orderId: string): Promise<void> {
  const unique = [...new Set(keys)];
  if (unique.length === 0) return;
  await connectToDatabase();
  await OrderFileModel.updateMany({ key: { $in: unique }, orderId: null }, { $set: { orderId, expiresAt: null } });
}

/** Load a stored file for an admin download; null when missing. */
export async function getOrderFile(
  key: string,
): Promise<{ data: Buffer; contentType: string; name: string; kind: OrderFileKind } | null> {
  if (!ORDER_FILE_KEY_PATTERN.test(key)) return null;
  await connectToDatabase();
  const doc = await OrderFileModel.findOne({ key }, { data: 1, contentType: 1, originalName: 1, kind: 1 }).lean<
    Pick<OrderFileDoc, "contentType" | "originalName" | "kind"> & { data: unknown }
  >();
  if (!doc) return null;
  // Lean queries return BSON Binary rather than a Node Buffer.
  const raw = doc.data as Buffer | { buffer: Uint8Array };
  const data = Buffer.isBuffer(raw) ? raw : Buffer.from(raw.buffer);
  return { data, contentType: doc.contentType, name: doc.originalName, kind: doc.kind };
}
