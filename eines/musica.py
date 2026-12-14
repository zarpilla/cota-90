#!/usr/bin/env python3
"""
La música de Resclosa 90, a public/so/musica/ (.ogg, estèreo). Tot sintetitzat, i sempre igual.

És el tema d'Aigua Verne, molt més lent i mig amagat: s'ha de poder pensar. Cada ambient té dues capes que duren el mateix
(16 compassos, 58 s) i sonen alhora: `<ambient>-fons`, que hi és sempre, i `<ambient>-tema`, que entra quan la sala es posa
en marxa (la primera roda, caixa o palanca) i se'n torna si passa una estona que no es toca res.

    python3 eines/musica.py [galeries nucli ...]        (cal numpy i ffmpeg)
"""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

from instruments import *

OUT = Path(__file__).resolve().parent.parent / 'public' / 'so' / 'musica'
N = 16
DUR = N * COMPAS
MENOR = ACORDS[:8]
MAJOR = ACORDS_MAJOR[:8]


def capa(f, humit=0.5, cua=3.5, fosc=3200):
    """Fa una pista, hi passa `f(p, rng)` i hi posa la sala (la reverberació dona la volta: el bucle no es nota)."""
    rng = np.random.default_rng(sum(map(ord, f.__name__)))
    p = Pista(DUR); f(p, rng)
    return reverb(p.lr, cua / 3, cua, humit, rng, fosc)


def llargs(p, rng, so, vol, acords=MENOR, octava=0, pan=0.6, atac=2.2, veus=(0, 1, 2, 3)):
    for i, (_, v) in enumerate(acords):
        d = 2 * COMPAS + 3
        for j in veus:
            p.posa(so(midi(v[j] + 12 * octava), d, rng) * env(d, atac, 3.2), 2 * i * COMPAS, pan=-pan + 2 * pan * j / 3, vol=vol)


def baixos(p, vol, acords=MENOR, octava=0):
    for i, (b, _) in enumerate(acords):
        d = 2 * COMPAS + 2
        p.posa(osc(midi(b + 12 * octava), d) * env(d, 1.2, 2.5), 2 * i * COMPAS, vol=vol)


def canta(p, so, vol, octava=0, pan=0.0, eco=0.35, major=False, frases=(0, 1), cada=None):
    """La melodia. `cada`: només les notes d'aquests compassos (per sentir-la a trossos)."""
    for c, e, nota, dur in MELODIA:
        if c // 8 not in frases or (cada and c not in cada):
            continue
        nota += (A_MAJOR.get(nota % 12, 0) if major else 0) + 12 * octava
        x = so(midi(nota), dur * CORXERA + 0.9)
        p.posa(x, quan(c, e), pan=pan, vol=vol)
        for k in (1, 2):
            p.posa(x, quan(c, e) + 3 * k * CORXERA, pan=-pan if k % 2 else pan, vol=vol * eco ** k)


def arpegi(p, so, vol, acords=MENOR, dibuix=(0, 2, 1, 3, 2, 1), octava=0, d=1.6, pan=0.4, cada=1, rng=None, falta=0.0):
    for c in range(N):
        _, v = acords[c // 2]
        for k in range(0, 8, cada):
            if rng is not None and rng.uniform() < falta:
                continue
            n = v[dibuix[(k // cada + c) % len(dibuix)]] + 12 * octava
            p.posa(so(midi(n), d), quan(c, k), pan=pan * np.sin(c * 2 + k), vol=vol * (1 if k % 4 == 0 else 0.7))


# ─── Iri, per sota ───────────────────────────────────────────────────────────

def galeries_fons(p, rng):
    """Pedra i aigua que degota: bordó, cordes fosques i gotes que cauen a compàs."""
    baixos(p, 0.10); llargs(p, rng, pad, 0.016, octava=-1)
    for c in range(N):
        for k in (3, 6):
            if rng.uniform() < 0.7:
                x = np.arange(int(SR * 0.09)) / SR
                p.posa(osc(np.linspace(1500, 820, len(x)), 0.09) * env(0.09, 0.001, 0.02, 0.025), quan(c, k), pan=rng.uniform(-0.8, 0.8), vol=0.05)


def galeries_tema(p, rng):
    """Guitarra puntejada, i el tema a l'harmònica, molt lluny."""
    arpegi(p, lambda f, d: guitarra(f, d, 0.35), 0.10, cada=2, octava=-1, d=2.2, rng=rng, falta=0.15)
    canta(p, harmonica, 0.030, octava=-1, pan=0.35)


def bombes_fons(p, rng):
    """La bomba bat: dos cops greus cada compàs i un buf de vàlvula."""
    baixos(p, 0.07); llargs(p, rng, pad, 0.014)
    for c in range(N):
        p.posa(bombo(rng), quan(c, 0), vol=0.17); p.posa(bombo(rng, False), quan(c, 1), vol=0.09)
        p.posa(band(rng.uniform(-1, 1, int(SR * 0.7)), 1200, 6000) * env(0.7, 0.18, 0.4), quan(c, 5), pan=0.5, vol=0.014)


def bombes_tema(p, rng):
    for c in range(N):
        b = MENOR[c // 2][0]
        for e, n in ((0, 0), (3, 7), (4, 12), (6, 7)):
            p.posa(contrabaix(midi(b + n - (12 if b > 40 else 0)), 0.9), quan(c, e), vol=0.15)
    canta(p, vibrafon, 0.07, pan=-0.3); arpegi(p, rhodes, 0.022, cada=2, rng=rng, falta=0.35)


def poble_fons(p, rng):
    """Sota l'aigua: tot apagat, i les campanes del poble, que encara toquen."""
    baixos(p, 0.10); llargs(p, rng, cordes, 0.018, atac=3)
    x = band(p.soroll(rng), 60, 420); p.continu(x * (0.3 + 0.7 * p.lfo(5)), pan=-0.3, vol=0.05); p.continu(band(p.soroll(rng), 60, 420) * (0.3 + 0.7 * p.lfo(7, 2)), pan=0.3, vol=0.05)
    for c, n in ((0, 52), (4, 55), (8, 52), (12, 47), (13, 50)):
        p.posa(band(campana(midi(n + 12), 6), 80, 1400), quan(c, 0), pan=0.5, vol=0.075)


def poble_tema(p, rng):
    """Un piano sol, en una casa buida."""
    canta(p, piano, 0.11, pan=-0.15, eco=0.25)
    for c in range(N):
        _, v = MENOR[c // 2]
        p.posa(piano(midi(v[c % 4] - 12), 3), quan(c, 0), pan=0.2, vol=0.07); p.posa(piano(midi(v[(c + 2) % 4] - 12), 2.5), quan(c, 4), pan=0.2, vol=0.045)


# ─── Vet, per dalt ───────────────────────────────────────────────────────────

def servei_fons(p, rng):
    """Passadís de rajoles: el brunzit dels fluorescents, un rellotge i el fil musical que es sent d'una altra planta."""
    baixos(p, 0.06); llargs(p, rng, pad, 0.013)
    for f, v in ((100, 0.012), (200, 0.006), (300, 0.004)):
        p.continu(p.sinus(f) * (0.8 + 0.2 * p.lfo(9)), pan=0.4, vol=v)
    for c in range(N):
        for k in range(4):
            p.posa(fusta(1500 if k % 2 else 1150, 0.05), quan(c, 2 * k), pan=0.5, vol=0.018)


def servei_tema(p, rng):
    """El fil musical: piano elèctric i vibràfon, en una cinta que desafina."""
    cinta = lambda f, d: rhodes(f * (1 + 0.004 * np.sin(f)), d)
    arpegi(p, cinta, 0.045, cada=1, d=1.2, dibuix=(0, 1, 2, 3, 2, 1, 2, 3), rng=rng, falta=0.3); canta(p, vibrafon, 0.055, pan=0.3)
    p.lr[:] = np.stack([band(ch, 180, 2600) for ch in p.lr])


def maquines_fons(p, rng):
    """La nau de turbines: un motor que no para i ferro que pica."""
    for f, v in ((41.2, 0.06), (82.4, 0.035), (123.6, 0.014)):
        p.continu(p.sinus(f) * (0.75 + 0.25 * p.lfo(29)), vol=v)
    llargs(p, rng, sinte, 0.008, octava=-1)
    for c in range(N):
        p.posa(bombo(rng), quan(c, 0), vol=0.13); p.posa(metall(rng, 310), quan(c, 4), pan=0.5, vol=0.020)
        if c % 2:
            p.posa(metall(rng, 470, 0.7), quan(c, 6.5), pan=-0.5, vol=0.011)


def maquines_tema(p, rng):
    for c in range(N):
        b = MENOR[c // 2][0]
        for k in range(8):
            p.posa(band(osc(midi(b + (12 if k % 4 == 3 else 0)), 0.36, 'saw'), 40, 520) * env(0.36, 0.006, 0.1, 0.16), quan(c, k), vol=0.085 if k % 2 == 0 else 0.05)
    canta(p, metall_lead, 0.030, octava=-1, pan=0.25)


def nucli_fons(p, rng):
    """El nucli: fred, quiet, amb un pols molt greu i puntets de màquina."""
    llargs(p, rng, sinte, 0.011); baixos(p, 0.08)
    for c in range(N):
        for k in range(0, 8, 2):
            p.posa(osc(46, 0.3) * env(0.3, 0.01, 0.1, 0.08), quan(c, k), vol=0.09 if k == 0 else 0.045)
        for _ in range(3):
            p.posa(bip(midi(rng.choice([83, 86, 88, 91, 95])), 0.12), quan(c, rng.integers(0, 16) / 2), pan=rng.uniform(-0.9, 0.9), vol=0.008)


def nucli_tema(p, rng):
    """El tema amb un theremin: hi ha alguna cosa que les mira."""
    arpegi(p, lambda f, d: band(osc(f, d, 'saw'), 100, 1500) * env(d, 0.004, 0.1, 0.2), 0.026, cada=1, d=0.6, dibuix=(0, 2, 3, 1, 2, 0, 3, 2)); canta(p, theremin, 0.040, octava=-1, pan=-0.2)


def poble_sec_fons(p, rng):
    """El poble, quan l'aigua se n'ha anat: les mateixes campanes, ara clares, vent pels carrers i alguna gota que encara cau."""
    baixos(p, 0.08); llargs(p, rng, cordes, 0.015, atac=3); vent(p, rng, 0.016, xiula=False)
    for c, n in ((0, 52), (4, 55), (8, 52), (12, 47), (13, 50)):
        p.posa(band(campana(midi(n + 12), 6), 160, 4200), quan(c, 0), pan=0.5, vol=0.055)
    for c in range(N):
        if rng.uniform() < 0.45:
            x = np.arange(int(SR * 0.09)) / SR
            p.posa(osc(np.linspace(1700, 900, len(x)), 0.09) * env(0.09, 0.001, 0.02, 0.025), quan(c, rng.integers(0, 8)), pan=rng.uniform(-0.8, 0.8), vol=0.035)


def poble_sec_tema(p, rng):
    """El piano de la casa buida, i l'harmònica de les galeries que li contesta: ja hi són totes dues."""
    canta(p, piano, 0.10, pan=-0.2, eco=0.2); canta(p, harmonica, 0.022, octava=-1, pan=0.4, frases=(1,))
    arpegi(p, lambda f, d: guitarra(f, d, 0.4), 0.06, cada=2, octava=-1, d=2.2, rng=rng, falta=0.25)


def torre_fons(p, rng):
    """Dalt de la torre: vent que xiula, una campana de pont molt lluny i les quatre comportes, que fan tremolar el terra."""
    baixos(p, 0.10); llargs(p, rng, pad, 0.015); vent(p, rng, 0.020)
    for c in range(N):
        p.posa(bombo(rng), quan(c, 0), vol=0.12)
        if c % 4 == 3:
            p.posa(metall(rng, 230, 0.9), quan(c, 4), pan=-0.5, vol=0.014)


def torre_tema(p, rng):
    """El contrabaix de les bombes i el vibràfon de l'oficina, junts: aquí hi arriben totes dues."""
    for c in range(N):
        b = MENOR[c // 2][0]
        for e, n in ((0, 0), (3, 7), (6, 12)):
            p.posa(contrabaix(midi(b + n - (12 if b > 40 else 0)), 0.9), quan(c, e), vol=0.13)
    arpegi(p, rhodes, 0.026, cada=1, d=1.2, rng=rng, falta=0.3); canta(p, vibrafon, 0.06, pan=-0.3); canta(p, lambda f, d: cordes(f, d, rng) * env(d, 0.35, 0.7), 0.020, pan=0.3, frases=(1,))


# ─── Fora ────────────────────────────────────────────────────────────────────

def alba_fons(p, rng):
    """Fora, en major: vent, cordes i l'aigua que se'n va."""
    baixos(p, 0.09, MAJOR); llargs(p, rng, cordes, 0.022, MAJOR); vent(p, rng, 0.018, xiula=False)


def alba_tema(p, rng):
    arpegi(p, lambda f, d: guitarra(f, d, 0.5), 0.10, MAJOR, cada=1, octava=-1, d=2.2, rng=rng, falta=0.1); canta(p, xiulet, 0.045, pan=0.2, major=True)


CAPES = {'-'.join(f.__name__.rsplit('_', 1)): f for f in (galeries_fons, galeries_tema, bombes_fons, bombes_tema, poble_fons, poble_tema, poble_sec_fons, poble_sec_tema, servei_fons, servei_tema, maquines_fons, maquines_tema, nucli_fons, nucli_tema, torre_fons, torre_tema, alba_fons, alba_tema)}
SALA = {'galeries': (0.8, 4.5, 2600), 'bombes': (0.6, 3.5, 2800), 'poble': (1.0, 5.5, 1800), 'poble_sec': (0.7, 4, 3600), 'servei': (0.5, 2.5, 3800), 'maquines': (0.6, 3.5, 2600), 'nucli': (0.7, 5, 3200), 'torre': (0.6, 4.5, 3400), 'alba': (0.45, 4, 4200)}


def escriu(nom, lr):
    lr = lr - lr.mean(axis=1, keepdims=True); lr = lr * (0.075 if nom.endswith('fons') else 0.07) / np.sqrt(np.mean(lr ** 2)); lr = np.tanh(lr / 0.9) * 0.9
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        with wave.open(tmp.name, 'wb') as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(lr.T, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp.name, '-c:a', 'libopus', '-b:a', '72k', str(OUT / f'{nom}.ogg')], check=True)      # (opus: el bucle no fa cap forat)
    print(f'  {nom}: {lr.shape[1] / SR:.1f} s, pic {np.max(np.abs(lr)):.2f}, costura {np.max(np.abs(lr[:, 0] - lr[:, -1])):.3f}')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True); tria = set(sys.argv[1:])
    for nom, f in CAPES.items():
        a = nom.split('-')[0]
        if not tria or a in tria or nom in tria:
            escriu(nom, capa(f, *SALA[a]))
