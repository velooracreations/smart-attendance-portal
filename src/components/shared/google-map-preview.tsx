"use client";

import { ExternalLink, MapPin } from "lucide-react";

interface GoogleMapPreviewProps {
  query: string;
  origin?: string;
  destination?: string;
  latitude?: number | null;
  longitude?: number | null;
  title?: string;
}

export function GoogleMapPreview({
  query,
  origin,
  destination,
  latitude,
  longitude,
  title = "Location Map",
}: GoogleMapPreviewProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const hasRoute = Boolean(origin && destination);

  const externalUrl = hasRoute
    ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
        origin!
      )}&destination=${encodeURIComponent(destination!)}`
    : latitude && longitude
    ? `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

  const embedUrl = apiKey
    ? hasRoute
      ? `https://www.google.com/maps/embed/v1/directions?key=${apiKey}&origin=${encodeURIComponent(
          origin!
        )}&destination=${encodeURIComponent(destination!)}`
      : `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${encodeURIComponent(
          latitude && longitude ? `${latitude},${longitude}` : query
        )}`
    : null;

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
      {embedUrl ? (
        <iframe
          title={title}
          src={embedUrl}
          className="w-full h-56 border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      ) : (
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB] shrink-0">
              <MapPin className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {hasRoute ? `${origin} → ${destination}` : query}
              </p>
              <p className="text-[11px] text-slate-500">
                Manual address saved · Open in Google Maps to inspect route
              </p>
            </div>
          </div>
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-[#2563EB] hover:bg-blue-50 shrink-0"
          >
            Open Map <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}
