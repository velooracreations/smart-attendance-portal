export interface GeofenceConfig {
  enabled: boolean;
  latitude: number | null;
  longitude: number | null;
  radius_meters: number;
  auto_punch: boolean;
  exit_grace_minutes: number;
}

export const DEFAULT_GEOFENCE_CONFIG: GeofenceConfig = {
  enabled: false,
  latitude: null,
  longitude: null,
  radius_meters: 100,
  auto_punch: false,
  exit_grace_minutes: 5,
};

/**
 * Computes great-circle distance between two GPS coordinates in meters
 * using the Haversine formula.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const EARTH_RADIUS_M = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(EARTH_RADIUS_M * c);
}

/**
 * Returns whether the given coordinate lies within the configured geofence radius.
 */
export function checkGeofence(
  userLat: number,
  userLng: number,
  officeLat: number,
  officeLng: number,
  radiusMeters: number
): { inside: boolean; distanceMeters: number } {
  const distanceMeters = haversineDistanceMeters(
    userLat,
    userLng,
    officeLat,
    officeLng
  );
  return {
    inside: distanceMeters <= radiusMeters,
    distanceMeters,
  };
}
