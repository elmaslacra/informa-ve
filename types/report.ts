export const serviceDetails = {
  luz: { label: "Electricidad", icon: "⚡", color: "#ae5805" },
  agua: { label: "Agua", icon: "💧", color: "#1266c5" },
  aseo: { label: "Aseo urbano", icon: "🗑️", color: "#19754e" },
  gas: { label: "Gas", icon: "🔥", color: "#b84427" },
  otra: { label: "Otra incidencia", icon: "⚠️", color: "#7054ab" },
} as const;

export type Service = keyof typeof serviceDetails;
export const services = Object.keys(serviceDetails) as Service[];
export const utilityServices = services.filter((service) => service !== "otra");

export type Report = {
  id: string;
  sector: string;
  title?: string;
  pendingReview?: boolean;
  municipality: string;
  state: string;
  lat: number;
  lon: number;
  service: Service;
  hour: string;
  closedAt?: string;
  durationMinutes?: number;
  status?: "activo" | "resuelto";
  description?: string;
};