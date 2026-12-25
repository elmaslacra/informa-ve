export const serviceDetails = {
  luz: { label: "Electricidad", color: "#a05b17" },
  agua: { label: "Agua", color: "#276b8b" },
  aseo: { label: "Aseo urbano", color: "#357052" },
  gas: { label: "Gas", color: "#874e66" },
  otra: { label: "Otra incidencia", color: "#5c5780" },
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
