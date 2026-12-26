"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, FileText, LoaderCircle, UploadCloud, X } from "lucide-react";
import { apiClient, ApiClientError } from "@/services/api-client";
import type { OrderFileRef } from "@/modules/orders/order.types";
import { cn } from "@/lib/utils";

export const MAX_UPLOAD_MB = 10;

export const UPLOAD_KINDS = {
  design: { extensions: ["jpg", "jpeg", "png", "webp", "pdf", "cdr", "dxf"], label: "JPG, PNG, PDF, CDR or DXF" },
  receipt: { extensions: ["jpg", "jpeg", "png", "webp", "pdf"], label: "JPG, PNG or PDF" },
} as const;

export type UploadKind = keyof typeof UPLOAD_KINDS;
export type UploadedFile = Pick<OrderFileRef, "key" | "name" | "size">;

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

interface FileUploadFieldProps {
  id: string;
  kind: UploadKind;
  value: UploadedFile | null;
  onChange: (file: UploadedFile | null) => void;
  /** Reports whether an upload is in progress, so forms can wait for it. */
  onBusyChange?: (busy: boolean) => void;
  title: string;
  description?: string;
  error?: string;
  disabled?: boolean;
  /** Extra classes for the drop zone. */
  className?: string;
}

/**
 * Picks a file, checks type and size in the browser, then uploads it straight
 * away (POST /order-files) so it survives page reloads and the cart. The server
 * checks the file again. Shows a preview for images.
 */
export function FileUploadField({
  id,
  kind,
  value,
  onChange,
  onBusyChange,
  title,
  description,
  error,
  disabled,
  className,
}: FileUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const accept = UPLOAD_KINDS[kind].extensions.map((e) => `.${e}`).join(",");
  const shownError = localError ?? error;

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  function setBusyState(next: boolean) {
    setBusy(next);
    onBusyChange?.(next);
  }

  async function upload(file: File) {
    setLocalError(null);
    const ext = (file.name.split(".").pop() ?? "").toLowerCase();
    if (!(UPLOAD_KINDS[kind].extensions as readonly string[]).includes(ext)) {
      setLocalError(`Please choose a ${UPLOAD_KINDS[kind].label} file.`);
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setLocalError(`This file is ${formatFileSize(file.size)}. The maximum is ${MAX_UPLOAD_MB} MB.`);
      return;
    }
    if (file.size === 0) {
      setLocalError("This file is empty. Please choose another one.");
      return;
    }
    setBusyState(true);
    try {
      const form = new FormData();
      form.append("kind", kind);
      form.append("file", file);
      const { data } = await apiClient.post<OrderFileRef>("/order-files", form);
      setPreview(file.type.startsWith("image/") ? URL.createObjectURL(file) : null);
      onChange({ key: data.key, name: data.name, size: data.size });
    } catch (err) {
      setLocalError(
        err instanceof ApiClientError && err.code !== "NETWORK_ERROR"
          ? err.message
          : "Upload failed. Please check your connection and try again.",
      );
    } finally {
      setBusyState(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function clear() {
    setPreview(null);
    setLocalError(null);
    onChange(null);
    inputRef.current?.focus();
  }

  const describedBy = shownError ? `${id}-error` : description ? `${id}-desc` : undefined;

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={disabled || busy}
        aria-describedby={describedBy}
        aria-invalid={shownError ? true : undefined}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />

      {value ? (
        <div className={cn("flex items-center gap-3 rounded-xl border border-gold-400/60 bg-blush p-3", className)}>
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="size-14 shrink-0 rounded-lg border border-ink-700 object-cover" />
          ) : (
            <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-lg border border-ink-700 bg-ink-900 text-gold-300">
              <FileText className="size-6" aria-hidden="true" strokeWidth={1.5} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-gold-300">
              <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
              Uploaded
            </p>
            <p className="truncate text-sm text-silver-50">{value.name}</p>
            <p className="text-xs text-silver-500">{formatFileSize(value.size)}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <label
              htmlFor={id}
              className={cn(
                "cursor-pointer text-xs font-semibold text-silver-200 underline underline-offset-4 hover:text-gold-300",
                (disabled || busy) && "pointer-events-none opacity-50",
              )}
            >
              Replace
            </label>
            <button
              type="button"
              onClick={clear}
              disabled={disabled || busy}
              className="inline-flex items-center gap-1 text-xs text-silver-500 hover:text-danger disabled:opacity-50"
            >
              <X className="size-3.5" aria-hidden="true" />
              Remove<span className="sr-only"> {value.name}</span>
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={id}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file && !disabled && !busy) void upload(file);
          }}
          className={cn(
            "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-5 text-center transition-colors",
            shownError ? "border-danger/80" : dragging ? "border-gold-400 bg-blush" : "border-ink-500 hover:border-gold-400 hover:bg-blush/60",
            (disabled || busy) && "pointer-events-none opacity-70",
            className,
          )}
        >
          {busy ? (
            <LoaderCircle className="size-6 text-gold-300 motion-safe:animate-spin" aria-hidden="true" strokeWidth={1.5} />
          ) : (
            <UploadCloud className="size-6 text-gold-300" aria-hidden="true" strokeWidth={1.5} />
          )}
          <span className="text-sm font-semibold text-silver-100">{busy ? "Uploading…" : title}</span>
          <span className="text-xs text-silver-500">
            {UPLOAD_KINDS[kind].label} · max {MAX_UPLOAD_MB} MB
          </span>
        </label>
      )}

      {busy ? (
        <span role="status" className="sr-only">
          Uploading file
        </span>
      ) : null}
      {description && !shownError ? (
        <p id={`${id}-desc`} className="text-xs text-silver-500">
          {description}
        </p>
      ) : null}
      {shownError ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}
