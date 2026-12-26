const prefix = "goldfren.view.";

export function readViewState(key, fallback) {
  try {
    const value = sessionStorage.getItem(prefix + key);
    return value == null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function writeViewState(key, value) {
  try {
    if (key.startsWith("private.") && sessionStorage.getItem("user_logged_in") !== "true") return;
    sessionStorage.setItem(prefix + key, JSON.stringify(value));
  } catch {
    // The view still works when storage is unavailable.
  }
}

export function clearPrivateViewState() {
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(prefix + "private.")) sessionStorage.removeItem(key);
    }
  } catch {
    // The session may not have writable storage.
  }
}
