#!/usr/bin/env python3
"""Morblox — спокойный эмбиент для лаунчера.

Генерирует бесшовный цикл src/assets/audio/music-loop.ogg:
мягкая подушка из синусов (аккорды Am–F–C–G), еле слышный воздух,
низкий срез верха, длинные атаки — ничего резкого.

    python3 tools/gen_music.py

Нужны numpy, scipy, soundfile.
"""

import os

import numpy as np
import soundfile as sf
from scipy import signal

SR = 44100
DUR = 40.0                     # длина цикла, с
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "assets", "audio", "music-loop.ogg")

rng = np.random.default_rng(11)

# Am – F – C – G, по 10 секунд
CHORDS = [
    [220.0, 261.63, 329.63],   # A3 C4 E4
    [174.61, 220.0, 261.63],   # F3 A3 C4
    [196.0, 261.63, 329.63],   # C3?? — G3 C4 E4 (мягкий C)
    [196.0, 246.94, 293.66],   # G3 B3 D4
]


def pad(freqs, n, attack=2.2, release=2.4):
    """Мягкая «подушка»: синусы с лёгким расщеплением и обертонами."""
    t = np.arange(n) / SR
    out = np.zeros(n)
    for f in freqs:
        for det, amp in ((1.0, 1.0), (1.0035, 0.55), (0.9965, 0.55)):
            out += amp * np.sin(2 * np.pi * f * det * t + rng.uniform(0, 6.28))
        # тихая октава сверху — «стекло»
        out += 0.10 * np.sin(2 * np.pi * f * 2 * t + rng.uniform(0, 6.28))
    # огибающая: длинная атака и спад
    a = int(SR * attack)
    r = int(SR * release)
    env = np.ones(n)
    env[:a] = np.linspace(0, 1, a) ** 1.5
    env[-r:] = np.linspace(1, 0, r) ** 1.6
    # очень медленное «дыхание»
    env *= 0.85 + 0.15 * np.sin(2 * np.pi * 0.07 * t)
    return out * env


def main():
    n = int(SR * DUR)
    total = np.zeros(n)
    seg = n // len(CHORDS)
    for i, chord in enumerate(CHORDS):
        part = pad(chord, seg + int(SR * 0.6))  # с перехлёстом для склейки
        start = i * seg - int(SR * 0.3) if i else 0
        end = min(n, start + len(part))
        total[start:end] += part[: end - start]

    # воздух: очень тихий отфильтрованный шум
    air = rng.normal(0, 1, n)
    sos = signal.butter(4, 900 / (SR / 2), "low", output="sos")
    air = signal.sosfilt(sos, air) * 0.025
    total += air

    # мягкий верх и лёгкое стерео через задержку (моно-совместимо)
    sos = signal.butter(4, 2400 / (SR / 2), "low", output="sos")
    total = signal.sosfilt(sos, total)

    # бесшовность: перекрёстное затухание начала и конца
    xf = int(SR * 1.5)
    head = total[:xf].copy()
    total[-xf:] = total[-xf:] * np.linspace(1, 0, xf) + head * np.linspace(0, 1, xf)
    total = total[:-xf] if False else total

    # нормализация в тихий фон
    peak = np.max(np.abs(total)) or 1.0
    total = total / peak * 10 ** (-20 / 20)

    stereo = np.stack([total, np.concatenate([np.zeros(int(SR * 0.012)), total])[: len(total)]], axis=1)
    stereo[:, 1] = np.roll(stereo[:, 1], int(SR * 0.011))
    sf.write(OUT, stereo.astype(np.float32), SR, format="OGG", subtype="VORBIS")
    print(f"  music-loop.ogg  {DUR:.0f} c  {os.path.getsize(OUT) / 1024:.0f} КБ")


if __name__ == "__main__":
    main()
