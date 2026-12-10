"use client";

import { Line, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { latLngToVector3 } from "@/lib/geo";
import type { MapCountry, MapFacilityMarker } from "./types";

/* ------------------------------ GeoJSON model ----------------------------- */

type Ring = number[][];
type Geometry = { type: string; coordinates: unknown };
type Feature = { properties: { iso2: string }; geometry: Geometry };
type WorldGeo = { features: Feature[] };

/* ----------------------------- Geometry helpers --------------------------- */

const FILL_RADIUS = 1.003;
const LINE_RADIUS = 1.007;
const MARKER_RADIUS = 1.02;

/** Split a GeoJSON Polygon / MultiPolygon into its individual polygons. */
function polygonsOf(geometry: Geometry): Array<{ outer: Ring; holes: Ring[] }> {
  if (geometry.type === "Polygon") {
    const rings = geometry.coordinates as Ring[];
    return rings.length ? [{ outer: rings[0]!, holes: rings.slice(1) }] : [];
  }
  if (geometry.type === "MultiPolygon") {
    return (geometry.coordinates as Ring[][]).flatMap((rings) =>
      rings.length ? [{ outer: rings[0]!, holes: rings.slice(1) }] : []
    );
  }
  return [];
}

/** Every ring of a feature (used for the border line overlay). */
function allRings(geometry: Geometry): Ring[] {
  if (geometry.type === "Polygon") return geometry.coordinates as Ring[];
  if (geometry.type === "MultiPolygon") return (geometry.coordinates as Ring[][]).flat();
  return [];
}

/** Re-project longitudes so a ring crossing ±180° stays a simple polygon. */
function unwrapRing(ring: Ring): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  if (ring.length === 0) return points;
  let prev = Number(ring[0]![0]);
  points.push([prev, Number(ring[0]![1])]);
  for (let i = 1; i < ring.length; i++) {
    let lng = Number(ring[i]![0]);
    const lat = Number(ring[i]![1]);
    while (lng - prev > 180) lng -= 360;
    while (lng - prev < -180) lng += 360;
    points.push([lng, lat]);
    prev = lng;
  }
  return points;
}

/** Triangulate a lon/lat polygon, then bend every vertex onto the sphere. */
function buildPolygonGeometry(
  outerRing: Ring,
  holeRings: Ring[]
): THREE.BufferGeometry | null {
  const outer = unwrapRing(outerRing);
  if (outer.length < 4) return null;

  const shape = new THREE.Shape();
  shape.moveTo(outer[0]![0], outer[0]![1]);
  for (let i = 1; i < outer.length; i++) shape.lineTo(outer[i]![0], outer[i]![1]);

  for (const holeRing of holeRings) {
    const hole = unwrapRing(holeRing);
    if (hole.length < 4) continue;
    const path = new THREE.Path();
    path.moveTo(hole[0]![0], hole[0]![1]);
    for (let i = 1; i < hole.length; i++) path.lineTo(hole[i]![0], hole[i]![1]);
    shape.holes.push(path);
  }

  let geometry: THREE.BufferGeometry;
  try {
    geometry = new THREE.ShapeGeometry(shape);
  } catch {
    return null;
  }

  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = latLngToVector3(position.getY(i), position.getX(i), FILL_RADIUS);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      geometry.dispose();
      return null;
    }
    position.setXYZ(i, x, y, z);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/** All country outlines merged into a single line-segments geometry. */
function buildBorderGeometry(features: Feature[]): THREE.BufferGeometry {
  const values: number[] = [];
  for (const feature of features) {
    for (const ring of allRings(feature.geometry)) {
      const points = unwrapRing(ring);
      for (let i = 0; i + 1 < points.length; i++) {
        const a = latLngToVector3(points[i]![1], points[i]![0], LINE_RADIUS);
        const b = latLngToVector3(points[i + 1]![1], points[i + 1]![0], LINE_RADIUS);
        values.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(values), 3));
  return geometry;
}

/* -------------------------------- Stars ---------------------------------- */

function Stars() {
  const geometry = useMemo(() => {
    const count = 600;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const radius = 14 + Math.random() * 22;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);
    }
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return buffer;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry}>
      <pointsMaterial
        size={0.14}
        color="#b9e4e8"
        transparent
        opacity={0.55}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

/* ----------------------------- Camera focus ------------------------------- */

/** Camera distance from the globe centre for each drill-down level. */
export const ZOOM = {
  world: 3.1,
  country: 2.0,
  city: 1.75,
} as const;

/**
 * Glide the camera so the given lat/lng faces the viewer, zooming to the
 * requested distance so country / city selections fill the view.
 */
function CameraFocus({
  target,
  targetDistance,
}: {
  target: { lat: number; lng: number } | null;
  targetDistance: number;
}) {
  const camera = useThree((state) => state.camera);
  const destination = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (!target) {
      destination.current = null;
      return;
    }
    const [x, y, z] = latLngToVector3(target.lat, target.lng, 1);
    const direction = new THREE.Vector3(x, y, z).normalize();
    destination.current = direction.multiplyScalar(targetDistance);
  }, [target, targetDistance, camera]);

  useFrame((_, delta) => {
    const goal = destination.current;
    if (!goal) return;
    const step = 1 - Math.pow(0.0035, Math.min(delta, 0.1));
    camera.position.lerp(goal, step);
    if (camera.position.distanceTo(goal) < 0.004) destination.current = null;
  });

  return null;
}

/* -------------------------------- Markers -------------------------------- */

type MarkerState = "idle" | "hover" | "selected";

function Marker({
  lat,
  lng,
  state,
  onSelect,
  onHover,
}: {
  lat: number;
  lng: number;
  state: MarkerState;
  onSelect: () => void;
  onHover: (hovering: boolean) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const position = useMemo(() => latLngToVector3(lat, lng, MARKER_RADIUS), [lat, lng]);

  useFrame(({ clock }) => {
    const holder = group.current;
    if (!holder) return;
    const t = clock.elapsedTime;
    const base = state === "selected" ? 1.55 : state === "hover" ? 1.3 : 1;
    const pulse = state === "selected" ? 1 + Math.sin(t * 3.5) * 0.16 : 1;
    holder.scale.setScalar(base * pulse);

    const glowMesh = glow.current;
    if (glowMesh) {
      const material = glowMesh.material as THREE.MeshBasicMaterial;
      material.opacity =
        state === "selected"
          ? 0.34 + Math.sin(t * 3.5) * 0.12
          : state === "hover"
            ? 0.3
            : 0.18;
    }
  });

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    onHover(true);
  };

  return (
    <group ref={group} position={position}>
      {/* Invisible, generously sized hit target so the pin is easy to click. */}
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onPointerOver={handleOver}
        onPointerOut={() => onHover(false)}
      >
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <mesh ref={glow}>
        <sphereGeometry args={[0.045, 20, 20]} />
        <meshBasicMaterial color="#b9e4e8" transparent opacity={0.2} depthWrite={false} />
      </mesh>

      <mesh>
        <sphereGeometry args={[0.016, 16, 16]} />
        <meshBasicMaterial color={state === "idle" ? "#b9e4e8" : "#ffffff"} />
      </mesh>
    </group>
  );
}

/* --------------------------------- World --------------------------------- */

/** City pin for the selected country — visually distinct from country pins. */
export type CityMarkerData = {
  id: string;
  lat: number;
  lng: number;
  selected: boolean;
};

function CityMarker({
  lat,
  lng,
  selected,
  onSelect,
  onHover,
}: {
  lat: number;
  lng: number;
  selected: boolean;
  onSelect: () => void;
  onHover: (hovering: boolean) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const position = useMemo(() => latLngToVector3(lat, lng, 1.028), [lat, lng]);

  useFrame(({ clock }) => {
    const holder = group.current;
    if (!holder) return;
    const t = clock.elapsedTime;
    const base = selected ? 1.7 : 1;
    const pulse = selected ? 1 + Math.sin(t * 4) * 0.18 : 1;
    holder.scale.setScalar(base * pulse);

    const glowMesh = glow.current;
    if (glowMesh) {
      const material = glowMesh.material as THREE.MeshBasicMaterial;
      material.opacity = selected ? 0.5 + Math.sin(t * 4) * 0.15 : 0.28;
    }
  });

  return (
    <group ref={group} position={position}>
      {/* Invisible hit target — easier to click than the tiny visible dot. */}
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          onHover(true);
        }}
        onPointerOut={() => onHover(false)}
      >
        <sphereGeometry args={[0.06, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <mesh ref={glow}>
        <sphereGeometry args={[0.038, 20, 20]} />
        <meshBasicMaterial
          color={selected ? "#57bccb" : "#167d8d"}
          transparent
          opacity={0.3}
          depthWrite={false}
        />
      </mesh>

      <mesh>
        <sphereGeometry args={[0.013, 16, 16]} />
        <meshBasicMaterial color={selected ? "#ffffff" : "#57bccb"} />
      </mesh>
    </group>
  );
}

/* ------------------------ Facility & distance markers --------------------- */

/** Facility pin — warm amber so it stands out from aqua countries / teal cities. */
function FacilityMarker({
  lat,
  lng,
  name,
  onSelect,
  onHover,
}: {
  lat: number;
  lng: number;
  name: string;
  onSelect: () => void;
  onHover: (hovering: boolean) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const position = useMemo(() => latLngToVector3(lat, lng, 1.034), [lat, lng]);

  useFrame(({ clock }) => {
    const holder = group.current;
    if (!holder) return;
    const t = clock.elapsedTime;
    holder.scale.setScalar(1 + Math.sin(t * 3.2) * 0.12);

    const glowMesh = glow.current;
    if (glowMesh) {
      const material = glowMesh.material as THREE.MeshBasicMaterial;
      material.opacity = 0.35 + Math.sin(t * 3.2) * 0.14;
    }
  });

  return (
    <group ref={group} position={position}>
      {/* Invisible hit target so the small pin is easy to click. */}
      <mesh
        onClick={(event) => {
          event.stopPropagation();
          onSelect();
        }}
        onPointerOver={(event) => {
          event.stopPropagation();
          onHover(true);
        }}
        onPointerOut={() => onHover(false)}
      >
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      <mesh ref={glow}>
        <sphereGeometry args={[0.04, 20, 20]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.4} depthWrite={false} />
      </mesh>

      <mesh>
        <sphereGeometry args={[0.016, 16, 16]} />
        <meshBasicMaterial color="#fbbf24" />
      </mesh>

      {/* Slightly larger white core so it reads against the glow. */}
      <mesh>
        <sphereGeometry args={[0.008, 12, 12]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/** Patient's own location — a soft blue pulsing dot. */
function UserMarker({ lat, lng }: { lat: number; lng: number }) {
  const glow = useRef<THREE.Mesh>(null);
  const position = useMemo(() => latLngToVector3(lat, lng, 1.03), [lat, lng]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (glow.current) {
      const material = glow.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.45 + Math.sin(t * 3) * 0.2;
      glow.current.scale.setScalar(1 + Math.sin(t * 3) * 0.22);
    }
  });

  return (
    <group position={position}>
      <mesh ref={glow}>
        <sphereGeometry args={[0.05, 20, 20]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.016, 16, 16]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/**
 * Great-circle arc from the patient to a facility, lifted above the sphere so
 * it reads clearly against the globe.
 */
function DistanceArc({ from, to }: { from: [number, number]; to: [number, number] }) {
  const points = useMemo(() => {
    const a = new THREE.Vector3(...latLngToVector3(from[0], from[1], 1));
    const b = new THREE.Vector3(...latLngToVector3(to[0], to[1], 1));
    const arr: THREE.Vector3[] = [];
    const segments = 40;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(a, b, t).normalize();
      const r = 1 + 0.16 * Math.sin(Math.PI * t);
      arr.push(p.multiplyScalar(r));
    }
    return arr;
  }, [from, to]);

  return <Line points={points} color="#38bdf8" lineWidth={2} dashed={false} />;
}

type Fill = {
  key: string;
  iso2: string;
  geometry: THREE.BufferGeometry;
  active: boolean;
};

function World({
  world,
  countries,
  cities,
  facilities,
  userLocation,
  distanceArcs,
  activeCodes,
  hovered,
  selected,
  onHover,
  onSelect,
  onSelectCity,
  onHoverCity,
  onSelectFacility,
  onHoverFacility,
}: {
  world: WorldGeo;
  countries: MapCountry[];
  cities: CityMarkerData[];
  facilities: MapFacilityMarker[];
  userLocation: { lat: number; lng: number } | null;
  distanceArcs: Array<{ id: string; from: [number, number]; to: [number, number] }>;
  activeCodes: Set<string>;
  hovered: string | null;
  selected: string | null;
  onHover: (code: string | null) => void;
  onSelect: (code: string) => void;
  onSelectCity: (id: string) => void;
  onHoverCity: (hovering: boolean) => void;
  onSelectFacility: (id: string) => void;
  onHoverFacility: (hovering: boolean) => void;
}) {
  const fills = useMemo<Fill[]>(() => {
    const built: Fill[] = [];
    for (const feature of world.features) {
      const iso2 = feature.properties.iso2;
      const active = activeCodes.has(iso2);
      polygonsOf(feature.geometry).forEach((polygon, index) => {
        const geometry = buildPolygonGeometry(polygon.outer, polygon.holes);
        if (geometry) built.push({ key: `${iso2}-${index}`, iso2, geometry, active });
      });
    }
    return built;
  }, [world, activeCodes]);

  const borders = useMemo(() => buildBorderGeometry(world.features), [world]);

  const inactiveMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#0e4553",
        roughness: 0.9,
        metalness: 0.05,
      }),
    []
  );

  const borderMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: "#2f8f9e",
        transparent: true,
        opacity: 0.5,
      }),
    []
  );

  const activeMaterials = useMemo(() => {
    const map = new Map<string, THREE.MeshStandardMaterial>();
    for (const code of activeCodes) {
      map.set(
        code,
        new THREE.MeshStandardMaterial({
          color: "#167d8d",
          roughness: 0.5,
          metalness: 0.15,
          emissive: new THREE.Color("#167d8d"),
          emissiveIntensity: 0.25,
        })
      );
    }
    return map;
  }, [activeCodes]);

  // Re-tint the interactive countries whenever hover/selection changes.
  useEffect(() => {
    activeMaterials.forEach((material, code) => {
      const color =
        code === selected ? "#b9e4e8" : code === hovered ? "#57bccb" : "#167d8d";
      material.color.set(color);
      material.emissive.set(color);
      material.emissiveIntensity = code === selected ? 0.7 : code === hovered ? 0.45 : 0.25;
    });
  }, [activeMaterials, hovered, selected]);

  useEffect(
    () => () => {
      fills.forEach((fill) => fill.geometry.dispose());
      borders.dispose();
      inactiveMaterial.dispose();
      borderMaterial.dispose();
      activeMaterials.forEach((material) => material.dispose());
    },
    [fills, borders, inactiveMaterial, borderMaterial, activeMaterials]
  );

  return (
    <group>
      <lineSegments geometry={borders} material={borderMaterial} />

      {fills.map((fill) => (
        <mesh
          key={fill.key}
          geometry={fill.geometry}
          material={
            fill.active
              ? (activeMaterials.get(fill.iso2) ?? inactiveMaterial)
              : inactiveMaterial
          }
          onClick={
            fill.active
              ? (event) => {
                  event.stopPropagation();
                  onSelect(fill.iso2);
                }
              : undefined
          }
          onPointerOver={
            fill.active
              ? (event) => {
                  event.stopPropagation();
                  onHover(fill.iso2);
                }
              : undefined
          }
          onPointerOut={fill.active ? () => onHover(null) : undefined}
        />
      ))}

      {countries.map((country) => (
        <Marker
          key={country.code}
          lat={country.lat}
          lng={country.lng}
          state={
            country.code === selected
              ? "selected"
              : country.code === hovered
                ? "hover"
                : "idle"
          }
          onSelect={() => onSelect(country.code)}
          onHover={(hovering) => onHover(hovering ? country.code : null)}
        />
      ))}

      {cities.map((city) => (
        <CityMarker
          key={city.id}
          lat={city.lat}
          lng={city.lng}
          selected={city.selected}
          onSelect={() => onSelectCity(city.id)}
          onHover={onHoverCity}
        />
      ))}

      {userLocation && <UserMarker lat={userLocation.lat} lng={userLocation.lng} />}

      {distanceArcs.map((arc) => (
        <DistanceArc key={arc.id} from={arc.from} to={arc.to} />
      ))}

      {facilities.map((facility) => (
        <FacilityMarker
          key={facility.id}
          lat={facility.lat}
          lng={facility.lng}
          name={facility.name}
          onSelect={() => onSelectFacility(facility.id)}
          onHover={onHoverFacility}
        />
      ))}
    </group>
  );
}

/* --------------------------------- Globe --------------------------------- */

/** Camera starts over the Middle East / South Asia so the seeded countries show. */
const INITIAL_CAMERA: [number, number, number] = (() => {
  const [x, y, z] = latLngToVector3(24, 66, 1);
  const distance = 3.1;
  return [x * distance, y * distance, z * distance];
})();

export type GlobeProps = {
  countries: MapCountry[];
  /** City pins for the currently selected country (empty when none). */
  cities: CityMarkerData[];
  /** Facility pins for the currently selected city (empty when none). */
  facilities: MapFacilityMarker[];
  /** Patient's location, if geolocation was granted. */
  userLocation: { lat: number; lng: number } | null;
  /** Great-circle arcs from the patient to each visible facility. */
  distanceArcs: Array<{ id: string; from: [number, number]; to: [number, number] }>;
  selectedCode: string | null;
  focus: { lat: number; lng: number } | null;
  /** Camera distance for the current drill-down level (see ZOOM). */
  focusDistance: number;
  onSelectCountry: (code: string) => void;
  onSelectCity: (id: string) => void;
  onSelectFacility: (id: string) => void;
};

export default function Globe({
  countries,
  cities,
  facilities,
  userLocation,
  distanceArcs,
  selectedCode,
  focus,
  focusDistance,
  onSelectCountry,
  onSelectCity,
  onSelectFacility,
}: GlobeProps) {
  const [world, setWorld] = useState<WorldGeo | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  // Country polygons are a static asset — fetch once, render when ready.
  useEffect(() => {
    let alive = true;
    fetch("/worldCountries.json")
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error(String(response.status)))
      )
      .then((data: WorldGeo) => {
        if (alive && data && Array.isArray(data.features)) setWorld(data);
      })
      .catch(() => {
        /* Keep the bare globe rather than breaking the section. */
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (typeof document !== "undefined") document.body.style.cursor = "";
    },
    []
  );

  const activeCodes = useMemo(
    () => new Set(countries.map((country) => country.code)),
    [countries]
  );

  const handleHover = (code: string | null) => {
    setHovered(code);
    if (typeof document !== "undefined") {
      document.body.style.cursor = code ? "pointer" : "";
    }
  };

  return (
    <div className="absolute inset-0">
      {!world && (
        <div className="absolute inset-0 z-10 flex items-center justify-center text-sm text-white/60">
          Loading map…
        </div>
      )}

      <Canvas
        flat
        dpr={[1, 2]}
        camera={{ position: INITIAL_CAMERA, fov: 42, near: 0.1, far: 120 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 3, 5]} intensity={1.15} />
        <directionalLight position={[-5, -2, -4]} intensity={0.5} color="#167d8d" />

        <Stars />

        {/* Ocean sphere */}
        <mesh>
          <sphereGeometry args={[1, 64, 64]} />
          <meshStandardMaterial color="#08253a" roughness={0.95} metalness={0} />
        </mesh>

        {/* Soft aqua atmosphere halo */}
        <mesh scale={1.09}>
          <sphereGeometry args={[1, 48, 48]} />
          <meshBasicMaterial
            color="#b9e4e8"
            transparent
            opacity={0.09}
            side={THREE.BackSide}
            depthWrite={false}
          />
        </mesh>

        {world && (
          <World
            world={world}
            countries={countries}
            cities={cities}
            facilities={facilities}
            userLocation={userLocation}
            distanceArcs={distanceArcs}
            activeCodes={activeCodes}
            hovered={hovered}
            selected={selectedCode}
            onHover={handleHover}
            onSelect={onSelectCountry}
            onSelectCity={onSelectCity}
            onHoverCity={(hovering) => {
              if (typeof document !== "undefined") {
                document.body.style.cursor = hovering ? "pointer" : "";
              }
            }}
            onSelectFacility={onSelectFacility}
            onHoverFacility={(hovering) => {
              if (typeof document !== "undefined") {
                document.body.style.cursor = hovering ? "pointer" : "";
              }
            }}
          />
        )}

        <CameraFocus target={focus} targetDistance={focusDistance} />

        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          enablePan={false}
          autoRotate={!focus}
          autoRotateSpeed={0.35}
          minDistance={1.6}
          maxDistance={6}
        />
      </Canvas>
    </div>
  );
}
