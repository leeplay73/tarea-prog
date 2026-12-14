/** Radio medio de la Tierra en metros (IUGG). */
export const EARTH_RADIUS_M = 6_371_000;

export interface LatLng {
  lat: number;
  lng: number;
}

const toRad = (deg: number): number => (deg * Math.PI) / 180;

/**
 * Distancia ortodrómica (sobre la superficie de la esfera) entre dos puntos
 * usando la fórmula de Haversine:
 *
 *   a = sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2)
 *   c = 2 · atan2(√a, √(1−a))
 *   d = R · c
 *
 * @returns distancia en metros
 */
export function haversineDistance(p1: LatLng, p2: LatLng): number {
  const phi1 = toRad(p1.lat);
  const phi2 = toRad(p2.lat);
  const dPhi = toRad(p2.lat - p1.lat);
  const dLambda = toRad(p2.lng - p1.lng);

  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_M * c;
}

/** ¿El punto está dentro del círculo (centro, radio en metros)? */
export function isInsideGeofence(point: LatLng, center: LatLng, radiusM: number): boolean {
  return haversineDistance(point, center) <= radiusM;
}

/** Formatea metros como "850 m" o "1.24 km". */
export function formatDistance(m: number): string {
  return m < 1000 ? `${m.toFixed(1)} m` : `${(m / 1000).toFixed(2)} km`;
}
