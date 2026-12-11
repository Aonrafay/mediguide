"use client";

import Link from "next/link";

import type { MapCountry, WorldMapLabels } from "./types";

type Props = {
  countries: MapCountry[];
  labels: WorldMapLabels;
  selectedCode: string | null;
  selectedCityId: string | null;
  /** Per-facility "≈ X km from you" labels keyed by facility id. */
  facilityDistances: Record<string, string>;
  locationStatus: "idle" | "asking" | "ready" | "denied" | "unavailable";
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
  facilityDistances,
  locationStatus,
  onSelectCountry,
  onSelectCity,
  onBackToCountry,
  onReset,
}: Props) {
  const country = countries.find((entry) => entry.code === selectedCode) ?? null;
  const city = country?.cities.find((entry) => entry.id === selectedCityId) ?? null;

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
                    {entry.booked && (
                      <span className="mt-0.5 inline-block rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-700">
                        ✅ {labels.booked}
                      </span>
                    )}
                    {facilityDistances[entry.id] && (
                      <span className="block text-xs font-medium text-teal">
                        📍 {facilityDistances[entry.id]}
                      </span>
                    )}
                    {!facilityDistances[entry.id] && locationStatus === "asking" && (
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
