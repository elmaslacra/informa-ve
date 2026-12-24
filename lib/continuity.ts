import { serviceDetails, services, type Report, type Service } from "../types/report";

const draftKey = "informa-ve:draft:v1";
const snapshotKey = "informa-ve:snapshot:v1";
const draftMaxAge = 48 * 60 * 60 * 1000;

export type Draft = {
  id: string;
  savedAt: string;
  service: Service;
  location: { lat: number; lon: number };
  title: string;
  sector: string;
  description: string;
  outageTime: string;
};

function isText(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length <= limit;
}

export function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey);
    if (!raw || raw.length > 8192) return null;
    const value = JSON.parse(raw);
    if (typeof value?.savedAt !== "string") return null;
    const age = Date.now() - Date.parse(value.savedAt);
    if (age >= draftMaxAge) {
      localStorage.removeItem(draftKey);
      return null;
    }
    if (!(age >= 0) || !isText(value.id, 36) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.id) ||
      !services.includes(value.service) ||
      !Number.isFinite(value.location?.lat) || value.location.lat < -90 || value.location.lat > 90 ||
      !Number.isFinite(value.location?.lon) || value.location.lon < -180 || value.location.lon > 180 ||
      !isText(value.title, 100) || !isText(value.sector, 100) || !isText(value.description, 500) ||
      !isText(value.outageTime, 16) || (value.outageTime && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value.outageTime))) return null;
    return value;
  } catch {
    return null;
  }
}

export function saveDraft(draft: Draft): boolean {
  try {
    localStorage.setItem(draftKey, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function discardDraft(draft: Draft): boolean {
  try {
    const stored = readDraft();
    if (stored?.id !== draft.id || stored.savedAt !== draft.savedAt) return false;
    localStorage.removeItem(draftKey);
    return true;
  } catch {
    return false;
  }
}

export function saveSnapshot(reports: Report[], observedAt: string): boolean {
  const age = Date.now() - Date.parse(observedAt);
  if (!(age >= 0 && age < 24 * 60 * 60 * 1000)) return false;
  try {
    const rows = reports.filter(report => report.status === "activo").slice(0, 100).map(report => ({
      service: serviceDetails[report.service].label,
      sector: report.sector,
      municipality: report.municipality,
      state: report.state,
      hour: report.hour,
    }));
    localStorage.setItem(snapshotKey, JSON.stringify({ observedAt, rows }));
    return true;
  } catch {
    return false;
  }
}
