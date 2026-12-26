/* ============================================================
   Morblox — звуки интерфейса на CC0-сэмплах с OpenGameArt.
   Файлы собраны tools/fetch_audio.py (см. src/assets/audio/LICENSE-AUDIO.txt):
   приглушённый верх, тихая нормализация, спокойные «деревянные» клики.
   ============================================================ */

const BASE = new URL("../../assets/audio/", import.meta.url).href;

/** файлы и мягкая громкость по умолчанию */
const SAMPLES = {
  click: { file: "click.ogg", gain: 0.5, rate: [0.98, 1.03] },
  clickSoft: { file: "click_soft.ogg", gain: 0.42, rate: [0.97, 1.02] },
  hover: { file: "hover.ogg", gain: 0.3, rate: [1.0, 1.06] },
  select: { file: "select.ogg", gain: 0.4, rate: [0.99, 1.02] },
  equip: { file: "equip.ogg", gain: 0.46 },
  unequip: { file: "unequip.ogg", gain: 0.38 },
  toggle: { file: "toggle.ogg", gain: 0.4 },
  success: { file: "success.ogg", gain: 0.4 },
  open: { file: "open.ogg", gain: 0.38 },
  close: { file: "close.ogg", gain: 0.34 },
  error: { file: "error.ogg", gain: 0.4 },
  coin: { file: "coin.ogg", gain: 0.36 },
};

let ctx = null;
let master = null;
let enabled = true;
let loading = null;
const buffers = new Map();

/* ---------- фоновая музыка (тихий эмбиент, файл music-loop.ogg) ---------- */
let musicBuffer = null;
let musicSource = null;
let musicGain = null;
let musicEnabled = false;
const MUSIC_VOLUME = 0.12;

function ready() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  // мягкий «воздух»: чуть приглушаем верх
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 8000;
  master.connect(lp).connect(ctx.destination);
  return ctx;
}

async function loadMusic() {
  const ac = ready();
  if (!ac || musicBuffer) return musicBuffer;
  try {
    const res = await fetch(BASE + "music-loop.ogg");
    if (!res.ok) throw new Error(res.status);
    musicBuffer = await ac.decodeAudioData(await res.arrayBuffer());
  } catch (err) {
    console.warn("[Morblox] музыка не загрузилась:", err);
  }
  return musicBuffer;
}

function startMusic() {
  const ac = ready();
  if (!ac) return;
  loadMusic().then((buf) => {
    if (!buf || !musicEnabled || musicSource) return;
    if (ac.state === "suspended") ac.resume().catch(() => {});
    musicGain = ac.createGain();
    musicGain.gain.value = 0;
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 6500;

    musicSource = ac.createBufferSource();
    musicSource.buffer = buf;
    musicSource.loop = true;
    musicSource.connect(musicGain).connect(lp).connect(ac.destination);
    musicSource.start();

    // плавное появление, чтобы не «щёлкало»
    const now = ac.currentTime;
    musicGain.gain.setValueAtTime(0.0001, now);
    musicGain.gain.exponentialRampToValueAtTime(MUSIC_VOLUME, now + 2.4);
  });
}

function stopMusic() {
  if (!ctx || !musicSource) return;
  const src = musicSource;
  const gain = musicGain;
  musicSource = null;
  musicGain = null;
  const now = ctx.currentTime;
  try {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    src.stop(now + 1.0);
  } catch (err) {
    /* уже остановлено */
  }
}

async function loadAll() {
  const ac = ready();
  if (!ac) return;
  if (loading) return loading;

  loading = Promise.all(
    Object.entries(SAMPLES).map(async ([key, cfg]) => {
      try {
        const res = await fetch(BASE + cfg.file);
        if (!res.ok) throw new Error(res.status);
        const arr = await res.arrayBuffer();
        buffers.set(key, await ac.decodeAudioData(arr));
      } catch (err) {
        console.warn("[Morblox] звук не загрузился:", cfg.file, err);
      }
    })
  );
  return loading;
}

function play(key, { volume = 1, rate } = {}) {
  if (!enabled) return;
  const ac = ready();
  if (!ac) return;

  if (ac.state === "suspended") ac.resume().catch(() => {});

  const buf = buffers.get(key);
  if (!buf) {
    loadAll();
    return;
  }

  const cfg = SAMPLES[key] || {};
  const src = ac.createBufferSource();
  src.buffer = buf;

  const baseRate = cfg.rate ? cfg.rate[0] + Math.random() * (cfg.rate[1] - cfg.rate[0]) : 1;
  src.playbackRate.value = rate ?? baseRate;

  const g = ac.createGain();
  g.gain.value = (cfg.gain ?? 0.25) * volume;

  src.connect(g).connect(master);
  src.start();
}

/* ---------- публичное API ---------- */

export function initSfx() {
  ready();
  loadAll();

  // разблокировка контекста первым жестом
  const unlock = () => {
    const ac = ready();
    if (ac && ac.state === "suspended") ac.resume().catch(() => {});
    loadAll();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
}

export function setSfxEnabled(value) {
  enabled = !!value;
  if (enabled) loadAll();
}

export function setSfxVolume(value) {
  if (master) master.gain.value = Math.max(0, Math.min(1.5, value));
}

/** фоновая музыка: включается/выключается настройкой */
export function setMusicEnabled(value) {
  musicEnabled = !!value;
  if (musicEnabled) startMusic();
  else stopMusic();
}

/** расслабляющий клик по кнопкам */
export const sfx = {
  click: () => play("click"),
  softClick: () => play("clickSoft", { volume: 0.9 }),
  hover: () => play("hover"),
  nav: () => play("open", { volume: 0.7 }),
  select: () => play("select"),
  equip: () => play("equip"),
  unequip: () => play("unequip"),
  toggle: () => play("toggle"),
  ok: () => play("success"),
  open: () => play("open"),
  close: () => play("close"),
  error: () => play("error"),
  coin: () => play("coin"),
};

export const sfxApi = { initSfx, setSfxEnabled, setSfxVolume, setMusicEnabled, sfx };
