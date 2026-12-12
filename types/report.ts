export type Service = "luz" | "agua" | "aseo";

export type Report = {
  id: string;
  sector: string;
  municipality: string;
  lat: number;
  lon: number;
  service: Service;
  hour: string;
  description?: string;
};