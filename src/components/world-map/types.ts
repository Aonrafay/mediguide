/**
 * Serializable shapes passed from the home Server Component into the client
 * world-map tree. Everything here must stay plain data (no functions) so it can
 * cross the server -> client boundary.
 */

export type MapFacility = {
  id: string;
  name: string;
  icon: string;
  /** Pre-translated "👨‍⚕️ 3 doctors" label. */
  doctorsLabel: string;
  /** Exact coordinates when the DB has them (null = fall back to city centre). */
  lat: number | null;
  lng: number | null;
  /** True when the logged-in patient has an appointment here. */
  booked: boolean;
};

/** Facility pin drawn on the focused globe (spread around its city centre). */
export type MapFacilityMarker = {
  id: string;
  name: string;
  icon: string;
  lat: number;
  lng: number;
  /** True when the logged-in patient has an appointment here. */
  booked: boolean;
};

export type MapCity = {
  id: string;
  name: string;
  /** URL slug for /c/[countryCode]/[citySlug] */
  slug: string;
  lat: number;
  lng: number;
  /** Pre-translated "2 facilities" label. */
  facilitiesLabel: string;
  facilities: MapFacility[];
};

export type MapCountry = {
  /** ISO-2, e.g. "PK" — also the GeoJSON key used to highlight it. */
  code: string;
  name: string;
  flag: string;
  lat: number;
  lng: number;
  /** Pre-translated "4 cities" label. */
  citiesLabel: string;
  cities: MapCity[];
};

export type WorldMapLabels = {
  title: string;
  subtitle: string;
  hint: string;
  reset: string;
  selectPrompt: string;
  world: string;
  back: string;
  cities: string;
  facilities: string;
  noCities: string;
  noFacilities: string;
  viewCountry: string;
  viewCity: string;
  /** "{n} km from you" — straight-line distance to the selected city. */
  distanceKm: string;
  /** Shown while the browser is still resolving the user's location. */
  distanceMeasuring: string;
  /** Badge for facilities the patient already has a booking at. */
  booked: string;
};
