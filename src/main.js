import './style.css';
import './sketch.js';

import { Preferences } from '@capacitor/preferences';
import { settings, loadSettings, saveSettings, emitSettingsChanged } from './settings.js';

const $ = (id) => document.getElementById(id);

function toggle(el) { el.classList.toggle('hidden'); }
function hide(el) { el.classList.add('hidden'); }

function syncUI() {
  $('nightToggle').checked = settings.nightMode;
  $('durationSelect').value = String(settings.duration);
  $('blinksRange').value = String(settings.blinks);
  $('blinksValue').innerText = String(settings.blinks);
}

function wireUI() {
  const panel = $('settingsPanel');

  $('settingsBtn').addEventListener('click', () => toggle(panel));
  $('closeSettings').addEventListener('click', () => hide(panel));

  $('nightToggle').addEventListener('change', async (e) => {
    settings.nightMode = e.target.checked;
    await saveSettings();
    emitSettingsChanged();
  });

  $('durationSelect').addEventListener('change', async (e) => {
    settings.duration = parseInt(e.target.value, 10);
    await saveSettings();
    emitSettingsChanged();
    console.log("duration ->", settings.duration);
  });

  $('blinksRange').addEventListener('input', (e) => {
    $('blinksValue').innerText = e.target.value;
  });

  $('blinksRange').addEventListener('change', async (e) => {
    settings.blinks = parseInt(e.target.value, 10);
    await saveSettings();
    emitSettingsChanged();
  });
}

(async function init() {
  // 1) comprueba Preferences (test)
  await Preferences.set({ key: 'test_key', value: 'hola' });
  const { value } = await Preferences.get({ key: 'test_key' });
  console.log("TEST PREFS =>", value); // debe ser "hola"

  // 2) carga settings guardados (si existen)
  await loadSettings();

  // 3) GUARDA SIEMPRE una primera vez (crea pr1_settings_v1 si estaba vacío)
  await saveSettings();
  console.log("✅ Guardado inicial en Preferences", settings);

  // 4) monta UI + sincroniza UI con settings cargados
  wireUI();
  syncUI();

  // 5) notifica al sketch
  emitSettingsChanged();

  console.log('App iniciada con settings', settings);
})();

