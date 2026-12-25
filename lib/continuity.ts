const snapshotKey = "informa-ve:snapshot:v1";

export function removeSavedConsultation() {
  try {
    localStorage.removeItem(snapshotKey);
  } catch {
    // Some browser settings deny access to local storage.
  }
}
