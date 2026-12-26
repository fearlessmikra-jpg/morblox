#!/usr/bin/env python3
"""Morblox — генератор звуков интерфейса.

Собирает 12 коротких OGG-файлов в src/assets/audio/.
Характер: тёмный, «физический», без писка — низ и середина,
мягкая атака, короткие хвосты, общий тёмный «воздух» на всех файлах.

    python3 tools/gen_audio.py

Нужны numpy, scipy, soundfile (libsndfile с поддержкой OGG/Vorbis).
"""

import os

import numpy as np
import soundfile as sf
from scipy import signal

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets", "audio")
rng = np.random.default_rng(7)


# ------------------------------------------------------------------ утилиты
def n_of(seconds):
    return int(SR * seconds)


def noise(seconds):
    return rng.normal(0, 1, n_of(seconds))


def lp(x, freq, order=2):
    sos = signal.butter(order, freq / (SR / 2), "low", output="sos")
    return signal.sosfilt(sos, x)


def hp(x, freq, order=2):
    sos = signal.butter(order, freq / (SR / 2), "high", output="sos")
    return signal.sosfilt(sos, x)


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo / (SR / 2), hi / (SR / 2)], "band", output="sos")
    return signal.sosfilt(sos, x)


def env(n, attack=0.004, decay=0.12, power=3.0):
    """Мягкая атака + экспоненциальный спад."""
    t = np.arange(n) / SR
    atk = np.clip(t / max(attack, 1e-4), 0, 1) ** 0.6
    d = np.exp(-(t / max(decay, 1e-4)) ** (1.0 / power) * power)
    return atk * d


def tone(freq, n, harm=(1.0, 0.35, 0.12), drift=0.0):
    """Простой тон с двумя обертонами и лёгким сдвигом высоты."""
    t = np.arange(n) / SR
    f = freq * (1 + drift * t)
    phase = 2 * np.pi * np.cumsum(f) / SR
    out = np.zeros(n)
    for i, amp in enumerate(harm, start=1):
        out += amp * np.sin(phase * i + i * 0.7)
    return out / max(sum(harm), 1e-9)


def sweep_noise(seconds, f_start, f_end, q=1.4):
    """Шум с плавающей полосой — «свуш»."""
    x = noise(seconds)
    n = len(x)
    f = np.geomspace(f_start, f_end, n)
    out = np.zeros(n)
    zi = None
    # кусочно: пересчитываем биквад каждые 128 сэмплов
    step = 128
    for i in range(0, n, step):
        seg = x[i : i + step]
        lo = f[i] * 0.62
        hi = f[i] * 1.6
        sos = signal.butter(2, [lo / (SR / 2), min(hi / (SR / 2), 0.98)], "band", output="sos")
        out[i : i + step] = signal.sosfilt(sos, seg if zi is None else np.concatenate([zi, seg]))[-len(seg):] if i else signal.sosfilt(sos, seg)
        zi = x[i : i + step][-3:]
    return out


def air(x, amount=0.14, seconds=0.26):
    """Короткий тёмный «воздух» — склеивает звуки в один характер."""
    n = n_of(seconds)
    ir = noise(seconds) * np.exp(-np.arange(n) / (n * 0.22))
    ir = lp(ir, 2200)
    ir /= np.abs(ir).sum() + 1e-9
    wet = np.convolve(x, ir)[: len(x) + n]
    wet[: len(x)] += x * (1 - amount)
    return wet * (1 / (1 + 0.2))


def finish(x, peak=0.72, lowpass=5200, fade=0.02, tail=0.2, wet=0.13):
    """Общий «клей»: убрать писк сверху, убрать щелчки на краях, выровнять пик."""
    x = hp(x, 45)
    x = lp(x, lowpass)
    n = len(x)
    f = max(1, n_of(fade))
    if n > 2 * f:
        x[:f] *= np.linspace(0, 1, f)
        x[-f:] *= np.linspace(1, 0, f)
    x = air(x, amount=wet, seconds=tail)
    m = np.abs(x).max()
    return x * (peak / m) if m > 0 else x


# ------------------------------------------------------------------ звуки
def s_hover():
    n = n_of(0.045)
    x = bp(noise(0.045), 620, 1500) * env(n, 0.002, 0.016, 2.4)
    return finish(x, peak=0.34, lowpass=4200, fade=0.006, tail=0.07, wet=0.09)


def s_click(soft=False):
    dur = 0.09 if not soft else 0.075
    n = n_of(dur)
    body = tone(180 if not soft else 150, n, harm=(1.0, 0.28, 0.06)) * env(n, 0.003, 0.045 if not soft else 0.036, 2.6)
    tick = lp(noise(dur), 1500) * env(n, 0.001, 0.012, 2.0) * 0.55
    x = body * 0.85 + tick
    return finish(x, peak=0.6 if not soft else 0.42, lowpass=3200, fade=0.008, tail=0.1, wet=0.1)


def s_select():
    n = n_of(0.14)
    x = tone(300, n, harm=(1.0, 0.4, 0.1), drift=-0.12) * env(n, 0.004, 0.07, 2.8)
    x += lp(noise(0.14), 1800) * env(n, 0.001, 0.012, 2.0) * 0.25
    return finish(x, peak=0.62, lowpass=3400, fade=0.012, tail=0.13, wet=0.11)


def s_toggle():
    n = n_of(0.12)
    a = tone(400, n, harm=(1.0, 0.2)) * env(n, 0.003, 0.05, 2.6)
    b = tone(560, n, harm=(1.0, 0.16)) * env(n, 0.006, 0.05, 2.6)
    x = a + np.concatenate([np.zeros(n_of(0.028)), b])[:n] * 0.8
    return finish(x, peak=0.5, lowpass=3600, fade=0.01, tail=0.12, wet=0.11)


def s_swoosh(up=True):
    dur = 0.3
    n = n_of(dur)
    if up:
        x = sweep_noise(dur, 380, 1500)
    else:
        x = sweep_noise(dur, 1500, 380)
    x *= env(n, 0.05, 0.12, 2.2)
    thump = tone(105, n, harm=(1.0, 0.2)) * env(n, 0.006, 0.05, 2.4) * 0.35
    return finish(x * 1.0 + thump, peak=0.5, lowpass=3800, fade=0.03)


def s_equip():
    dur = 0.26
    n = n_of(dur)
    cloth = sweep_noise(dur, 500, 1700) * env(n, 0.03, 0.1, 2.2)
    thump = tone(120, n, harm=(1.0, 0.3, 0.1)) * env(n, 0.004, 0.055, 2.6) * 0.5
    return finish(cloth + thump, peak=0.62, lowpass=4000, fade=0.02)


def s_unequip():
    dur = 0.24
    n = n_of(dur)
    cloth = sweep_noise(dur, 1700, 520) * env(n, 0.025, 0.095, 2.2)
    thump = tone(95, n, harm=(1.0, 0.22)) * env(n, 0.005, 0.05, 2.5) * 0.35
    return finish(cloth + thump, peak=0.5, lowpass=3600, fade=0.02)


def s_success():
    dur = 0.62
    n = n_of(dur)
    x = np.zeros(n)
    notes = [(392, 0.0), (494, 0.085), (587, 0.17)]
    for freq, at in notes:
        seg = tone(freq, n, harm=(1.0, 0.32, 0.1)) * env(n, 0.008, 0.16, 2.4)
        x += np.concatenate([np.zeros(n_of(at)), seg])[:n] * 0.8
    return finish(x, peak=0.62, lowpass=4000, fade=0.02, tail=0.22, wet=0.14)


def s_error():
    dur = 0.34
    n = n_of(dur)
    x = np.zeros(n)
    for freq, at, amp in [(165, 0.0, 1.0), (128, 0.11, 0.8)]:
        seg = tone(freq, n, harm=(1.0, 0.35, 0.1)) * env(n, 0.004, 0.085, 2.8)
        x += np.concatenate([np.zeros(n_of(at)), seg])[:n] * amp
    x += lp(noise(0.34), 900) * env(n, 0.001, 0.03, 2.0) * 0.18
    return finish(x, peak=0.55, lowpass=2600, fade=0.02, tail=0.18, wet=0.12)


def s_coin():
    dur = 0.26
    n = n_of(dur)
    x = (
        tone(880, n, harm=(1.0, 0.5, 0.2)) * env(n, 0.002, 0.075, 2.6)
        + tone(1320, n, harm=(1.0, 0.3)) * env(n, 0.002, 0.055, 2.4) * 0.55
        + tone(1760, n, harm=(1.0,)) * env(n, 0.001, 0.035, 2.2) * 0.22
    )
    return finish(x, peak=0.55, lowpass=3800, fade=0.012, tail=0.16, wet=0.12)


SOUNDS = {
    "hover": s_hover,
    "click": lambda: s_click(False),
    "click_soft": lambda: s_click(True),
    "select": s_select,
    "toggle": s_toggle,
    "open": lambda: s_swoosh(True),
    "close": lambda: s_swoosh(False),
    "equip": s_equip,
    "unequip": s_unequip,
    "success": s_success,
    "error": s_error,
    "coin": s_coin,
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, fn in SOUNDS.items():
        data = fn().astype(np.float32)
        path = os.path.join(OUT, f"{name}.ogg")
        sf.write(path, data, SR, format="OGG", subtype="VORBIS")
        # контроль: длительность, центроид (никакого писка) и размер
        d = data
        spec = np.abs(np.fft.rfft(d * np.hanning(len(d))))
        freqs = np.fft.rfftfreq(len(d), 1 / SR)
        centroid = float((spec * freqs).sum() / max(spec.sum(), 1e-9))
        print(
            f"{name:11s} {len(d) / SR:4.2f}s  centroid {centroid:5.0f} Гц  "
            f"пик {np.abs(d).max():.2f}  {os.path.getsize(path) // 1024} КБ"
        )


if __name__ == "__main__":
    main()
