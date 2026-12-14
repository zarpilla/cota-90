/**
 * El primer pla: bigues, tubs, cables i cadenes entre la càmera i la sala, foscos i desenfocats. Emmarquen la sala i, com que són més a
 * prop, es mouen més que la resta quan la càmera segueix qui juga. Què hi ha, ho diu cada sala al camp `davant`. No fan ombra ni
 * toquen mai les regles del joc; `comprova` avisa si tapen res que s'hagi de veure.
 */
import * as THREE from 'three';
import type { Mon, Silueta } from './sim.ts';
import { aFondaria, DAVANT, eix, quadre, ROBA } from './camera.ts';

const PX = 64, MARGE = 0.6, LLUNY = 4000;       // píxels per casella; aire al voltant, perquè la vora es fongui; on es dibuixa la forma de la qual només es vol l'ombra

export class Davant {
  private pengen: { o: THREE.Object3D; f: number; a: number }[] = []; private giren: { o: THREE.Object3D; v: number }[] = []; private posades = 0;

  munta(m: Mon, pare: THREE.Group, boira: string): void {
    this.pengen = []; this.giren = []; this.posades = 0;
    for (const s of m.sala.davant ?? []) this.posa(s, pare, boira, quadre(16 / 9).d, (p, z) => aFondaria(m, p, z));
  }
  /** Una silueta, amb la càmera a `d` del tall; `on` diu on ha d'anar, a la seva fondària, un punt de la pantalla. */
  posa(s: Silueta, pare: THREE.Object3D, boira: string, d: number, on: (p: [number, number], z: number) => [number, number]): THREE.MeshBasicMaterial {
    const i = this.posades++, e = eix(s), xs = e.punts.map((p) => p[0]), ys = e.punts.map((p) => p[1]), g = e.gruix / 2 + MARGE;
    const x0 = Math.min(...xs) - g, x1 = Math.max(...xs) + g, y0 = Math.min(...ys) - g, y1 = Math.max(...ys) + g, k = (d + DAVANT - s.z) / d;
    const t = new THREE.CanvasTexture(this.pinta2d(s, x0, x1, y0, y1, boira)); t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false }), pla = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * k, (y1 - y0) * k), mat); pla.renderOrder = 20;
    // (penja del seu punt de dalt, per poder-se gronxar; els joncs, del de baix)
    const roda = s.que === 'engranatge', neix = s.que === 'joncs', dalt: [number, number] = roda ? s.de : [(x0 + x1) / 2, neix ? y0 : y1], o = new THREE.Group(), [X, Y] = on(dalt, s.z); o.position.set(X, Y, s.z); pla.position.y = roda ? 0 : ((neix ? 1 : -1) * (y1 - y0) * k) / 2; o.add(pla); pare.add(o);
    if (s.que === 'engranatge') this.giren.push({ o, v: i % 2 ? -0.07 : 0.07 });
    if (s.que === 'cadena' || s.que === 'alga' || s.que === 'arrel' || s.que === 'cable' || s.que === 'roba' || s.que === 'joncs' || s.que === 'llum') this.pengen.push({ o, f: i * 2.1, a: { cadena: 0.018, alga: 0.035, arrel: 0.006, cable: 0.004, roba: 0.006, joncs: 0.02, llum: 0.012 }[s.que] });
    return mat;
  }
  pinta(t: number): void { for (const q of this.giren) q.o.rotation.z = t * q.v; for (const q of this.pengen) q.o.rotation.z = Math.sin(t * 0.8 + q.f) * q.a + Math.sin(t * 1.7 + q.f) * q.a * 0.3; }

  /** La forma, fosca, amb un fil de llum per sobre i la vora fosa: com més a prop de la càmera, més desenfocada. (Amb una ombra i no amb `filter`, que al Safari no hi és.) */
  private pinta2d(s: Silueta, x0: number, x1: number, y0: number, y1: number, boira: string): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * PX); c.height = Math.ceil((y1 - y0) * PX);
    const q = c.getContext('2d')!, { punts, gruix } = eix(s), p = punts.map(([x, y]): [number, number] => [(x - x0) * PX - LLUNY, (y1 - y) * PX]);
    const to = (k: number) => '#' + new THREE.Color(boira).multiplyScalar(k).getHexString(); q.shadowColor = to(0.1); q.shadowOffsetX = LLUNY; q.shadowBlur = s.z; q.strokeStyle = q.fillStyle = '#fff';
    const linia = (ps: [number, number][], w: number) => { q.lineWidth = w * PX; q.beginPath(); ps.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.stroke(); };
    const [a, b] = [p[0], p[p.length - 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const tros = (d: number, llarg: number, w: number) => linia([[a[0] + u[0] * d, a[1] + u[1] * d], [a[0] + u[0] * (d + llarg), a[1] + u[1] * (d + llarg)]], w);
    if (s.que === 'cadena') {
      for (let y = 0; y < l - 0.9 * PX; y += 0.46 * PX) { q.lineWidth = 0.12 * PX; q.beginPath(); q.ellipse(a[0], a[1] + y + 0.27 * PX, (Math.round(y / PX / 0.46) % 2 ? 0.05 : 0.15) * PX, 0.29 * PX, 0, 0, 7); q.stroke(); }
      q.lineWidth = 0.17 * PX; q.beginPath(); q.arc(a[0], b[1] - 0.36 * PX, 0.3 * PX, -1.4, 2.7); q.stroke();
    } else if (s.que === 'arrel' || s.que === 'alga') {      // s'aprima cap a la punta; l'arrel té brots i l'alga, fulles
      q.lineCap = 'round'; for (let i = 1; i < p.length; i++) linia([p[i - 1], p[i]], (s.que === 'alga' ? 0.1 : 0.22) * (1 - i / (p.length + 1)) + 0.03);
      for (let i = 2; i < p.length - 1; i++) { const [x, y] = p[i], c = i % 2 ? 1 : -1, k = 1 - i / (p.length + 3); if (s.que === 'alga') { q.beginPath(); q.ellipse(x + c * 0.2 * PX * k, y + 0.12 * PX, 0.27 * PX * k, 0.085 * PX, c * 0.75, 0, 7); q.fill(); } else if (i % 3 === 0) linia([[x, y], [x + c * 0.18 * PX, y + 0.3 * PX], [x + c * 0.22 * PX, y + 0.7 * PX * k]], 0.06); }
    } else if (s.que === 'engranatge') {
      const [x, y] = p[0], R = s.radi * PX, dents = Math.round(s.radi * 8); q.beginPath();
      for (let i = 0; i < dents * 4; i++) { const g = (i * Math.PI) / (dents * 2), r = i % 4 < 2 ? R * 1.07 : R * 0.93; q.lineTo(x + Math.cos(g) * r, y + Math.sin(g) * r); } q.closePath();
      q.moveTo(x + R * 0.7, y); q.arc(x, y, R * 0.7, 0, 7, true); q.fill();
      for (let i = 0; i < 5; i++) { const g = (i * Math.PI * 2) / 5; linia([[x + Math.cos(g) * R * 0.15, y + Math.sin(g) * R * 0.15], [x + Math.cos(g) * R * 0.78, y + Math.sin(g) * R * 0.78]], s.radi * 0.17); } q.beginPath(); q.arc(x, y, R * 0.24, 0, 7); q.fill();
    } else if (s.que === 'arc') {                  // dovelles, una a una, i l'última mig caiguda
      for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], fi = i === p.length - 1 ? 0.18 * PX : 0; linia([[ax + (bx - ax) * 0.03, ay + (by - ay) * 0.03 + fi], [bx - (bx - ax) * 0.03, by - (by - ay) * 0.03 + fi * 2.2]], gruix * (i % 3 ? 1 : 1.14) * (i > p.length - 3 ? 0.8 : 1)); }
    } else if (s.que === 'barana') {
      const h = s.alt * PX / 2; for (const [k, w] of [[-0.92, 0.15], [-0.1, 0.07], [0.55, 0.07]]) linia(p.map(([x, y]): [number, number] => [x, y + k * h]), w);
      for (let d = 0.2 * PX; d < l; d += 1.7 * PX) linia([[a[0] + u[0] * d, a[1] + u[1] * d - h], [a[0] + u[0] * d, a[1] + u[1] * d + h]], 0.13);
    } else if (s.que === 'fanal') {                // el braç, amb una volta de ferro, i el llum que hi penja
      const [c0, c1] = p[1]; linia([p[0], [c0 + s.cap * 0.1 * PX, c1]], 0.13); q.lineWidth = 0.07 * PX; q.beginPath(); q.arc(p[0][0] + s.cap * 0.5 * PX, c1 + 0.48 * PX, 0.46 * PX, -Math.PI / 2, s.cap > 0 ? Math.PI : 0, s.cap > 0); q.stroke(); linia([p[1], [c0, c1 + 0.3 * PX]], 0.06);
      const t = c1 + 0.3 * PX, f = (ps: number[][]) => { q.beginPath(); ps.forEach(([x, y]) => q.lineTo(c0 + x * PX, t + y * PX)); q.closePath(); q.fill(); };
      q.save(); q.shadowColor = '#ffb85c'; q.shadowBlur = 26; f([[-0.2, 0.2], [0.2, 0.2], [0.14, 0.72], [-0.14, 0.72]]); q.shadowBlur = 5; f([[-0.2, 0.2], [0.2, 0.2], [0.14, 0.72], [-0.14, 0.72]]); q.restore();
      f([[0, -0.08], [0.32, 0.2], [-0.32, 0.2]]); f([[-0.18, 0.7], [0.18, 0.7], [0.1, 0.82], [-0.1, 0.82]]); for (const x of [-0.17, 0, 0.17]) linia([[c0 + x * PX, t + 0.18 * PX], [c0 + x * 0.75 * PX, t + 0.74 * PX]], 0.045);
    } else if (s.que === 'llum') {                 // la campana de ferro i la bombeta, que il·lumina la vora de dins
      const [x, y] = b, f = (ps: number[][]) => { q.beginPath(); ps.forEach(([u, v]) => q.lineTo(x + u * PX, y + v * PX)); q.closePath(); q.fill(); };
      linia([a, [x, y - 0.5 * PX]], 0.06); q.save(); q.shadowColor = '#ffb85c'; q.shadowBlur = 34; q.beginPath(); q.arc(x, y - 0.02 * PX, 0.17 * PX, 0, 7); q.fill(); q.shadowBlur = 6; q.shadowColor = '#ffd699'; q.fill(); q.restore();
      f([[-0.09, -0.62], [0.09, -0.62], [0.11, -0.4], [0.3, -0.24], [0.44, -0.02], [-0.44, -0.02], [-0.3, -0.24], [-0.11, -0.4]]);
      q.save(); q.shadowColor = '#c98a45'; q.shadowBlur = 3; linia([[x - 0.42 * PX, y - 0.02 * PX], [x + 0.42 * PX, y - 0.02 * PX]], 0.04); q.restore();
    } else if (s.que === 'roba') {                 // camises, pantalons i llençols, agafats amb pinces
      const dalt = p.map(([x, y]): [number, number] => [x, y - ROBA * PX]); linia(dalt, 0.05);
      const PECES = [[[-0.27, 0], [0.27, 0], [0.55, 0.42], [0.39, 0.54], [0.27, 0.36], [0.29, 1.06], [-0.29, 1.06], [-0.27, 0.36], [-0.39, 0.54], [-0.55, 0.42]], [[-0.5, 0], [0.5, 0.03], [0.46, 1.2], [0.05, 1.12], [-0.48, 1.22]], [[-0.25, 0], [0.25, 0], [0.31, 1.25], [0.07, 1.25], [0, 0.42], [-0.07, 1.25], [-0.31, 1.25]]];
      const ample = dalt[16][0] - dalt[0][0], n = Math.floor(Math.abs(ample) / PX / 1.45);
      for (let i = 0; i < n; i++) {
        if (n > 3 && i % 4 === 3) continue;        // algun forat, que no sembli una cortina
        const g = ((i + 0.5) / n) * 16, j = Math.min(15, Math.floor(g)), x = dalt[j][0] + (dalt[j + 1][0] - dalt[j][0]) * (g - j), y = dalt[j][1] + (dalt[j + 1][1] - dalt[j][1]) * (g - j), t = (dalt[j + 1][1] - dalt[j][1]) / (dalt[j + 1][0] - dalt[j][0]);
        const peca = PECES[(i + Math.round(Math.abs(s.de[0]) * 3)) % 3]; q.beginPath(); peca.forEach(([u, v]) => q.lineTo(x + u * PX, y + (v + u * t * (1 - v)) * PX)); q.closePath(); q.fill();
        for (const u of [-0.2, 0.2]) linia([[x + u * PX, y + (u * t - 0.1) * PX], [x + u * PX, y + (u * t + 0.1) * PX]], 0.06);
      }
    } else if (s.que === 'joncs') {                // fulles corbades i un parell de joncs amb el cap gros
      q.lineCap = 'round'; const n = Math.round(6 + s.ample * 5), atzar = (i: number) => { const v = Math.sin(i * 12.9 + s.de[0] * 7.3) * 43758.5; return v - Math.floor(v); };
      const fulla = (i: number, dx: number, w: number) => {
        const u = ((i + 0.5) / n - 0.5) * 2, h = s.alt * (0.5 + 0.5 * atzar(i)) * (1 - 0.35 * u * u) * PX, x0 = a[0] + u * s.ample * 0.22 * PX + dx, cau = u * s.ample * 0.36 * PX, cap = i % 4 === 1;
        const v = (k: number): [number, number] => [x0 + cau * k ** (cap ? 1 : 2.2), a[1] - h * (cap ? k : k - 0.16 * k ** 4 * Math.abs(u))]; for (let k = 0; k < 10; k++) linia([v(k / 10), v((k + 1) / 10)], cap ? w * 0.6 : w * (1 - k / 11));
        if (cap && !dx) linia([v(0.8), v(0.94)], 0.17);
      };
      for (let i = 0; i < n; i++) fulla(i, 0, 0.12);
      const fons = new THREE.Color(boira); q.shadowColor = to(0.2 / Math.max(fons.r, fons.g, fons.b)); q.shadowBlur = 3; q.globalAlpha = 0.75; for (let i = 0; i < n; i++) fulla(i, 0.035 * PX, i % 2 ? 0.035 : 0.06);
    } else if (s.que === 'biga') {                 // una gelosia de ferro: dues barres i les diagonals
      const w = gruix * PX, n = [-u[1], u[0]], v = (d: number, k: number): [number, number] => [a[0] + u[0] * d + n[0] * k * w, a[1] + u[1] * d + n[1] * k * w], pas = w * 1.1;
      for (const k of [-0.4, 0.4]) linia([v(0, k), v(l, k)], gruix * 0.2);
      for (let d = 0, k = 0.4; d < l; d += pas, k = -k) linia([v(d, k), v(d + pas, -k)], gruix * 0.11);
    } else {
      linia(p, gruix);
      if (s.que === 'tub') for (let d = 0.9 * PX; d < l; d += 2.9 * PX) { tros(d, 0.13 * PX, gruix * 1.36); tros(d + 0.19 * PX, 0.13 * PX, gruix * 1.36); }     // les brides
    }
    if (s.que === 'biga' || s.que === 'tub' || s.que === 'cable') {      // el fil de llum: es llegeix que és una cosa, i no una ombra
      const n = u[0] >= 0 ? [u[1], -u[0]] : [-u[1], u[0]], w = gruix * (s.que === 'biga' ? 0.46 : 0.34) * PX; q.shadowColor = to(3); q.shadowBlur = s.z * 0.9; q.globalAlpha = 0.6; linia(p.map(([x, y]): [number, number] => [x + n[0] * w, y + n[1] * w]), Math.max(0.03, gruix * 0.07));
    }
    return c;
  }
}
