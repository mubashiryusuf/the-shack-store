"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { apiClient } from "@/services/api-client";
import { useToast } from "./toast";
import { useApiErrorHandler } from "./use-api-error";
import { Button } from "./ui";

interface UploadResult {
  id: string;
  url: string;
}

/**
 * "Upload image" button: picks one or more images from the computer, uploads
 * them to /api/v1/admin/uploads (resized + stored in the database) and returns
 * each image's URL via `onUploaded`.
 */
export function ImageUploadButton({
  onUploaded,
  multiple = false,
  disabled = false,
  label,
  maxFiles = 12,
}: {
  onUploaded: (url: string, file: File) => void;
  multiple?: boolean;
  disabled?: boolean;
  label?: string;
  /** Cap on files picked in one go (e.g. the remaining image slots). */
  maxFiles?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const handleError = useApiErrorHandler();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  async function onFiles(list: FileList | null) {
    const files = Array.from(list ?? []).slice(0, Math.max(1, maxFiles));
    if (files.length === 0) return;
    setProgress({ done: 0, total: files.length });
    let uploaded = 0;
    for (const file of files) {
      try {
        const { data } = await apiClient.upload<UploadResult>("/admin/uploads", file);
        onUploaded(data.url, file);
        uploaded++;
      } catch (error) {
        handleError(error, `Could not upload ${file.name}.`);
      }
      setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
    }
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
    if (uploaded > 0) toast.success(uploaded === 1 ? "Image uploaded. Remember to save." : `${uploaded} images uploaded. Remember to save.`);
  }

  const busy = progress !== null;
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => onFiles(e.target.files)}
      />
      <Button variant="outline" size="sm" loading={busy} disabled={disabled || busy} onClick={() => inputRef.current?.click()}>
        <Upload className="size-3.5" aria-hidden="true" />
        {busy ? `Uploading ${progress.done + 1} of ${progress.total}…` : (label ?? (multiple ? "Upload images" : "Upload image"))}
      </Button>
    </>
  );
}
