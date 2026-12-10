"use client";

import { useCallback, useMemo, useState } from "react";

import Globe from "./Globe";
import MapPanel from "./MapPanel";
import type { MapCountry, WorldMapLabels } from "./types";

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

  // Memoised so the camera only re-targets when the selection really changes.
  const focusLat = city?.lat ?? country?.lat ?? null;
  const focusLng = city?.lng ?? country?.lng ?? null;
  const focus = useMemo(
    () => (focusLat != null && focusLng != null ? { lat: focusLat, lng: focusLng } : null),
    [focusLat, focusLng]
  );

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
          <Globe
            countries={countries}
            cities={cityMarkers}
            selectedCode={code}
            focus={focus}
            onSelectCountry={selectCountry}
            onSelectCity={selectCity}
          />
          <p className="pointer-events-none absolute inset-x-0 bottom-3 z-10 text-center text-[11px] text-white/45">
            {labels.hint}
          </p>
        </div>

        <MapPanel
          countries={countries}
          labels={labels}
          selectedCode={code}
          selectedCityId={cityId}
          onSelectCountry={selectCountry}
          onSelectCity={selectCity}
          onBackToCountry={backToCountry}
          onReset={reset}
        />
      </div>
    </section>
  );
}
