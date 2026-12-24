"use strict";

const snapshotKey = "informa-ve:snapshot:v1";
const draftKey = "informa-ve:draft:v1";
const date = new Intl.DateTimeFormat("es-VE", {
  timeZone: "America/Caracas", dateStyle: "medium", timeStyle: "short", hourCycle: "h23",
});
const snapshotMessage = document.getElementById("snapshot-status");
const list = document.getElementById("snapshot-list");
const clear = document.getElementById("clear-snapshot");

function read(key, timestamp, maxAge) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw.length > 128000) return null;
    const record = JSON.parse(raw);
    const age = Date.now() - Date.parse(record?.[timestamp]);
    if (age >= maxAge) localStorage.removeItem(key);
    return age >= 0 && age < maxAge ? record : null;
  } catch {
    return null;
  }
}

const snapshot = read(snapshotKey, "observedAt", 24 * 60 * 60 * 1000);
if (Array.isArray(snapshot?.rows)) {
  snapshotMessage.textContent = "Última consulta guardada: " + date.format(new Date(snapshot.observedAt)) + " (hora de Venezuela).";
  clear.hidden = false;
  for (const row of snapshot.rows.slice(0, 100)) {
    const values = [row?.service, row?.sector, row?.municipality, row?.state, row?.hour];
    if (!values.every(value => typeof value === "string" && value.length <= 120)) continue;
    const item = document.createElement("li");
    item.textContent = values.join(" · ");
    list.append(item);
  }
  if (!list.childElementCount) snapshotMessage.textContent += " No había incidencias activas en esta consulta.";
} else {
  snapshotMessage.textContent = "No hay una consulta reciente guardada. Puedes guardar una desde Incidencias cuando tengas conexión.";
}

clear.addEventListener("click", () => {
  try {
    localStorage.removeItem(snapshotKey);
    list.replaceChildren();
    snapshotMessage.textContent = "Consulta guardada eliminada.";
    clear.hidden = true;
  } catch {
    snapshotMessage.textContent = "No se pudo borrar la consulta guardada.";
  }
});

if (read(draftKey, "savedAt", 48 * 60 * 60 * 1000)) {
  const message = document.getElementById("draft-status");
  message.textContent = "Hay un borrador en este navegador. Cuando vuelva la conexión, abre Reportar → Continuar borrador para revisarlo y enviarlo.";
}
