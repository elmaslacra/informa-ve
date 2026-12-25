export const serviceDetails = {
  luz: { label: "Electricidad", color: "#b36a19" },
  agua: { label: "Agua", color: "#2c75ad" },
  aseo: { label: "Aseo urbano", color: "#368051" },
  gas: { label: "Gas", color: "#ad5067" },
  otra: { label: "Otra incidencia", color: "#7656a0" },
} as const;

export type Service = keyof typeof serviceDetails;
export const services = Object.keys(serviceDetails) as Service[];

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
  status?: "activo" | "resuelto";
  description?: string;
};
