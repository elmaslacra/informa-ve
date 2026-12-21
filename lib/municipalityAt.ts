import polygons from "./venezuelaMunicipalities.json";

export type AdministrativeArea = { state: string; municipality: string };
type Ring = number[][];
type Bounds = number[];
type MunicipalPolygon = [bounds: Bounds, rings: Ring[]];
type Municipality = [state: string, municipality: string, polygons: MunicipalPolygon[]];

function contains(ring: Ring, lat: number, lon: number) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [x1, y1] = ring[i - 1];
    const [x2, y2] = ring[i];
    if ((y1 > lat) !== (y2 > lat) && lon < x1 + (x2 - x1) * (lat - y1) / (y2 - y1)) {
      inside = !inside;
    }
  }
  return inside;
}

export function municipalityAt(lat: unknown, lon: unknown): AdministrativeArea | null {
  if (typeof lat !== "number" || typeof lon !== "number" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  // Classify the same coordinates that the database stores.
  const latitude = Number(lat.toFixed(3));
  const longitude = Number(lon.toFixed(3));
  for (const [state, municipality, parts] of polygons as Municipality[]) {
    for (const [[west, south, east, north], [outer, ...holes]] of parts) {
      if (longitude < west || longitude > east || latitude < south || latitude > north) continue;
      if (contains(outer, latitude, longitude) && !holes.some((hole) => contains(hole, latitude, longitude))) {
        return { state, municipality };
      }
    }
  }

  return null;
}
