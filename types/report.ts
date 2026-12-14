export type Service = "luz" | "agua" | "aseo";

export type Report = {
  id: string;
  sector: string;
  municipality: string;
  lat: number;
  lon: number;
  service: Service;
  hour: string;
  closedAt?: string;
  durationMinutes?: number;
  status?: "activo" | "resuelto";
  confirmationCount?: number;
  description?: string;
};