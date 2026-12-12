
"use client";

import type { Service } from "../types/report";

type Filter = Service | "todos";

type Props = {
  filter: Filter;
  onChange: (filter: Filter) => void;
};

const filters: { value: Filter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "luz", label: "Electricidad" },
  { value: "agua", label: "Agua" },
  { value: "aseo", label: "Aseo" },
];

export default function ServiceFilters({
  filter,
  onChange,
}: Props) {
  return (
    <nav className="filters">
      {filters.map((item) => (
        <button
          key={item.value}
          aria-pressed={filter === item.value}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}
