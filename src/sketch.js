console.log("### SKETCH LOADED ###", Date.now());

import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { CapacitorFlash } from '@capgo/capacitor-flash';
import { Preferences } from '@capacitor/preferences';

export const sketch = new p5((p) => {
  // ====== STORAGE ======
  const KEY = 'pr1_settings_v1';

  // Defaults (si aún no hay nada guardado)
  const defaults = {
    nightMode: true,
    duration: 30,
    blinks: 6,
  };

  // Estado de settings (cargado desde Preferences)
  let nightMode = defaults.nightMode;
  let duration = defaults.duration;
  let blinks = defaults.blinks;

  // Debug visible
  //let settingsSource = "boot";

  async function loadSettingsFromPrefs() {
    try {
      const { value } = await Preferences.get({ key: KEY });
      if (!value) {
        //settingsSource = "prefs:empty(defaults)";
        return;
      }

      const s = JSON.parse(value);
      nightMode = (typeof s.nightMode === 'boolean') ? s.nightMode : defaults.nightMode;
      duration  = Number.isFinite(parseInt(s.duration, 10)) ? parseInt(s.duration, 10) : defaults.duration;
      blinks    = Number.isFinite(parseInt(s.blinks, 10)) ? parseInt(s.blinks, 10) : defaults.blinks;

      // límites razonables (evita valores raros)
      duration = Math.max(5, Math.min(duration, 600)); // 5s..10min
      blinks = Math.max(1, Math.min(blinks, 30));      // 1..30

      //settingsSource = `prefs:dur=${duration}s blinks=${blinks} night=${nightMode ? "ON" : "OFF"}`;
    } catch (e) {
      //settingsSource = "prefs:ERROR";
      console.error("PREF_ERROR", e);
    }
  }

  // ====== TIMER STATE ======
  let running = false;
  let alarming = false;

  let remaining = defaults.duration;
  let lastTick = 0;

  let statusText = "Listo";
  let lastRefreshAt = 0;

  // ====== UI HITBOX ======
  const ui = {
    start: { x: 0, y: 0, w: 240, h: 64 },
    reset: { x: 0, y: 0, w: 240, h: 44 }, // REINICIAR / DETENER ALARMA
  };

  function layout() {
    const cx = p.width / 2;

    ui.start.w = 240; ui.start.h = 64;
    ui.start.x = cx - ui.start.w / 2;
    ui.start.y = 340;

    ui.reset.w = 240; ui.reset.h = 44;
    ui.reset.x = cx - ui.reset.w / 2;
    ui.reset.y = 430;
  }

  function inRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function drawBtn(r, label, active = false) {
    p.stroke(255);
    p.strokeWeight(2);
    p.fill(active ? 255 : 18);
    p.rect(r.x, r.y, r.w, r.h, 14);
    p.noStroke();
    p.fill(active ? 18 : 255);
    p.textSize(18);
    p.text(label, r.x + r.w / 2, r.y + r.h / 2);
  }

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  async function impact(style) {
    try { await Haptics.impact({ style }); } catch {}
  }

  async function flashOn() {
    try { await CapacitorFlash.switchOn(); } catch (e) { throw e; }
  }

  async function flashOff() {
    try { await CapacitorFlash.switchOff(); } catch {}
  }

  // ====== APP ACTIONS ======
  async function startTimer() {
    await loadSettingsFromPrefs(); // asegura settings actualizados
    running = true;
    alarming = false;

    remaining = duration;
    lastTick = p.millis();
    statusText = "Contando…";

    await impact(ImpactStyle.Medium);
  }

  async function stopTimer() {
    running = false;
    statusText = "Parado";
    await impact(ImpactStyle.Light);
  }

  async function resetTimer() {
    running = false;
    alarming = false;

    await loadSettingsFromPrefs();
    remaining = duration;
    statusText = "Reiniciado";
    await impact(ImpactStyle.Light);
    await flashOff();
  }

  async function stopAlarm() {
    alarming = false;
    statusText = "Alarma detenida";
    await flashOff();
    await impact(ImpactStyle.Light);
  }

  async function runAlarm() {
    if (alarming) return;

    alarming = true;
    running = false;

    statusText = "¡Tiempo!";
    await impact(ImpactStyle.Heavy);

    // Modo noche = más discreto
    const onMs  = nightMode ? 120 : 260;
    const offMs = nightMode ? 180 : 260;

    for (let i = 0; i < blinks && alarming; i++) {
      try {
        await flashOn();
        await new Promise((r) => setTimeout(r, onMs));
        await flashOff();
        await new Promise((r) => setTimeout(r, offMs));
      } catch (e) {
        statusText = "Error linterna";
        alarming = false;
        console.error("FLASH_ERROR", e);
        break;
      }
    }

    await flashOff();
    if (!alarming) return;

    statusText = "Finalizado";
    alarming = false;
  }

  // ====== p5 LIFECYCLE ======
  p.setup = async () => {
    const cnv = p.createCanvas(360, 640);
    cnv.parent("p5-container");
    p.textAlign(p.CENTER, p.CENTER);
    layout();

    await loadSettingsFromPrefs();
    remaining = duration; // muestra la duración guardada al abrir
  };

  p.draw = () => {
    p.background(18);

    // Refresca settings cuando está parado (para capturar cambios del panel ⚙️)
    if (!running && !alarming) {
      const now = p.millis();
      if (now - lastRefreshAt > 500) {
        lastRefreshAt = now;
        loadSettingsFromPrefs().then(() => {
          // actualiza el display sólo si no está corriendo
          remaining = duration;
        });
      }
    }

    // Tick del temporizador
    if (running) {
      const now = p.millis();
      if (now - lastTick >= 1000) {
        remaining -= 1;
        lastTick += 1000;

        if (remaining <= 0) {
          remaining = 0;
          runAlarm(); // no await en draw
        }
      }
    }

    // ---- UI ----
    p.fill(255);
    p.textSize(20);
    p.text("Alarma silenciosa", p.width / 2, 60);

    p.textSize(72);
    p.text(formatTime(remaining), p.width / 2, 170);

    p.fill(180);
    p.textSize(14);
    p.text(statusText, p.width / 2, 230);

    p.textSize(12);
    p.text(
      `Duración: ${duration}s  ·  Parpadeos: ${blinks}  ·  Noche: ${nightMode ? 'ON' : 'OFF'}`,
      p.width / 2,
      270
    );

    // debug discreto (puedes quitarlo cuando lo entregues)
    //p.textSize(10);
    //p.fill(110);
    //p.text(settingsSource, p.width / 2, 290);

    drawBtn(ui.start, running ? "STOP" : "START", running);
    drawBtn(ui.reset, alarming ? "DETENER ALARMA" : "REINICIAR", alarming);
  };

  async function handlePress(px, py) {
    if (inRect(px, py, ui.start)) {
      if (running) await stopTimer();
      else await startTimer();
      return;
    }

    if (inRect(px, py, ui.reset)) {
      if (alarming) await stopAlarm();
      else await resetTimer();
      return;
    }
  }

  p.mousePressed = async () => { await handlePress(p.mouseX, p.mouseY); };
  p.touchStarted = async () => { await handlePress(p.mouseX, p.mouseY); return false; };
});

