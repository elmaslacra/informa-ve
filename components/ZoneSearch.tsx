import { useState } from "react";
import { municipalities, states } from "../lib/venezuelaPlaces";
import type { Report } from "../types/report";

export type Zone = { name: string; municipality: string; state: string; lat: number; lon: number; zoom: number };

// Approximate municipal seats from the IDB Andean road connectivity study.
const seats: Array<[string, string, number, number]> = [
  ["Valencia", "Valencia", 10.158, -67.997],
  ["Naguanagua", "Naguanagua", 10.268, -68.018],
  ["San Diego", "San Diego", 10.259, -67.963],
  ["Puerto Cabello", "Puerto Cabello", 10.470, -68.030],
  ["Bejuma", "Bejuma", 10.177, -68.259],
  ["Güigüe", "Carlos Arvelo", 10.083, -67.781],
  ["Mariara", "Diego Ibarra", 10.289, -67.720],
  ["Guacara", "Guacara", 10.265, -67.893],
  ["Morón", "Juan José Mora", 10.492, -68.197],
  ["Los Guayos", "Los Guayos", 10.182, -67.917],
  ["Miranda", "Miranda", 10.150, -68.402],
  ["Montalbán", "Montalbán", 10.213, -68.325],
  ["San Joaquín", "San Joaquín", 10.260, -67.802],
  ["Tocuyito", "Libertador", 10.107, -68.082],
];

const caraboboSeats = new Map(seats.map(([name, municipality, lat, lon]) =>
  [municipality, { name, lat, lon }] as const
));

const municipalZones: Zone[] = municipalities.map(([municipality, state, lat, lon]) => {
  const seat = state === "Carabobo" ? caraboboSeats.get(municipality) : undefined;
  return { name: municipality, lat, lon, ...seat, municipality, state, zoom: 12 };
});

const country: Zone = {
  name: "Venezuela", municipality: "", state: "", lat: 7.25, lon: -66.3, zoom: 4,
};

const initialZones = [
  country,
  ...states.map(([name, lat, lon]): Zone => ({
    name, municipality: "", state: "Venezuela", lat, lon, zoom: 7,
  })),
  ...municipalZones,
];

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function zoneKey(zone: Zone) {
  return normalize(`${zone.name}|${zone.municipality}|${zone.state}`);
}

export default function ZoneSearch({ reports, center, onSelect }: {
  reports: Report[];
  center: Pick<Zone, "lat" | "lon">;
  onSelect: (zone: Zone) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const term = normalize(query);
  const zones = new Map(initialZones.map((zone) => [zoneKey(zone), zone]));

  for (const report of reports) {
    const zone = {
      name: report.sector, municipality: report.municipality, state: report.state,
      lat: report.lat, lon: report.lon, zoom: 15,
    };
    const key = zoneKey(zone);
    if (!zones.has(key)) zones.set(key, zone);
  }

  const words = term.split(/\s+/);
  const longitudeScale = Math.cos(center.lat * Math.PI / 180);
  function distance(zone: Zone) {
    return (zone.lat - center.lat) ** 2 + ((zone.lon - center.lon) * longitudeScale) ** 2;
  }
  function relevance(zone: Zone) {
    const name = normalize(zone.name);
    const municipality = normalize(zone.municipality);
    if (name === term || municipality === term) return 0;
    return name.startsWith(term) || municipality.startsWith(term) ? 1 : 2;
  }

  const candidates = term ? [...zones.values()] : municipalZones;
  const matches = candidates.filter((zone) => {
    const label = normalize(`${zone.name} ${zone.municipality} ${zone.state}`);
    return words.every((word) => label.includes(word));
  }).sort((a, b) => relevance(a) - relevance(b) || distance(a) - distance(b));

  const suggestions = term ? matches : [...matches.slice(0, 14), country];

  function choose(zone: Zone) {
    setQuery(zone.name);
    setOpen(false);
    onSelect(zone);
  }

  return (
    <form className="zone-search" role="search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (open && suggestions[0]) choose(suggestions[0]);
      }}>
      <input type="search" aria-label="Buscar estado, municipio o sector"
        placeholder="Buscar estado, municipio o sector"
        autoComplete="off" value={query} onFocus={() => setOpen(true)}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }} />
      {open && (
        <ul className="zone-results" aria-label="Zonas cercanas al centro del mapa">
          {matches.length === 0 && <li role="status">No encontramos esa zona. Puedes ubicarla directamente en el mapa.</li>}
          {suggestions.map((zone) => (
            <li key={zoneKey(zone)}>
              <button type="button" onClick={() => choose(zone)}>
                <strong>{zone.name}</strong>
                <span>{zone === country ? "País" : zone.municipality ? [zone.municipality === zone.name ? "Municipio" : zone.municipality, zone.state].join(" · ") : "Estado o distrito · Venezuela"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
