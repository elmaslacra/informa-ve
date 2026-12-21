export type Service = "luz" | "agua" | "aseo";

export type Report = {
  id: string;
  sector: string;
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