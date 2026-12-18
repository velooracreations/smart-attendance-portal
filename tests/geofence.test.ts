import { describe, expect, it } from "vitest";
import { checkGeofence, haversineDistanceMeters } from "@/lib/calculations/geofence";

describe("geofence calculations", () => {
  const officeLat = 23.0225;
  const officeLng = 72.5714;

  it("returns 0 meters for identical coordinates", () => {
    expect(haversineDistanceMeters(officeLat, officeLng, officeLat, officeLng)).toBe(0);
  });

  it("detects inside range within 100m radius", () => {
    // ~55m north of office
    const res = checkGeofence(officeLat + 0.0005, officeLng, officeLat, officeLng, 100);
    expect(res.inside).toBe(true);
    expect(res.distanceMeters).toBeGreaterThan(40);
    expect(res.distanceMeters).toBeLessThan(70);
  });

  it("detects outside range beyond 100m radius", () => {
    // ~222m north of office
    const res = checkGeofence(officeLat + 0.002, officeLng, officeLat, officeLng, 100);
    expect(res.inside).toBe(false);
    expect(res.distanceMeters).toBeGreaterThan(200);
  });
});
