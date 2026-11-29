"use client";

import { useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function DocumentViewerLink({
  path,
  label = "View Attachment",
}: {
  path: string | null | undefined;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);

  if (!path) return null;

  const handleOpen = async () => {
    setLoading(true);
    try {
      const resp = await fetch(
        `/api/documents/signed-url?path=${encodeURIComponent(path)}`
      );
      const data = await resp.json();
      if (!resp.ok || !data.url) {
        toast.error(data.error || "Unable to open document");
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Failed to load document");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleOpen}
      disabled={loading}
      className="h-7 px-2.5 text-xs text-[#2563EB]"
    >
      {loading ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <ExternalLink className="h-3 w-3" />
      )}
      {label}
    </Button>
  );
}
