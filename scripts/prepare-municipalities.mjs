import { readFileSync, writeFileSync } from "node:fs";

const source = process.argv[2];
if (!source) throw new Error("Indica la ruta del GeoJSON municipal simplificado.");
const { features } = JSON.parse(readFileSync(source, "utf8"));
const rows = features.map(({ properties, geometry }) => {
  const { adm1_name: state, adm2_name: area } = properties;
  const municipality = state === "Dependencias Federales" ? "Sin municipio" : area;
  const parts = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;

  return [state, municipality, parts.map((rings) => {
    let west = Infinity;
    let south = Infinity;
    let east = -Infinity;
    let north = -Infinity;
    for (const [lon, lat] of rings[0]) {
      west = Math.min(west, lon);
      south = Math.min(south, lat);
      east = Math.max(east, lon);
      north = Math.max(north, lat);
    }
    return [[west, south, east, north], rings];
  })];
});

writeFileSync(new URL("../lib/venezuelaMunicipalities.json", import.meta.url),
  "[\n" + rows.map((row) => JSON.stringify(row)).join(",\n") + "\n]\n");
