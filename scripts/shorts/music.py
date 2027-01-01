"""쇼츠 배경음악을 합성한다(numpy만 쓴다). 저작권 있는 음원을 쓰지 않는다.

  python music.py <facts.json> <out.wav>

멜로디는 주가다. 8분음표마다 각 종목의 그 시점 가격을 음 높이로 바꿔 왼쪽·오른쪽에서 울린다.
박자는 영상의 구간(달리기·멈춤·추락·결과)에 맞춰 바뀐다. 120bpm이라 구간 길이를 0.5초 단위로 잡으면 박자가 맞는다.
"""
import json
import sys
import wave

import numpy as np

SR = 48000
facts = json.load(open(sys.argv[1], encoding="utf-8"))
total, marks, notes = facts["total"], facts["marks"], facts["notes"]
N = int(total * SR)
rng = np.random.default_rng(7)
dry, wet, drums = np.zeros((N, 2)), np.zeros((N, 2)), np.zeros((N, 2))


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)


def put(bus, t, sig, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i < 0:
        return
    sig = sig[: N - i]
    bus[i : i + len(sig), 0] += sig * gain * np.cos((pan + 1) * np.pi / 4)
    bus[i : i + len(sig), 1] += sig * gain * np.sin((pan + 1) * np.pi / 4)


def band(sig, lo=None, hi=None):
    spec, f = np.fft.rfft(sig), np.fft.rfftfreq(len(sig), 1 / SR)
    if lo:
        spec *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 6)
    if hi:
        spec *= 1 / np.sqrt(1 + (f / hi) ** 6)
    return np.fft.irfft(spec, len(sig))


hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def pluck(m, dur=0.7, bright=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * hz(m) * k * t) * np.exp(-t * (4 + 3.2 * k)) * bright ** (k - 1) / k for k in (1, 2, 3, 4, 6))
    return s * np.minimum(1, t / 0.002)


def saw(f, n, det=0.0):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for d in (-det, 0, det) if det else (0,):
        fr = f * (1 + d)
        for k in range(1, int(min(24, 9000 / fr)) + 1):
            out += np.sin(2 * np.pi * fr * k * t + k * d * 50) / k
    return out / (3 if det else 1)


def kick():
    t = np.arange(int(0.34 * SR)) / SR
    return np.sin(2 * np.pi * (47 * t + 9 * (1 - np.exp(-t * 32)))) * np.exp(-t * 9.5) + 0.25 * np.exp(-t * 400)


def clap():
    s = band(rng.standard_normal(int(0.28 * SR)), 900, 7000)
    t = np.arange(len(s)) / SR
    return s * (np.exp(-t * 22) + 0.7 * (t < 0.03) * (np.sin(t * 620) > 0))


def hat(d):
    s = band(rng.standard_normal(int(0.2 * SR)), 8000)
    return s * np.exp(-np.arange(len(s)) / SR / d)


def impact(deep=1.0):
    t = np.arange(int(2.2 * SR)) / SR
    boom = np.sin(2 * np.pi * (34 * t + 14 * (1 - np.exp(-t * 11)))) * np.exp(-t * 2.4)
    return deep * boom + 0.16 * band(rng.standard_normal(len(t)), 200, 5000) * np.exp(-t * 4)


def riser(d):
    n = int(d * SR)
    t = np.arange(n) / n
    noise = band(rng.standard_normal(n), 1500, 11000)
    tone = np.sin(2 * np.pi * np.cumsum(220 * 2 ** (t * 2)) / SR)
    return (0.5 * noise + 0.35 * tone) * t**2.4


def fall(d):
    n = int(d * SR)
    t = np.arange(n) / n
    f = 880 * 2 ** (-3.2 * t)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)) * (1 - t) ** 0.7 * np.minimum(1, t * 40)


BEAT = 0.5
MINOR = [0, 3, 5, 7, 10]
CHORDS = [(45, [57, 60, 64, 67]), (41, [57, 60, 65, 69]), (48, [55, 60, 64, 67]), (43, [55, 59, 62, 67])]  # Am7 F C G
SAD = [(45, [57, 60, 64]), (41, [56, 60, 65]), (38, [57, 62, 65]), (40, [56, 59, 64])]


def section(t):
    for index, m in enumerate(marks):
        if t < m["t1"] - 1e-6:
            return index, m
    return len(marks) - 1, marks[-1]


runs = [i for i, m in enumerate(marks) if m["kind"] == "run"]
ends = [i for i, m in enumerate(marks) if m["kind"] == "end"]
K, C, H, HO = kick(), clap(), hat(0.022), hat(0.085)
duck = np.ones(N)


def energy(i, m):
    """구간의 세기 0~4."""
    if m["kind"] == "run":
        return 1 + min(2, runs.index(i))
    if m["kind"] == "end":
        return 2 if i == ends[0] else 1
    return 0


steps = int(total / (BEAT / 2))
for s in range(steps):
    t = s * BEAT / 2
    i, m = section(t)
    e, beat, bar = energy(i, m), s // 2, int(t // 2)
    low, chord = (SAD if m["kind"] in ("crash",) or (ends and i == ends[-1]) else CHORDS)[bar % 4]
    if e:
        if s % 2 == 0 and (e >= 2 or beat % 2 == 0):
            put(drums, t, K, 0.95)
            j = int(t * SR)
            L = min(int(0.3 * SR), N - j)
            duck[j : j + L] = np.minimum(duck[j : j + L], 0.35 + 0.65 * np.linspace(0, 1, L) ** 0.7)
        if e >= 2 and s % 4 == 2:
            put(drums, t, C, 0.30)
        if s % 2 == 1:
            put(drums, t, HO if e >= 3 else H, 0.13, 0.25)
        if e >= 2:
            put(drums, t + BEAT / 4, H, 0.06, -0.3)
            put(drums, t, H, 0.05, 0.1)
        # 베이스
        n = int(BEAT / 2 * SR * 0.95)
        put(dry, t, band(saw(hz(low - 12 + (12 if s % 4 == 3 else 0)), n), None, 260 + 160 * e) * env(n, 0.004, 0.16), 0.36)
    # 주가 멜로디: 값이 두 배가 될 때마다 한 옥타브의 절반쯤 올라간다
    if m["kind"] in ("run", "crash"):
        for k, r in enumerate(notes[min(s, len(notes) - 1)]):
            deg = int(round(np.log2(max(r, 0.2)) * 2.6)) + 3 * k
            put(wet, t, pluck(69 + 12 * (deg // 5) + MINOR[deg % 5], 0.7, 0.8), 0.17 if s % 2 == k % 2 else 0.08, -0.55 + 1.1 * k)
    elif m["kind"] == "end":
        put(wet, t, pluck(chord[s % len(chord)] + 12, 0.9, 0.6), 0.14, -0.4 + 0.8 * (s % 2))

# 화음 깔개
for bar in range(int(np.ceil(total / 2))):
    i, m = section(bar * 2 + 0.01)
    _, chord = (SAD if m["kind"] == "crash" or (ends and i == ends[-1]) else CHORDS)[bar % 4]
    n = int(2.15 * SR)
    pad = sum(saw(hz(x), n, 0.004) for x in chord)
    pad = band(pad, 180, 900 + 500 * energy(i, m)) * np.minimum(1, np.arange(n) / SR / 0.12) * np.minimum(1, (n - np.arange(n)) / SR / 0.15)
    put(wet, bar * 2, pad, 0.045, -0.35)
    put(wet, bar * 2 + 0.011, pad, 0.045, 0.35)

for i, m in enumerate(marks):
    if m["stamp"]:
        put(drums, m["t0"], impact(1.0), 0.75)
        put(wet, m["t0"], pluck(81, 1.2), 0.16)
    if m["kind"] == "hold" and i + 1 < len(marks) and marks[i + 1]["kind"] == "run":
        d = m["t1"] - m["t0"]
        put(wet, m["t0"], riser(d), 0.34)
    if m["kind"] == "crash" and not m["stamp"] and m["t1"] - m["t0"] > 2:
        d = m["t1"] - m["t0"]
        put(drums, m["t0"], impact(1.2), 0.9)
        put(wet, m["t0"], fall(d), 0.17)
        for q in range(int(d / BEAT)):
            put(drums, m["t0"] + q * BEAT, K, 0.7)
    if m["kind"] == "end":
        put(drums, m["t0"], impact(0.9), 0.6)

# 잔향: 짧아지는 잡음으로 만든 공간
L = int(1.6 * SR)
for ch in (0, 1):
    ir = band(rng.standard_normal(L), 300, 6500) * np.exp(-np.arange(L) / SR / 0.42)
    ir /= np.sqrt(np.sum(ir**2))
    size = 1 << int(np.ceil(np.log2(N + L)))
    tail = np.fft.irfft(np.fft.rfft(wet[:, ch], size) * np.fft.rfft(ir, size), size)[:N]
    wet[:, ch] += 0.30 * tail
mix = drums + (dry + wet) * duck[:, None]
mix = np.tanh(mix * 1.5) / np.tanh(1.5)
fade = np.minimum(1, (N - np.arange(N)) / SR / 0.5)
mix *= fade[:, None]
mix *= 0.70 / np.abs(mix).max()
with wave.open(sys.argv[2], "wb") as f:
    f.setnchannels(2)
    f.setsampwidth(2)
    f.setframerate(SR)
    f.writeframes((mix * 32767).astype("<i2").tobytes())
print(f"[music] {total}초")
