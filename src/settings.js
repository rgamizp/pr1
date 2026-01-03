import { Preferences } from '@capacitor/preferences';

const KEY = 'pr1_settings_v1';

export const settings = {
  nightMode: true,
  duration: 30,
  blinks: 6,
};

export async function loadSettings() {
  const { value } = await Preferences.get({ key: KEY });
  if (!value) return settings;

  try {
    Object.assign(settings, JSON.parse(value));
  } catch {
    // ignorar si hay error
  }
  return settings;
}

export async function saveSettings() {
  await Preferences.set({ key: KEY, value: JSON.stringify(settings) });
}

export function emitSettingsChanged() {
  const ev = new CustomEvent('settings:changed', { detail: { ...settings } });
  document.dispatchEvent(ev);
}

