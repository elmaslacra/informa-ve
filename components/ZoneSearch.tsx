import { useState } from "react";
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
  ["Tocuyito", "Libertador", 10.107, -68.082],
];

const initialZones: Zone[] = seats.map(([name, municipality, lat, lon]) => ({
  name, municipality, lat, lon, state: "Carabobo", zoom: 13,
}));

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

function zoneKey(zone: Zone) {
  return normalize(`${zone.name}|${zone.municipality}|${zone.state}`);
}

export default function ZoneSearch({ reports, onSelect }: {
  reports: Report[];
  onSelect: (zone: Zone) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const term = normalize(query);
  const zones = new Map(initialZones.map((zone) => [zoneKey(zone), zone]));

  for (const report of reports) {
    const zone = {
      name: report.sector, municipality: report.municipality, state: "Carabobo",
      lat: report.lat, lon: report.lon, zoom: 15,
    };
    const key = zoneKey(zone);
    if (!zones.has(key)) zones.set(key, zone);
  }

  const matches = term.length >= 2 ? [...zones.values()].filter((zone) => {
    const label = normalize(`${zone.name} ${zone.municipality} ${zone.state}`);
    return term.split(/\s+/).every((word) => label.includes(word));
  }).slice(0, 7) : [];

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
        if (open && matches[0]) choose(matches[0]);
      }}>
      <input type="search" aria-label="Buscar municipio o sector"
        placeholder="Buscar municipio o sector"
        autoComplete="off" value={query} onFocus={() => setOpen(true)}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }} />
      {open && term.length >= 2 && (
        <ul className="zone-results">
          {matches.length === 0 && <li role="status">No encontramos esa zona. Puedes ubicarla directamente en el mapa.</li>}
          {matches.map((zone) => (
            <li key={zoneKey(zone)}>
              <button type="button" onClick={() => choose(zone)}>
                <strong>{zone.name}</strong>
                <span>{zone.municipality} · {zone.state}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
