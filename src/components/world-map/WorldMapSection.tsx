"use client";

import dynamic from "next/dynamic";

import MapSkeleton from "./MapSkeleton";
import type { MapCountry, WorldMapLabels } from "./types";

/**
 * three.js is browser-only, so the globe is loaded on the client with
 * `ssr: false`. Per the Next.js docs this must live inside a Client Component —
 * the home page stays a Server Component and only passes plain data.
 */
const WorldMap = dynamic(() => import("./WorldMap"), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

export default function WorldMapSection({
  countries,
  labels,
}: {
  countries: MapCountry[];
  labels: WorldMapLabels;
}) {
  return <WorldMap countries={countries} labels={labels} />;
}
