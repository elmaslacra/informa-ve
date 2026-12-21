const STORAGE_KEY = "informa-ve.browser-id.v1";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Call only when the visitor intentionally submits a report.
// No IP, device attributes, cookies, or automatic location are used.
export function getBrowserId(): string {
  if (typeof window === "undefined") {
    throw new Error("El identificador solo se genera en el navegador.");
  }
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && UUID_V4.test(existing)) return existing;
    const id = window.crypto.randomUUID();
    window.localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    throw new Error("No se pudo guardar el identificador local del navegador.");
  }
}

export function forgetBrowserId(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}
