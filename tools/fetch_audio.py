#!/usr/bin/env python3
"""Morblox — сборка звуков интерфейса из CC0-сэмплов.

Источники (все — CC0 / public domain, OpenGameArt.org):

  * qubodup — «Button Click Sound Effect (CC0/Public Domain)»
    https://opengameart.org/content/button-click-sound-effect-cc0public-domain
  * «Click sounds(6)»
    https://opengameart.org/content/click-sounds6
  * «Click»
    https://opengameart.org/content/click-0
  * «Menu Choice»
    https://opengameart.org/content/menu-choice

Скрипт скачивает оригиналы в кэш, приводит их к одному характеру
(мягкий низ, никакого «взрыва»: срез верха, тихая нормализация,
короткие фейды) и складывает 12 OGG в src/assets/audio/.

    python3 tools/fetch_audio.py           # скачать (если нужно) и собрать
    python3 tools/fetch_audio.py --demo    # ещё и sound-demo.ogg

Нужны numpy, scipy, soundfile (libsndfile с OGG/Vorbis).
"""

import argparse
import io
import os
import sys
import urllib.request
import zipfile

import numpy as np
import soundfile as sf
from scipy import signal

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "assets", "audio")
CACHE = os.path.join(ROOT, "tools", ".audio-cache")

UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0 Safari/537.36"
)

SOURCES = {
    "qubodup-click.zip": "https://opengameart.org/sites/default/files/qubodup-click.zip",
    "click_sound.mp3": "https://opengameart.org/sites/default/files/click_sound.mp3",
    "click_sound_1.mp3": "https://opengameart.org/sites/default/files/click_sound_1.mp3",
    "click_sound_2.mp3": "https://opengameart.org/sites/default/files/click_sound_2.mp3",
    "click_sound_4.mp3": "https://opengameart.org/sites/default/files/click_sound_4.mp3",
    "click_sound_5.mp3": "https://opengameart.org/sites/default/files/click_sound_5.mp3",
    "click_sound_6.mp3": "https://opengameart.org/sites/default/files/click_sound_6.mp3",
    "menu_choice.mp3": "https://opengameart.org/sites/default/files/Menu%20Choice.mp3",
    "click_0.wav": "https://opengameart.org/sites/default/files/click_0.wav",
}


# ------------------------------------------------------------------ загрузка
def fetch(name, url):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
    with open(path, "wb") as f:
        f.write(data)

    if name.endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            z.extractall(os.path.join(CACHE, name[:-4]))

    print("  скачано:", name, f"{len(data) / 1024:.0f} КБ")
    return path


def ensure_unpacked(name):
    """Распаковывает zip-архив, если он уже лежал в кэше."""
    if not name.endswith(".zip"):
        return
    target = os.path.join(CACHE, name[:-4])
    if os.path.isdir(target):
        return
    with zipfile.ZipFile(os.path.join(CACHE, name)) as z:
        z.extractall(target)


def load(name):
    """name = "file.mp3" или "pack.zip:member.wav"."""
    if ":" in name:
        zipname, member = name.split(":", 1)
        ensure_unpacked(zipname)
        base = os.path.join(CACHE, zipname[:-4])
        for dirpath, _, files in os.walk(base):
            if member in files:
                return read(os.path.join(dirpath, member))
        raise FileNotFoundError(name)
    return read(os.path.join(CACHE, name))


def read(path):
    x, sr = sf.read(path, always_2d=False, dtype="float64")
    if x.ndim > 1:
        x = x.mean(axis=1)
    if sr != SR:
        x = signal.resample_poly(x, SR, sr)
    return x


# ------------------------------------------------------------------ обработка
def trim(x, floor_db=-46.0, pad=0.008):
    """Обрезает тишину по краям."""
    env = np.abs(x)
    win = max(1, int(SR * 0.002))
    env = np.convolve(env, np.ones(win) / win, mode="same")
    thr = np.max(env) * 10 ** (floor_db / 20)
    idx = np.flatnonzero(env > thr)
    if not len(idx):
        return x
    a = max(0, idx[0] - int(SR * pad))
    b = min(len(x), idx[-1] + int(SR * pad))
    return x[a:b]


def pitch(x, factor):
    """Простой питч через ресемплинг (для коротких кликов — незаметно)."""
    if abs(factor - 1.0) < 1e-3:
        return x
    n = max(8, int(len(x) / factor))
    return signal.resample(x, n)


def soften(x, cutoff=None, order=4, tilt=0.0):
    """Убирает верх и «жёсткость»: мягкий lowpass + лёгкий наклон."""
    if cutoff:
        sos = signal.butter(order, cutoff / (SR / 2), "low", output="sos")
        x = signal.sosfilt(sos, x)
    if tilt:
        sos = signal.butter(2, 180 / (SR / 2), "high", output="sos")
        x = x + tilt * signal.sosfilt(sos, x)
    return x


def fades(x, attack=0.0025, release=0.03):
    n = len(x)
    a = min(int(SR * attack), n // 3)
    r = min(int(SR * release), n // 2)
    if a:
        x[:a] *= np.linspace(0, 1, a) ** 0.6
    if r:
        x[-r:] *= np.linspace(1, 0, r) ** 1.4
    return x


def normalise(x, peak_db):
    x = x - np.mean(x)
    peak = float(np.max(np.abs(x))) or 1.0
    return x * (10 ** (peak_db / 20) / peak)


def build(src, peak_db=-15.0, cutoff=5200, factor=1.0, release=0.03, tilt=0.0, length=None):
    x = load(src)
    x = trim(x)
    x = pitch(x, factor)
    if length:
        n = int(SR * length)
        x = x[:n] if len(x) > n else np.pad(x, (0, n - len(x)))
    x = soften(x, cutoff=cutoff, tilt=tilt)
    x = fades(x, release=release)
    return normalise(x, peak_db)


# ------------------------------------------------------------------ набор
# key: (источник, пик dBFS, срез верха, питч, длина, хвост)
SET = {
    # основной клик — мягкий «деревянный», без щелчка по ушам
    "click": dict(src="click_sound_5.mp3", peak_db=-13.0, cutoff=4800, release=0.05),
    # вторичный, ещё тише — для мелочей и повторных кликов
    "click_soft": dict(src="click_sound_4.mp3", peak_db=-17.0, cutoff=4200, release=0.03),
    # наведение — почти шёпот
    "hover": dict(src="qubodup-click.zip:qubodup-hover1.wav", peak_db=-24.0, cutoff=3600, release=0.02),
    # выбор варианта — мягкий «блип» из двух нот
    "select": dict(src="menu_choice.mp3", peak_db=-14.0, cutoff=5000, release=0.10, length=0.36),
    # переключатель
    "toggle": dict(src="click_sound_1.mp3", peak_db=-15.0, cutoff=4000, factor=1.08, release=0.05),
    # открыть панель — тот же блип, но ниже и длиннее
    "open": dict(src="menu_choice.mp3", peak_db=-16.0, cutoff=4200, factor=0.82, release=0.12, length=0.34),
    # закрыть — короткий спуск
    "close": dict(src="menu_choice.mp3", peak_db=-19.0, cutoff=3600, factor=0.72, release=0.08, length=0.22),
    # успех — «блип» + мягкий низ
    "success": dict(src="menu_choice.mp3", peak_db=-13.0, cutoff=5400, factor=1.12, release=0.16, length=0.40),
    # ошибка — низкий глухой двойной удар, без резкости
    "error": dict(src="click_0.wav", peak_db=-15.0, cutoff=2200, factor=0.75, release=0.10, length=0.26),
    # монета — короткий светлый «пинг», но приглушённый
    "coin": dict(src="click_sound_2.mp3", peak_db=-16.0, cutoff=6000, factor=1.22, release=0.08),
    # надеть вещь
    "equip": dict(src="click_sound_6.mp3", peak_db=-14.0, cutoff=4600, factor=1.05, release=0.08),
    # снять вещь
    "unequip": dict(src="click_sound_6.mp3", peak_db=-17.0, cutoff=3800, factor=0.90, release=0.06),
}


def encode(x, path):
    sf.write(path, x.astype(np.float32), SR, format="OGG", subtype="VORBIS")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--demo", action="store_true", help="собрать sound-demo.ogg")
    args = ap.parse_args()

    os.makedirs(OUT, exist_ok=True)
    os.makedirs(CACHE, exist_ok=True)

    missing = []
    for c in SET.values():
        base = c["src"].split(":")[0]
        if not os.path.exists(os.path.join(CACHE, base)):
            missing.append(base)
    missing = sorted(set(missing))
    if missing:
        print("Загрузка CC0-сэмплов с OpenGameArt:")
        for name in missing:
            fetch(name, SOURCES[name])

    print("Сборка звуков:")
    made = []
    for key, cfg in SET.items():
        x = build(**cfg)
        path = os.path.join(OUT, f"{key}.ogg")
        encode(x, path)
        ms = len(x) / SR * 1000
        print(f"  {key:11s} {ms:5.0f} мс  {os.path.getsize(path) / 1024:5.1f} КБ")
        made.append((key, x))

    if args.demo:
        gap = np.zeros(int(SR * 0.55))
        parts = []
        for key, x in made:
            parts.append(x / max(1e-9, np.max(np.abs(x))) * 0.5)
            parts.append(gap)
        demo = np.concatenate(parts)
        demo_path = os.path.join(ROOT, "sound-demo.ogg")
        encode(demo, demo_path)
        print("  демо:", demo_path, f"{len(demo) / SR:.1f} c")
    print("Готово. Файлы в src/assets/audio/")


if __name__ == "__main__":
    sys.exit(main())
