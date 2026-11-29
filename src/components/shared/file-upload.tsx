"use client";

import { useRef, useState } from "react";
import { Camera, FileUp, Loader2, CheckCircle2, X } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { sanitizeFilename } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

interface FileUploadProps {
  userId: string;
  folder: "leaves" | "site-visits" | "expenses" | "org";
  bucket?: "portal-documents" | "org-assets";
  value?: string | null;
  onUploaded: (path: string | null) => void;
  label?: string;
  allowCamera?: boolean;
}

export function FileUpload({
  userId,
  folder,
  bucket = "portal-documents",
  value,
  onUploaded,
  label = "Upload Document / Photo (Max 5MB)",
  allowCamera = true,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("Unsupported file type. Allowed: JPG, PNG, WEBP, PDF.");
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      toast.error("File exceeds 5MB size limit.");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const safeName = `${Date.now()}_${sanitizeFilename(file.name)}`;
      const path =
        bucket === "org-assets"
          ? `${folder}/${safeName}`
          : `${userId}/${folder}/${safeName}`;

      const { error } = await supabase.storage.from(bucket).upload(path, file, {
        upsert: false,
        contentType: file.type,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      if (bucket === "org-assets") {
        const { data } = supabase.storage.from(bucket).getPublicUrl(path);
        onUploaded(data.publicUrl);
      } else {
        onUploaded(path);
      }
      toast.success("File uploaded securely.");
    } catch {
      toast.error("File upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_TYPES.join(",")}
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        {allowCamera && (
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileUp className="h-4 w-4" />
          )}
          {label}
        </Button>

        {allowCamera && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => cameraRef.current?.click()}
          >
            <Camera className="h-4 w-4" />
            Take Photo
          </Button>
        )}
      </div>

      {value && (
        <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs text-green-800">
          <span className="inline-flex items-center gap-1.5 truncate">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
            <span className="truncate">{value.split("/").pop()}</span>
          </span>
          <button
            type="button"
            onClick={() => onUploaded(null)}
            className="ml-2 text-green-700 hover:text-red-600"
            aria-label="Remove uploaded file"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
