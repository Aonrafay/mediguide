"use client";

/**
 * Real street map (OpenStreetMap via Leaflet) shown when a city is selected.
 * Registered facilities render as branded pins — amber for available, green
 * when the logged-in patient already has a booking — while the underlying
 * map shows every road, street and landmark of the city.
 */

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import { useEffect, useMemo } from "react";

import type { MapFacilityMarker, WorldMapLabels } from "./types";

type Props = {
  city: { name: string; lat: number; lng: number };
  facilities: MapFacilityMarker[];
  userLatLng: { lat: number; lng: number } | null;
  /** Great-circle routes from the patient to each facility. */
  distanceArcs: Array<{ id: string; from: [number, number]; to: [number, number] }>;
  labels: WorldMapLabels;
};

/* -------------------------------- Markers -------------------------------- */

const PIN = `{
  display:flex;align-items:center;justify-content:center;
  width:34px;height:34px;
  border-radius:50% 50% 50% 0;
  border:2px solid #ffffff;
  box-shadow:0 3px 8px rgba(0,0,0,.4);
  transform:rotate(-45deg);
  font-size:16px;line-height:1;
}`;

function facilityIcon(facility: MapFacilityMarker): L.DivIcon {
  const bg = facility.booked ? "#16a34a" : "#f59e0b";
  return L.divIcon({
    className: "",
    html: `<div style="${PIN}background:${bg}"><span style="transform:rotate(45deg);display:block">${facility.icon}</span></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -32],
  });
}

function userIcon(): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;border-radius:50%;background:#38bdf8;border:3px solid #fff;box-shadow:0 0 0 6px rgba(56,189,248,.3),0 2px 6px rgba(0,0,0,.35)"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

/* ------------------------------ Map helpers ------------------------------ */

/** Re-frame the viewport whenever the visible points change. */
function FitBounds({
  bounds,
}: {
  bounds: [[number, number], [number, number]] | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (bounds) map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
  }, [map, bounds]);
  return null;
}

/* -------------------------------- Component ------------------------------ */

export default function CityMap({ city, facilities, userLatLng, distanceArcs, labels }: Props) {
  // Frame the city around its facilities (or the city centre when empty).
  const bounds = useMemo<[[number, number], [number, number]] | null>(() => {
    const points: Array<[number, number]> = facilities.map((f) => [f.lat, f.lng]);
    if (userLatLng) points.push([userLatLng.lat, userLatLng.lng]);
    if (points.length === 0) return null;
    const lats = points.map((p) => p[0]);
    const lngs = points.map((p) => p[1]);
    return [
      [Math.min(...lats), Math.min(...lngs)],
      [Math.max(...lats), Math.max(...lngs)],
    ];
  }, [facilities, userLatLng]);

  return (
    <div className="absolute inset-0 z-0">
      <MapContainer
        center={[city.lat, city.lng]}
        zoom={12}
        zoomControl
        scrollWheelZoom
        className="h-full w-full"
        style={{ background: "#e8eef2" }}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          subdomains={["a", "b", "c", "d"]}
          maxZoom={19}
        />

        <FitBounds bounds={bounds} />

        {/* Distance lines: patient -> each registered facility */}
        {distanceArcs.map((arc) => (
          <Polyline
            key={arc.id}
            positions={[
              [arc.from[0], arc.from[1]],
              [arc.to[0], arc.to[1]],
            ]}
            pathOptions={{ color: "#0ea5e9", weight: 2, dashArray: "6 8", opacity: 0.85 }}
          />
        ))}

        {/* The patient's own position */}
        {userLatLng && (
          <Marker position={[userLatLng.lat, userLatLng.lng]} icon={userIcon()}>
            <Popup>{labels.distanceMeasuring.replace("…", "")}</Popup>
          </Marker>
        )}

        {/* Registered facilities — the only highlighted pins on the map */}
        {facilities.map((facility) => (
          <Marker
            key={facility.id}
            position={[facility.lat, facility.lng]}
            icon={facilityIcon(facility)}
          >
            <Popup>
              <div className="min-w-40 text-sm">
                <p className="font-semibold">
                  {facility.icon} {facility.name}
                </p>
                {facility.booked && (
                  <p className="mt-0.5 text-xs font-medium text-green-700">
                    ✅ {labels.booked}
                  </p>
                )}
                <a
                  href={`/facility/${facility.id}`}
                  className="mt-1 inline-block text-xs font-semibold text-teal hover:underline"
                >
                  View details →
                </a>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
