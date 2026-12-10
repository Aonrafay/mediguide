/**
 * Static geography helpers for the home-page 3D world map.
 *
 * The database stores no coordinates, so country/city positions live here as a
 * small lookup table covering every country and city we seed. Countries or
 * cities missing from these tables are simply skipped by the map.
 */

export type LatLng = { lat: number; lng: number };

/** ISO-2 country code -> map centre. */
export const COUNTRY_GEO: Record<string, LatLng> = {
  PK: { lat: 30.3753, lng: 69.3451 },
  AE: { lat: 23.4241, lng: 53.8478 },
  SA: { lat: 23.8859, lng: 45.0792 },
  TR: { lat: 38.9637, lng: 35.2433 },
  MY: { lat: 4.2105, lng: 101.9758 },
  IN: { lat: 20.5937, lng: 78.9629 },
};

/** City name -> coordinates (city names are unique across the seeded countries). */
export const CITY_GEO: Record<string, LatLng> = {
  // Pakistan
  Lahore: { lat: 31.5204, lng: 74.3587 },
  Karachi: { lat: 24.8607, lng: 67.0011 },
  Islamabad: { lat: 33.6844, lng: 73.0479 },
  Multan: { lat: 30.1575, lng: 71.5249 },
  // United Arab Emirates
  Dubai: { lat: 25.2048, lng: 55.2708 },
  "Abu Dhabi": { lat: 24.4539, lng: 54.3773 },
  Sharjah: { lat: 25.3463, lng: 55.4209 },
  // Saudi Arabia
  Riyadh: { lat: 24.7136, lng: 46.6753 },
  Jeddah: { lat: 21.4858, lng: 39.1925 },
  Makkah: { lat: 21.3891, lng: 39.8579 },
  // Turkey
  Istanbul: { lat: 41.0082, lng: 28.9784 },
  Ankara: { lat: 39.9334, lng: 32.8597 },
  Izmir: { lat: 38.4237, lng: 27.1428 },
  // Malaysia
  "Kuala Lumpur": { lat: 3.139, lng: 101.6869 },
  Penang: { lat: 5.4141, lng: 100.3288 },
  "Johor Bahru": { lat: 1.4927, lng: 103.7414 },
  // India
  Delhi: { lat: 28.6139, lng: 77.209 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Bangalore: { lat: 12.9716, lng: 77.5946 },
};

const DEG = Math.PI / 180;

/**
 * Lat/lng -> XYZ on a sphere (Y up, radius defaults to 1).
 * Conventional equirectangular mapping used by three.js globes.
 */
export function latLngToVector3(
  lat: number,
  lng: number,
  radius = 1
): [number, number, number] {
  const phi = (90 - lat) * DEG;
  const theta = (lng + 180) * DEG;
  return [
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  ];
}

/**
 * Spread `count` points in a small ring around a centre coordinate.
 * Facilities in the same city share the city's coordinates in the DB, so this
 * gives each one its own clickable spot on the map instead of stacking them.
 */
export function spreadAround(
  center: LatLng,
  count: number,
  index: number,
  radiusDeg = 0.28
): LatLng {
  if (count <= 1) return center;
  const angle = (2 * Math.PI * index) / count;
  return {
    lat: center.lat + radiusDeg * Math.cos(angle),
    lng:
      center.lng +
      (radiusDeg * Math.sin(angle)) / Math.max(0.2, Math.cos(center.lat * DEG)),
  };
}
