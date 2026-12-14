/**
 * El primer pla: bigues, tubs, cables i cadenes entre la càmera i la sala, foscos i desenfocats. Emmarquen la sala i, com que són més a
 * prop, es mouen més que la resta quan la càmera segueix qui juga. Què hi ha, ho diu cada sala al camp `davant`. No fan ombra ni
 * toquen mai les regles del joc; `comprova` avisa si tapen res que s'hagi de veure.
 */
import * as THREE from 'three';
import type { Mon, Silueta } from './sim.ts';
import { aFondaria, DAVANT, eix, quadre } from './camera.ts';

const PX = 64, MARGE = 0.6, LLUNY = 4000;       // píxels per casella; aire al voltant, perquè la vora es fongui; on es dibuixa la forma de la qual només es vol l'ombra

export class Davant {
  private pengen: { o: THREE.Object3D; f: number; a: number }[] = [];

  munta(m: Mon, pare: THREE.Group, boira: string): void {
    this.pengen = [];
    const d = quadre(16 / 9).d;
    for (const [i, s] of (m.sala.davant ?? []).entries()) {
      const e = eix(s), xs = e.punts.map((p) => p[0]), ys = e.punts.map((p) => p[1]), g = e.gruix / 2 + MARGE;
      const x0 = Math.min(...xs) - g, x1 = Math.max(...xs) + g, y0 = Math.min(...ys) - g, y1 = Math.max(...ys) + g, k = (d + DAVANT - s.z) / d;
      const t = new THREE.CanvasTexture(this.pinta2d(s, x0, x1, y0, y1, boira)); t.colorSpace = THREE.SRGBColorSpace;
      const pla = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * k, (y1 - y0) * k), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); pla.renderOrder = 20;
      // (penja del seu punt de dalt, per poder-se gronxar)
      const dalt: [number, number] = [(x0 + x1) / 2, y1], o = new THREE.Group(), [X, Y] = aFondaria(m, dalt, s.z); o.position.set(X, Y, s.z); pla.position.y = (-(y1 - y0) * k) / 2; o.add(pla); pare.add(o);
      if (s.que === 'cadena' || s.que === 'cable') this.pengen.push({ o, f: i * 2.1, a: s.que === 'cadena' ? 0.018 : 0.004 });
    }
  }
  pinta(t: number): void { for (const q of this.pengen) q.o.rotation.z = Math.sin(t * 0.8 + q.f) * q.a + Math.sin(t * 1.7 + q.f) * q.a * 0.3; }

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
    } else if (s.que === 'biga') {                 // una gelosia de ferro: dues barres i les diagonals
      const w = gruix * PX, n = [-u[1], u[0]], v = (d: number, k: number): [number, number] => [a[0] + u[0] * d + n[0] * k * w, a[1] + u[1] * d + n[1] * k * w], pas = w * 1.1;
      for (const k of [-0.4, 0.4]) linia([v(0, k), v(l, k)], gruix * 0.2);
      for (let d = 0, k = 0.4; d < l; d += pas, k = -k) linia([v(d, k), v(d + pas, -k)], gruix * 0.11);
    } else {
      linia(p, gruix);
      if (s.que === 'tub') for (let d = 0.9 * PX; d < l; d += 2.9 * PX) { tros(d, 0.13 * PX, gruix * 1.36); tros(d + 0.19 * PX, 0.13 * PX, gruix * 1.36); }     // les brides
    }
    if (s.que !== 'cadena') {                      // el fil de llum: es llegeix que és una cosa, i no una ombra
      const n = u[0] >= 0 ? [u[1], -u[0]] : [-u[1], u[0]], w = gruix * (s.que === 'biga' ? 0.46 : 0.34) * PX; q.shadowColor = to(3); q.shadowBlur = s.z * 0.9; q.globalAlpha = 0.6; linia(p.map(([x, y]): [number, number] => [x + n[0] * w, y + n[1] * w]), Math.max(0.03, gruix * 0.07));
    }
    return c;
  }
}
