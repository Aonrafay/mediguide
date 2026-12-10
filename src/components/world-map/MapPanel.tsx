"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type { MapCountry, WorldMapLabels } from "./types";

/* ----------------------------- User location ------------------------------ */

type UserLocation =
  | { status: "idle" | "asking" | "denied" | "unavailable"; lat: null; lng: null }
  | { status: "ready"; lat: number; lng: number };

/**
 * Asks for the browser's geolocation once a city is selected. Fails silently
 * to `denied` / `unavailable` so the panel keeps working without it.
 */
function useUserLocation(active: boolean): UserLocation {
  const [location, setLocation] = useState<UserLocation>({
    status: "idle",
    lat: null,
    lng: null,
  });

  useEffect(() => {
    if (!active || location.status !== "idle") return;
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
  }, [active, location.status]);

  return location;
}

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
  return Math.round(km / 5) * 5 < 1000
    ? String(Math.round(km / 5) * 5)
    : String(Math.round(km / 50) * 50);
}

type Props = {
  countries: MapCountry[];
  labels: WorldMapLabels;
  selectedCode: string | null;
  selectedCityId: string | null;
  onSelectCountry: (code: string) => void;
  onSelectCity: (id: string) => void;
  onBackToCountry: () => void;
  onReset: () => void;
};

const listButton =
  "flex w-full items-center gap-3 rounded-xl border border-gray-bg bg-gray-bg px-4 py-3 text-left transition hover:border-teal";

/**
 * Drill-down panel beside the globe: world -> country -> city -> facility.
 * Every level is reachable from the globe, from this panel, or by keyboard.
 */
export default function MapPanel({
  countries,
  labels,
  selectedCode,
  selectedCityId,
  onSelectCountry,
  onSelectCity,
  onBackToCountry,
  onReset,
}: Props) {
  const country = countries.find((entry) => entry.code === selectedCode) ?? null;
  const city = country?.cities.find((entry) => entry.id === selectedCityId) ?? null;

  // Resolve the visitor's location once they drill into a city so each
  // facility card can show how far away it is.
  const location = useUserLocation(city != null);
  const distanceLabel =
    city && location.status === "ready"
      ? labels.distanceKm.replace(
          "{n}",
          formatKm(haversineKm(location, { lat: city.lat, lng: city.lng }))
        )
      : null;

  return (
    <aside className="flex flex-col rounded-3xl border border-gray-bg bg-white p-5 sm:p-6 lg:max-h-[560px] lg:overflow-y-auto">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1 text-sm text-navy/55">
        {country ? (
          <button type="button" onClick={onReset} className="hover:text-teal">
            {labels.world}
          </button>
        ) : (
          <span className="font-medium text-navy">{labels.world}</span>
        )}

        {country && (
          <>
            <span className="text-navy/35">/</span>
            {city ? (
              <button type="button" onClick={onBackToCountry} className="hover:text-teal">
                {country.name}
              </button>
            ) : (
              <span className="font-medium text-navy">{country.name}</span>
            )}
          </>
        )}

        {city && (
          <>
            <span className="text-navy/35">/</span>
            <span className="font-medium text-navy">{city.name}</span>
          </>
        )}
      </nav>

      <div className="mt-4 flex-1">
        {/* Level 0 — pick a country */}
        {!country && (
          <>
            <h3 className="font-bold text-navy">{labels.selectPrompt}</h3>
            <div className="mt-3 grid gap-2">
              {countries.map((entry) => (
                <button
                  key={entry.code}
                  type="button"
                  onClick={() => onSelectCountry(entry.code)}
                  className={listButton}
                >
                  <span className="text-2xl">{entry.flag}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{entry.name}</span>
                    <span className="block text-xs text-navy/55">{entry.citiesLabel}</span>
                  </span>
                  <span className="ms-auto text-navy/35">→</span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Level 1 — pick a city */}
        {country && !city && (
          <>
            <div className="flex items-center gap-3">
              <span className="text-4xl">{country.flag}</span>
              <div className="min-w-0">
                <h3 className="truncate text-xl font-bold text-navy">{country.name}</h3>
                <p className="text-sm text-navy/55">{country.citiesLabel}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-2">
              {country.cities.length === 0 && (
                <p className="text-sm text-navy/55">{labels.noCities}</p>
              )}
              {country.cities.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectCity(entry.id)}
                  className={listButton}
                >
                  <span className="text-lg">📍</span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{entry.name}</span>
                  </span>
                  <span className="ms-auto shrink-0 text-xs text-navy/55">
                    {entry.facilitiesLabel}
                  </span>
                </button>
              ))}
            </div>

            <Link
              href={`/c/${country.code.toLowerCase()}`}
              className="mt-4 inline-block text-sm font-semibold text-teal hover:underline"
            >
              {labels.viewCountry}
            </Link>
          </>
        )}

        {/* Level 2 — pick a facility */}
        {country && city && (
          <>
            <div className="flex items-center gap-3">
              <span className="text-4xl">{country.flag}</span>
              <div className="min-w-0">
                <h3 className="truncate text-xl font-bold text-navy">{city.name}</h3>
                <p className="text-sm text-navy/55">{city.facilitiesLabel}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-2">
              {city.facilities.length === 0 && (
                <p className="text-sm text-navy/55">{labels.noFacilities}</p>
              )}
              {city.facilities.map((entry) => (
                <Link key={entry.id} href={`/facility/${entry.id}`} className={listButton}>
                  <span className="text-2xl">{entry.icon}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{entry.name}</span>
                    <span className="block text-xs text-navy/55">{entry.doctorsLabel}</span>
                    {distanceLabel && (
                      <span className="block text-xs font-medium text-teal">
                        📍 {distanceLabel}
                      </span>
                    )}
                    {!distanceLabel && location.status === "asking" && (
                      <span className="block text-xs text-navy/45">
                        {labels.distanceMeasuring}
                      </span>
                    )}
                  </span>
                  <span className="ms-auto text-navy/35">→</span>
                </Link>
              ))}
            </div>

            <Link
              href={`/c/${country.code.toLowerCase()}/${city.slug}`}
              className="mt-4 inline-block text-sm font-semibold text-teal hover:underline"
            >
              {labels.viewCity}
            </Link>
          </>
        )}
      </div>

      {country && (
        <div className="mt-5 border-t border-gray-bg pt-4">
          <button
            type="button"
            onClick={onReset}
            className="text-sm font-semibold text-teal hover:underline"
          >
            {labels.reset}
          </button>
        </div>
      )}
    </aside>
  );
}
