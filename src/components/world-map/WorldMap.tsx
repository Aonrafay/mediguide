"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { spreadAround } from "@/lib/geo";
import CityMap from "./CityMap";
import Globe, { ZOOM } from "./Globe";
import MapPanel from "./MapPanel";
import type { MapCountry, MapFacilityMarker, WorldMapLabels } from "./types";

/* ----------------------------- User location ------------------------------ */

type UserLocation =
  | { status: "idle" | "asking" | "denied" | "unavailable"; lat: null; lng: null }
  | { status: "ready"; lat: number; lng: number };

/** Great-circle (haversine) distance in kilometres. */
function haversineKm(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

function formatKm(km: number): string {
  if (km < 10) return km.toFixed(1);
  if (km < 100) return km.toFixed(0);
  const rounded = km < 1000 ? Math.round(km / 5) * 5 : Math.round(km / 50) * 50;
  return String(rounded);
}

/**
 * Holds the country -> city -> facility selection and lays out the globe next
 * to its drill-down panel. All data arrives as serializable props from the
 * home Server Component.
 */
export default function WorldMap({
  countries,
  labels,
}: {
  countries: MapCountry[];
  labels: WorldMapLabels;
}) {
  const router = useRouter();
  const [code, setCode] = useState<string | null>(null);
  const [cityId, setCityId] = useState<string | null>(null);

  const country = useMemo(
    () => countries.find((entry) => entry.code === code) ?? null,
    [countries, code]
  );
  const city = useMemo(
    () => country?.cities.find((entry) => entry.id === cityId) ?? null,
    [country, cityId]
  );

  // Ask for geolocation once the visitor drills into a city so we can draw
  // distance arcs on the globe and label distances in the panel.
  const [location, setLocation] = useState<UserLocation>({
    status: "idle",
    lat: null,
    lng: null,
  });
  const wantsLocation = city != null;
  useEffect(() => {
    if (!wantsLocation || location.status !== "idle") return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocation({ status: "unavailable", lat: null, lng: null });
      return;
    }
    setLocation((prev) => (prev.status === "idle" ? { ...prev, status: "asking" } : prev));
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setLocation({
          status: "ready",
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      (error) =>
        setLocation({
          status: error.code === error.PERMISSION_DENIED ? "denied" : "unavailable",
          lat: null,
          lng: null,
        }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600_000 }
    );
  }, [wantsLocation, location.status]);

  const userLatLng =
    location.status === "ready"
      ? { lat: location.lat, lng: location.lng }
      : null;

  // Memoised so the camera only re-targets when the selection really changes.
  const focusLat = city?.lat ?? country?.lat ?? null;
  const focusLng = city?.lng ?? country?.lng ?? null;
  const focus = useMemo(
    () => (focusLat != null && focusLng != null ? { lat: focusLat, lng: focusLng } : null),
    [focusLat, focusLng]
  );

  // Zoom level per drill-down level: world -> country -> city.
  const focusDistance = city ? ZOOM.city : country ? ZOOM.country : ZOOM.world;

  // City pins for the selected country — the globe draws these so the
  // drill-down is visible in 3D as well as in the side panel.
  const cityMarkers = useMemo(
    () =>
      country
        ? country.cities.map((entry) => ({
            id: entry.id,
            lat: entry.lat,
            lng: entry.lng,
            selected: entry.id === cityId,
          }))
        : [],
    [country, cityId]
  );

  // Facility pins for the selected city. Uses exact DB coordinates when the
  // facility has them; otherwise falls back to the city centre spread in a
  // small ring so each pin is still individually clickable.
  const facilityMarkers = useMemo<MapFacilityMarker[]>(() => {
    if (!city) return [];
    const count = city.facilities.length;
    return city.facilities.map((entry, index) => {
      const base = {
        id: entry.id,
        name: entry.name,
        icon: entry.icon,
        booked: entry.booked,
      };
      if (entry.lat != null && entry.lng != null) {
        return { ...base, lat: entry.lat, lng: entry.lng };
      }
      const pos = spreadAround({ lat: city.lat, lng: city.lng }, count, index);
      return { ...base, lat: pos.lat, lng: pos.lng };
    });
  }, [city]);

  // Great-circle arcs from the patient to every visible facility.
  const distanceArcs = useMemo(() => {
    if (!userLatLng) return [];
    return facilityMarkers.map((facility) => ({
      id: facility.id,
      from: [userLatLng.lat, userLatLng.lng] as [number, number],
      to: [facility.lat, facility.lng] as [number, number],
    }));
  }, [userLatLng, facilityMarkers]);

  // Distance label per facility — now accurate to the facility's own
  // coordinates when the DB has them (city centre otherwise).
  const facilityDistances = useMemo<Record<string, string>>(() => {
    if (!userLatLng) return {};
    const map: Record<string, string> = {};
    for (const facility of facilityMarkers) {
      const km = haversineKm(userLatLng, { lat: facility.lat, lng: facility.lng });
      map[facility.id] = labels.distanceKm.replace("{n}", formatKm(km));
    }
    return map;
  }, [userLatLng, facilityMarkers, labels.distanceKm]);

  const selectCountry = useCallback((nextCode: string) => {
    setCode(nextCode);
    setCityId(null);
  }, []);
  const selectCity = useCallback((nextCityId: string) => setCityId(nextCityId), []);
  const backToCountry = useCallback(() => setCityId(null), []);
  const reset = useCallback(() => {
    setCode(null);
    setCityId(null);
  }, []);
  const selectFacility = useCallback(
    (id: string) => router.push(`/facility/${id}`),
    [router]
  );

  return (
    <section className="mx-auto max-w-6xl px-4 py-14">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy">{labels.title}</h2>
          <p className="mt-1 text-navy/55">{labels.subtitle}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div
          className="relative h-[380px] overflow-hidden rounded-3xl border border-gray-bg sm:h-[460px] lg:h-[560px]"
          style={{
            background:
              "radial-gradient(circle at 50% 38%, #10404f 0%, #071b2b 62%, #030e16 100%)",
          }}
        >
          {city ? (
            /* City level → real street map with every road, plus our pins */
            <CityMap
              city={{ name: city.name, lat: city.lat, lng: city.lng }}
              facilities={facilityMarkers}
              userLatLng={userLatLng}
              distanceArcs={distanceArcs}
              labels={labels}
            />
          ) : (
            /* World / country level → 3D globe */
            <>
              <Globe
                countries={countries}
                cities={cityMarkers}
                facilities={facilityMarkers}
                userLocation={userLatLng}
                distanceArcs={distanceArcs}
                selectedCode={code}
                focus={focus}
                focusDistance={focusDistance}
                onSelectCountry={selectCountry}
                onSelectCity={selectCity}
                onSelectFacility={selectFacility}
              />
              <p className="pointer-events-none absolute inset-x-0 bottom-3 z-10 text-center text-[11px] text-white/45">
                {labels.hint}
              </p>
            </>
          )}
        </div>

        <MapPanel
          countries={countries}
          labels={labels}
          selectedCode={code}
          selectedCityId={cityId}
          facilityDistances={facilityDistances}
          locationStatus={location.status}
          onSelectCountry={selectCountry}
          onSelectCity={selectCity}
          onBackToCountry={backToCountry}
          onReset={reset}
        />
      </div>
    </section>
  );
}
