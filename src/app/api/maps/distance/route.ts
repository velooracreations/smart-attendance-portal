import { NextResponse } from "next/server";
import { getApiAuthContext } from "@/lib/security/rbac";

export async function POST(request: Request) {
  const auth = await getApiAuthContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = await request.json().catch(() => ({}));
  const origin = typeof body.origin === "string" ? body.origin.trim() : "";
  const destination =
    typeof body.destination === "string" ? body.destination.trim() : "";

  if (!origin || !destination) {
    return NextResponse.json(
      { error: "Both starting location and destination are required." },
      { status: 400 }
    );
  }

  const apiKey =
    process.env.GOOGLE_MAPS_SERVER_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        available: false,
        error:
          "Google Maps API key is not configured. Please enter distance manually.",
      },
      { status: 200 }
    );
  }

  try {
    const params = new URLSearchParams({
      origins: origin,
      destinations: destination,
      units: "metric",
      key: apiKey,
    });

    const resp = await fetch(
      `https://maps.googleapis.com/maps/api/distancematrix/json?${params.toString()}`,
      { cache: "no-store" }
    );
    const data = await resp.json();
    const element = data?.rows?.[0]?.elements?.[0];

    if (element?.status === "OK" && element.distance?.value) {
      const km = Number((element.distance.value / 1000).toFixed(2));
      return NextResponse.json({
        available: true,
        distanceKm: km,
        durationText: element.duration?.text ?? null,
      });
    }

    return NextResponse.json({
      available: false,
      error: "Could not calculate route distance automatically. Enter manually.",
    });
  } catch {
    return NextResponse.json({
      available: false,
      error: "Google Maps service unavailable. Enter distance manually.",
    });
  }
}
