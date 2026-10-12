// Preferenze locali: Capacitor Preferences nell'app nativa, localStorage nel browser.
import { Preferences } from '@capacitor/preferences';

const PREFS_KEY = 'sc-prefs';
const isCapacitor = typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.();

export async function loadPrefs(defaults) {
  if (isCapacitor) {
    try {
      const { value } = await Preferences.get({ key: PREFS_KEY });
      return Object.assign({}, defaults, value ? JSON.parse(value) : {});
    } catch {
      return { ...defaults };
    }
  }
  try {
    const val = localStorage.getItem(PREFS_KEY);
    return Object.assign({}, defaults, val ? JSON.parse(val) : {});
  } catch {
    return { ...defaults };
  }
}

export function savePrefs(prefs) {
  const json = JSON.stringify(prefs);
  if (isCapacitor) {
    Preferences.set({ key: PREFS_KEY, value: json }).catch(() => {});
  }
  try { localStorage.setItem(PREFS_KEY, json); } catch {}
}
