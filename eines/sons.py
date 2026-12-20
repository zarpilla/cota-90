#!/usr/bin/env python3
"""
Els sons de Cota 90, a public/so/ (.ogg, mono). Tot sintetitzat (ones i soroll), sense mostres de fora, i sempre igual.
Els que acaben en `_bucle` no s'acaben mai: sonen mentre dura el que fan (arrossegar, l'aigua que puja, anar enrere...).

    python3 eines/sons.py [roda salt ...]        (cal numpy i ffmpeg)
"""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

import instruments as ins
from instruments import CORXERA, MELODIA, SR, band, midi, osc, t

OUT = Path(__file__).resolve().parent.parent / 'public' / 'so'
rng = np.random.default_rng(4)


def env(d, atac=0.003, cau=None, surt=0.02):
    return ins.env(d, atac, surt, cau)

def soroll(d): return rng.uniform(-1, 1, int(SR * d))
def rampa(a, b, d, corba=1.0): return a + (b - a) * np.linspace(0, 1, int(SR * d)) ** corba

def suma(*parts):
    parts = [p if isinstance(p, tuple) else (p, 0.0) for p in parts]
    out = np.zeros(max(int(SR * s) + len(x) for x, s in parts))
    for x, s in parts: out[int(SR * s):int(SR * s) + len(x)] += x
    return out

def sala(x, cua=0.7, humit=0.35, fosc=3000):
    """La sala, de formigó: una cua fosca."""
    m = int(SR * cua); ir = band(rng.uniform(-1, 1, m) * np.exp(-np.arange(m) / (SR * cua / 5)), 120, fosc); ir /= np.sqrt(np.sum(ir ** 2))
    y = np.concatenate([x, np.zeros(m)]); n = len(y)
    return y + humit * np.fft.irfft(np.fft.rfft(y, 2 * n) * np.fft.rfft(ir, 2 * n), 2 * n)[:n]

def sord(d=0.25, lo=45, hi=350, cau=0.06): return band(soroll(d), lo, hi) * env(d, 0.002, cau)
def ferro(f, d, cau=0.2, parcials=((1, 1), (2.76, .5), (5.4, .25), (8.9, .12))): return sum(a * osc(f * r, d) * env(d, 0.001, cau / r ** 0.4) for r, a in parcials)
def cruix(d, n, lo, hi):
    """Grans solts: grava, fusta que es queixa."""
    x = np.zeros(int(SR * d))
    for _ in range(n):
        k = int(rng.uniform(0, len(x) - 400)); m = int(rng.uniform(60, 380)); x[k:k + m] += rng.uniform(-1, 1, m) * np.exp(-np.arange(m) / (m / 4)) * rng.uniform(0.2, 1)
    return band(x, lo, hi)
def bucle(x, creua=0.3):
    """Que el final lligui amb el principi."""
    k = int(SR * creua); y = x[:-k].copy(); r = np.linspace(0, 1, k); y[:k] = y[:k] * np.sqrt(r) + x[-k:] * np.sqrt(1 - r); return y

# --- El cos ---
def pas(terra, i):
    d = 0.2; f = rng.uniform(0.88, 1.12)
    taló = sord(d, 60 * f, 300 * f, 0.03); punta = band(soroll(0.08), 900 * f, 4200 * f) * env(0.08, 0.004, 0.018)
    if terra == 'pedra': x = suma(taló, (punta * 0.35, 0.025), (cruix(0.09, 5, 1500, 6000) * 0.25, 0.02))
    elif terra == 'fusta': x = suma(taló * 1.1, osc(150 * f, 0.14) * env(0.14, 0.002, 0.03) * 0.6, (punta * 0.18, 0.03))
    else: x = suma(taló * 0.6, ferro(330 * f, 0.3, 0.06) * 0.22, (punta * 0.2, 0.03))
    return sala(x, 0.5, 0.22)
def roba(d=0.22, f=1.0): return band(soroll(d), 700 * f, 4500 * f) * env(d, d * 0.35, None, d * 0.5)
def salt(): return sala(suma(roba(0.2) * 0.5, (sord(0.16, 80, 500, 0.03) * 0.8, 0.02), (band(soroll(0.16), 500, 1800) * env(0.16, 0.05, None, 0.09) * 0.25, 0.05)), 0.4, 0.2)
def enfila(): return sala(suma(sord(0.14, 120, 900, 0.025), (roba(0.3) * 0.45, 0.06), (band(soroll(0.22), 400, 1500) * env(0.22, 0.08, None, 0.12) * 0.35, 0.16), (sord(0.14, 80, 500, 0.03) * 0.7, 0.42)), 0.4, 0.2)
def terra(): return sala(suma(sord(0.22, 45, 320, 0.05), (sord(0.18, 60, 420, 0.04) * 0.7, 0.045), (roba(0.12) * 0.25, 0.02)), 0.5, 0.25)
def terra_altre(): f = rng.uniform(0.85, 1.18); return sala(suma(sord(0.22, 45 * f, 320 * f, 0.05), (sord(0.18, 60 * f, 420 * f, 0.04) * rng.uniform(0.5, 0.9), rng.uniform(0.03, 0.075)), (roba(0.12) * 0.25, 0.02)), 0.5, 0.25)
def terra_fort(): return sala(suma(sord(0.4, 35, 260, 0.09) * 1.3, (sord(0.25, 60, 500, 0.05) * 0.8, 0.05), (roba(0.22) * 0.4, 0.04), (cruix(0.4, 22, 1200, 6000) * 0.3, 0.05), (band(soroll(0.2), 300, 1100) * env(0.2, 0.03, None, 0.12) * 0.4, 0.07)), 0.8, 0.35)
# --- Les caixes ---
def arrossega(m):
    d = 2.3; lent = band(soroll(d), None, 9); lent = 0.6 + 0.4 * lent / np.std(lent)
    if m == 'fusta': x = band(soroll(d), 150, 1100) * lent + cruix(d, 90, 250, 1400) * 0.9 + band(osc(168 + 14 * lent, d, 'saw'), 200, 900) * np.clip(lent - 0.9, 0, 1) * 0.35
    elif m == 'pedra': x = band(soroll(d), 45, 480) * lent * 1.4 + cruix(d, 260, 500, 3800) * 0.6
    else: x = band(soroll(d), 300, 2600) * lent * 0.7 + band(osc(412 + 9 * lent, d, 'saw'), 700, 3200) * np.clip(lent - 0.7, 0, 1) * 0.14 + band(soroll(d), 60, 300) * 0.7
    return bucle(x)
def cop(m, i=0):
    """`i`: quina versió. La 0 és la de sempre; les altres cauen d'un altre costat: un altre to i una altra mena de rebot."""
    if i: return cop_altre(m)
    if m == 'fusta': x = suma(sord(0.4, 60, 500, 0.07), osc(118, 0.3) * env(0.3, 0.001, 0.06) * 0.9, (cruix(0.3, 16, 400, 2500) * 0.5, 0.02))
    elif m == 'pedra': x = suma(sord(0.7, 28, 220, 0.14) * 1.5, (cruix(0.7, 60, 700, 5000) * 0.55, 0.02), osc(rampa(70, 42, 0.5), 0.5) * env(0.5, 0.002, 0.12))
    else: x = suma(sord(0.4, 50, 350, 0.08), ferro(196, 1.2, 0.3) * 0.6, ferro(287, 1.0, 0.2) * 0.3)
    return sala(x, 1.1, 0.45)
def cop_altre(m):
    f = rng.uniform(0.82, 1.2); s = rng.uniform(0.05, 0.13); k = rng.uniform(0.25, 0.55)      # (s, k: quan i com de fort hi torna a tocar, l'altra vora)
    if m == 'fusta': x = suma(sord(0.4, 60 * f, 500 * f, 0.07), osc(118 * f, 0.3) * env(0.3, 0.001, 0.06) * 0.9, (cruix(0.3, 16, 400, 2500) * 0.5, 0.02), (sord(0.25, 90 * f, 700, 0.04) * k, s), (osc(171 * f, 0.2) * env(0.2, 0.001, 0.04) * k * 0.7, s))
    elif m == 'pedra': x = suma(sord(0.7, 28, 220 * f, 0.14) * 1.5, (cruix(0.7, 60, 700, 5000) * 0.55, 0.02), osc(rampa(70 * f, 42 * f, 0.5), 0.5) * env(0.5, 0.002, 0.12), (sord(0.4, 50, 400, 0.07) * k * 1.2, s * 1.4), (cruix(0.4, 20, 900, 6000) * k * 0.5, s * 1.4))
    else: x = suma(sord(0.4, 50, 350 * f, 0.08), ferro(196 * f, 1.2, 0.3) * 0.6, ferro(287 * f * rng.uniform(0.94, 1.06), 1.0, 0.2) * 0.3, (ferro(236 * f, 0.7, 0.12) * k * 0.5, s), (sord(0.2, 80, 500, 0.04) * k, s))
    return sala(x, 1.1, 0.45)
def xap(): return sala(suma(sord(0.3, 60, 500, 0.07), band(soroll(0.9), 500, 5500) * env(0.9, 0.012, 0.2) * 0.9, *[(osc(np.linspace(f, f * 1.7, int(SR * 0.05)), 0.05) * env(0.05, 0.002, 0.015) * 0.4, s) for f, s in zip(rng.uniform(400, 1300, 14), rng.uniform(0.08, 0.7, 14))]), 0.9, 0.4)
# --- La maquinària ---
def roda(): return sala(suma(*[(band(osc(rampa(300 + 25 * i, 380 + 25 * i, 0.26), 0.26, 'saw'), 350, 2400) * env(0.26, 0.08, None, 0.1) * 0.3, 0.3 * i) for i in range(3)], (ferro(240, 0.5, 0.1) * 0.5, 0), (sord(0.4, 50, 300, 0.1) * 1.1, 0.95), (ferro(140, 0.7, 0.16) * 0.5, 0.95)), 0.9, 0.4)
def palanca(): return sala(suma(ferro(520, 0.3, 0.04) * 0.4, (band(soroll(0.12), 600, 3000) * env(0.12, 0.05, None, 0.05) * 0.3, 0.03), (sord(0.3, 60, 420, 0.05) * 1.2, 0.15), (ferro(260, 0.6, 0.11) * 0.6, 0.15)), 0.8, 0.4)
def reixa(): return sala(suma(*[(ferro(380 + rng.uniform(-30, 30), 0.12, 0.025) * 0.35, 0.055 * i) for i in range(12)], (band(soroll(0.7), 200, 1500) * env(0.7, 0.1, None, 0.2) * 0.35, 0), (sord(0.5, 40, 260, 0.1) * 1.3, 0.68), (ferro(120, 1, 0.22) * 0.6, 0.68)), 1.2, 0.45)
def motor_bucle(): d = 2.5; return bucle(band(osc(62, d, 'saw'), 50, 420) * (0.8 + 0.2 * np.sin(2 * np.pi * 8 * t(d))) + band(soroll(d), 300, 1800) * 0.12 + band(osc(311, d, 'saw'), 400, 1500) * 0.07)
def aigua_bucle(): d = 3.3; l = band(soroll(d), None, 7); l = 0.8 + 0.2 * l / np.std(l); return bucle(band(soroll(d), 120, 1400) * l + band(soroll(d), 1200, 5200) * 0.35 * l)
def gravetat(): d = 1.1; return sala(osc(rampa(58, 210, d, 2), d) * env(d, 0.3, None, 0.25) * 0.8 + band(soroll(d), 250, 1800) * env(d, 0.6, None, 0.3) * 0.35 + osc(rampa(440, 220, d), d) * env(d, 0.2, None, 0.4) * 0.12, 1.2, 0.5)
def gir():
    """L'estrebada de la gravetat: un cop molt greu que s'enfonsa, l'aire que ho segueix i el ferro de l'estació que es queixa."""
    d = 1.3
    return sala(suma(osc(rampa(135, 34, d, 0.45), d) * env(d, 0.004, 0.32) * 1.2, sord(0.35, 35, 260, 0.08) * 0.9, (band(soroll(0.8), 180, 1500) * env(0.8, 0.22, None, 0.45) * 0.45, 0.03),
        (band(osc(rampa(92, 71, 0.8), 0.8, 'saw'), 250, 1300) * env(0.8, 0.12, None, 0.5) * 0.1, 0.12), (ferro(148, 0.9, 0.2) * 0.16, 0.16)), 1.0, 0.3)
def espurna(): return sala(suma(*[(band(soroll(0.03), 2500, 11000) * env(0.03, 0.0005, 0.006), s) for s in np.sort(rng.uniform(0, 0.22, 9))], band(osc(100, 0.24, 'square'), 400, 4000) * env(0.24, 0.002, 0.1) * 0.25), 0.4, 0.2)
def vapor(): d = 1.6; return sala(band(soroll(d), 1500, 8000) * env(d, 0.05, 0.6, 0.5), 0.5, 0.2)
def brunzit(): d = 0.5; return band(osc(100, d, 'square'), 180, 3200) * (np.sin(2 * np.pi * 13 * t(d)) > 0) * env(d, 0.004, None, 0.1)
# --- El que passa ---
def vista(): return sala(suma(*[(band(osc(f, 0.16, 'square'), 300, 3500) * env(0.16, 0.004, None, 0.03) * 0.5, s) for f, s in ((660, 0), (880, 0.17), (660, 0.34))], sord(0.3, 40, 200, 0.1)), 0.8, 0.4)
def ofega(): return suma(xap()[:int(SR * 0.9)] * 0.8, *[(osc(np.linspace(f, f * 1.8, int(SR * 0.07)), 0.07) * env(0.07, 0.004, 0.025) * 0.6, s) for f, s in zip(rng.uniform(220, 600, 16), np.sort(rng.uniform(0.15, 0.95, 16)))])
def enrere_bucle(): d = 2.4; return bucle(sum(osc(f * (1 + 0.01 * np.sin(2 * np.pi * (0.8 + k * 0.4) * t(d))), d) / (k + 1) for k, f in enumerate((220, 330, 495))) * 0.3 * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t(d))) + band(soroll(d), 900, 4000) * 0.12)
def surt(): return sala(suma((ferro(170, 0.8, 0.15) * 0.4, 0), (sord(0.4, 45, 300, 0.1), 0.02), (band(soroll(0.8), 200, 900) * env(0.8, 0.25, None, 0.35) * 0.35, 0.1), *[(ins.vibrafon(midi(n), 1.4) * 0.28, 0.15 + 0.13 * i) for i, n in enumerate((64, 71, 76))]), 1.4, 0.45)
def canvi(): return sala(suma(ins.vibrafon(midi(71), 0.5) * 0.5, (ins.vibrafon(midi(76), 0.8) * 0.5, 0.09)), 0.7, 0.35)
# --- Elles ---
def frase(so, octava, n, compas=0.62, dubta=0.0):
    out = []
    for c, e, nota, dur in MELODIA[:n]: out.append((so(midi(nota + 12 * octava), dur * CORXERA * compas + 0.1), (c * 8 + e) * CORXERA * compas + rng.uniform(0, dubta)))
    return suma(*out)
def xiula(): return sala(frase(lambda f, d: ins.xiulet(f, d, 0.008), 1, 13, 0.46, 0.02), 1.3, 0.4)
def taralleja():
    def hum(f, d):
        x = t(d); ff = f * (1 + 0.008 * np.sin(2 * np.pi * 5 * x) * np.minimum(1, x / 0.25)) * 2 ** (-(1.2 / 12) * np.exp(-x / 0.05))
        return band(sum(osc(ff * k, d) / k ** 1.8 for k in range(1, 7)), 150, 1100) * env(d, 0.05, None, 0.09)
    return sala(frase(hum, -1, 13, 0.5, 0.03), 1.0, 0.3)
def clau(): return sala(suma(*[y for k in range(4) for y in ((roba(0.12, 1.5) * 0.12, k * 1.35 + 0.1), (ferro(1240 + 40 * k, 0.5, 0.09) * 0.4, k * 1.35 + 1.1), (sord(0.1, 150, 900, 0.02) * 0.6, k * 1.35 + 1.1))]), 0.5, 0.2)

SONS = {**{f'pas_{m}_{i}': (lambda m=m, i=i: pas(m, i)) for m in ('pedra', 'fusta', 'ferro') for i in range(4)},
        **{f'arrossega_{m}_bucle': (lambda m=m: arrossega(m)) for m in ('fusta', 'pedra', 'metall')}, **{f'cop_{m}': (lambda m=m: cop(m)) for m in ('fusta', 'pedra', 'metall')},
        **{f'cop_{m}_{i}': (lambda m=m, i=i: cop(m, i)) for m in ('fusta', 'pedra', 'metall') for i in (1, 2, 3)}, **{f'terra_{i}': terra_altre for i in (1, 2, 3)},
        **{f.__name__: f for f in (salt, enfila, terra, terra_fort, xap, roda, palanca, reixa, motor_bucle, aigua_bucle, gravetat, gir, espurna, vapor, brunzit, vista, ofega, enrere_bucle, surt, canvi, xiula, taralleja, clau)}}


def escriu(nom, x):
    x = x - x.mean()
    if nom.endswith('_bucle'): x = np.tanh(x / np.sqrt(np.mean(x ** 2)) * 0.16 / 0.9) * 0.9
    else:
        n = min(int(SR * 0.002), len(x) // 4); x[:n] *= np.linspace(0, 1, n); m = min(int(SR * 0.03), len(x) // 4); x[-m:] *= np.linspace(1, 0, m); x = x / np.max(np.abs(x)) * 0.85
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        with wave.open(tmp.name, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp.name, '-c:a', 'libopus', '-b:a', '56k', str(OUT / f'{nom}.ogg')], check=True)
    print(f'  {nom}: {len(x) / SR:.2f} s')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True); tria = set(sys.argv[1:])
    for nom, f in SONS.items():
        rng = np.random.default_rng(sum(map(ord, nom)))        # (cada so, igual encara que se'n canviï un altre)
        if not tria or nom in tria: escriu(nom, f())
