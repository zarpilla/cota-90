/**
 * Del capítol 1 al 2: la Kessel s'adona que hi ha algú. Cau la reixa per on ha entrat l'Iri, baixa la persiana del moll, els focus de la
 * presa s'encenen d'un en un i el rètol de «Dies sense incidents» torna a zero. No hi ha ningú: ho fa tot sol.
 */
import * as THREE from 'three';
import { Acte, ajunta, clamp, corba, entre, type Eines } from './acte.ts';
import { QUANTS_FOCUS } from './alarma.ts';
import type { Gest } from './persona.ts';

const TERRA = 1.2, PIS_V = 3.5, AVISA = 2.5, CAU = 3.5, SACSEJA = 5.0, PERSIANA = 7.1, FOCUS = 7.9, CADA = 0.34, ESCALA = 11.7, GIREN = 13.1, ACABEN = 14.7;
const { sin, exp, max, min, PI } = Math;

export class Reixes extends Acte {
  readonly dura = 20; protected frases: [number, number][] = [[15.5, 17.3], [17.6, 19.6]]; protected fondaria: [number, number] = [-0.45, -0.8];
  private g = new THREE.Group(); private persiana: THREE.Mesh; private reixeta = new THREE.Group(); private avis: THREE.MeshStandardMaterial; private llumAvis: THREE.PointLight; private pols: THREE.Sprite[] = [];

  constructor(e: Eines) {
    super(e); const g = this.g, fosc = new THREE.MeshStandardMaterial({ color: '#1c2224', roughness: 0.7, metalness: 0.5 });
    this.persiana = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.8).translate(0, -0.65, 0), e.ferro); this.persiana.position.set(12.97, 9.4, -0.95); this.persiana.castShadow = true; g.add(this.persiana);
    for (let k = 0; k < 6; k++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.8), fosc); o.position.set(-0.04, -0.15 - k * 0.2, 0); this.persiana.add(o); }
    // (la reixa que tapa l'escala de la galeria: oberta, és dins del sostre)
    const b = (w: number, h: number, x: number, y: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), e.ferro); o.position.set(x, y, 0); o.castShadow = true; this.reixeta.add(o); }; for (let k = 0; k < 6; k++) b(0.05, 2.0, -0.3 + k * 0.12, 1.0); for (const y of [0.25, 1.0, 1.75]) b(0.7, 0.07, 0, y); this.reixeta.position.set(14.46, PIS_V, -2.1); g.add(this.reixeta);
    // (el llum d'avís, a sobre de la claveguera)
    this.avis = new THREE.MeshStandardMaterial({ color: '#1a0503', emissive: '#ff4a20', emissiveIntensity: 0 }); const a = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.22), this.avis); a.position.set(16.24, 2.78, -0.2); g.add(a); this.llumAvis = new THREE.PointLight('#ff5a2c', 0, 5, 1.5); this.llumAvis.position.set(16.7, 2.7, 0.2); g.add(this.llumAvis);
    for (let k = 0; k < 9; k++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: e.taca, color: '#b8a88c', transparent: true, opacity: 0, depthWrite: false })); o.renderOrder = 7; g.add(o); this.pols.push(o); }
    ajunta(g, [this.persiana, this.reixeta]); g.visible = false; e.escena.add(g);
  }
  protected munta(): void { this.g.visible = this.e.alarma.grup.visible = true; }
  protected desmunta(): void { this.g.visible = this.e.alarma.grup.visible = false; this.e.reixa.rotation.z = 0; this.e.reixa.position.x = 16.2; }

  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 17.0, 2.65, 4.5], [CAU, 16.5, 2.45, 4.1], [SACSEJA + 0.5, 16.5, 2.45, 4.0], [PERSIANA - 0.3, 12.6, 8.9, 5.8], [FOCUS + CADA * 5 + 0.75, 12.2, 9.4, 7.2], [ESCALA - 0.5, 15.6, 3.5, 5.6], [GIREN, 15.75, 3.4, 5.5], [this.dura, 16.0, 3.3, 5.1]];
    const cop = (q: number, k: number) => (t < q ? 0 : k * exp(-(t - q) * 6)), s = (cop(CAU, 0.11) + cop(PERSIANA, 0.05) + cop(ESCALA, 0.06)) * this.quiet;
    return [corba(t, ps, 1) + sin(t * 61) * s, corba(t, ps, 2) + sin(t * 73 + 1) * s, corba(t, ps, 3)];
  }
  /** A dalt es mira des de l'esquerra, que és on la caseta té la porta. */
  ull(): number { return corba(this.t, [[0, -0.3], [SACSEJA + 0.5, -0.3], [PERSIANA - 0.4, 1], [FOCUS + CADA * 5 + 0.75, 1], [ESCALA - 0.5, 0.55]]); }

  protected fa(): void {
    const { t, e } = this, so = this.veu.so, cau = (q: number, dura: number) => clamp((t - q + dura) / dura, 0, 1) ** 2;
    // --- L'avís i la reixa de la claveguera ---
    const av = t < AVISA ? 0 : max(0, sin((t - AVISA) * 7)) ** 2 * (t < PERSIANA ? 1 : 0.5); this.avis.emissiveIntensity = 7 * av; this.llumAvis.intensity = 15 * av;
    for (let k = 0; k < 4; k++) this.un(`avis${k}`, AVISA + k * 0.9, () => so('vista', 0.4 - k * 0.05, 0.55, 15));
    const c = t - CAU, sac = t > SACSEJA && t < SACSEJA + 0.9 ? sin((t - SACSEJA) * 34) * sin(((t - SACSEJA) / 0.9) * PI) : 0; e.reixa.position.y = TERRA + 0.63 + 1.12 * (1 - cau(CAU, 0.3)) + (c > 0 ? 0.07 * Math.abs(sin(c * 16)) * exp(-c * 9) : 0); e.reixa.position.x = 16.2 + sac * 0.018; e.reixa.rotation.z = sac * 0.012;
    this.un('reixa', CAU, () => { so('reixa', 1, 0.8); so('cop_metall', 0.8, 0.6); so('terra_fort', 0.6, 0.7); }); for (let k = 0; k < 3; k++) this.un(`sac${k}`, SACSEJA + 0.1 + k * 0.28, () => so('cop_metall', 0.3, 1.1 + k * 0.1));
    this.pols.forEach((o, i) => { const s = c - i * 0.015, m = o.material; o.visible = s > 0 && s < 2.5; if (!o.visible) return; const q = 1 - exp(-s * 3), a = (i / 8) * PI; o.position.set(16.2 + Math.cos(a) * 0.75 * q, TERRA + 0.08 + sin(a) * 0.3 * q, 0.2 - (i % 3) * 0.4); o.scale.setScalar(0.35 + 0.8 * q); m.opacity = 0.42 * min(1, s * 12) * exp(-s * 1.7); });
    // --- La persiana de la caseta i els focus, de lluny a prop ---
    this.persiana.scale.y = max(0.02, cau(PERSIANA, 0.4)); this.un('persiana', PERSIANA, () => { so('reixa', 0.8, 1.15, 11); so('cop_metall', 0.5, 0.8, 11); });
    const enc = (q: number) => { const s = t - q; return s < 0 ? 0 : s < 0.16 ? (sin(s * 90) > 0 ? 1 : 0.2) : 1 + 0.5 * exp(-(s - 0.16) * 6); };
    e.alarma.llums(t < AVISA ? 1 : t < GIREN - 0.4 ? 0.65 + 0.35 * sin(t * 23) ** 2 : 1.25, [...Array(QUANTS_FOCUS)].map((_, k) => enc(FOCUS + k * CADA)));
    for (let k = 0; k < QUANTS_FOCUS; k++) this.un(`focus${k}`, FOCUS + k * CADA, () => { so('palanca', 0.3 + k * 0.08, 0.55, 10 + k * 0.5); so('brunzit', 0.1 + k * 0.03, 0.8, 10); });
    // --- La galeria: el llum es torna blanc i la reixa tapa l'escala ---
    const bl = enc(ESCALA - 1.2), qb = t >= ESCALA - 1.2; e.tub.emissive.set(qb ? '#e4f2fa' : '#ffd9a0'); e.llumGaleria.color.set(qb ? '#d4e8f2' : '#f0b068'); e.tub.emissiveIntensity = qb ? 4.4 * bl : 4; e.llumGaleria.intensity = qb ? 16 * bl : 13;
    this.reixeta.position.y = PIS_V + 2.04 * (1 - cau(ESCALA, 0.28)); this.un('reixeta', ESCALA, () => { so('reixa', 0.8, 1, 13); so('cop_metall', 0.5, 0.75, 13); });
    // --- El rètol: les xifres corren fins a zero ---
    const k = clamp((t - GIREN) / (ACABEN - GIREN), 0, 1), frena = 1 - (1 - k) ** 1.6, gira = (de: number, passos: number, des: number) => { const q = passos * clamp((frena - des) / (1 - des), 0, 1), p = Math.floor(q), f = q - p; return de - p - (q >= passos ? 0 : f > 0.35 ? (f - 0.35) / 0.65 : 0); };
    const xs = [gira(2, 2, 0.45), gira(1, 11, 0.12), gira(4, 24, 0)]; e.alarma.posaXifres(xs.map((v) => (((v % 10) + 10) % 10))); const ara = xs.map((v) => Math.ceil(v)).join(); if (t > GIREN && ara !== this.abans && t <= ACABEN + 0.1) so('canvi', 0.4, 1.7 + sin(t * 40) * 0.2, 17); this.abans = ara; this.un('zero', ACABEN, () => so('palanca', 0.5, 0.8, 17));
    this.veu.dura('aigua_bucle', t > this.dura - 0.8 ? 0 : 0.16); this.veu.dura('motor_bucle', t > CAU && t < this.dura - 0.8 ? 0.07 : 0, 0.6);
  }
  private abans = '';

  /** L'Iri ja marxava cap endins: la reixa cau darrere seu, hi torna corrent, la sacseja, i es queda mirant el rètol. */
  protected iri(): Gest {
    const t = this.t, x = corba(t, [[0, 15.95], [AVISA - 0.1, 14.95], [CAU + 0.5, 14.95], [CAU + 1.2, 15.82]]), g = (m: Partial<Gest>, cara: 1 | -1 = 1) => this.gest(x, TERRA + 0.02, cara, m), barrots: [number, number] = [16.14, TERRA + 0.6];
    if (t < AVISA) return g({}, -1);
    if (t < CAU) return g({ actua: { cap: [0.25, 0.5 * sin((t - AVISA) * 5)], E: [0.15, 0.6, 0.2], D: [0.15, 0.6, 0.2] } }, t < CAU - 0.35 ? -1 : 1);
    if (t < CAU + 0.45) return g({ mal: 'vista' });
    if (t < CAU + 1.25) return g({});
    if (t < SACSEJA + 0.95) return { ...g({ toca: barrots, ambdues: true, actua: { cap: [-0.1, 0], tronc: [0.14 * sin((t - SACSEJA) * 34) * (t > SACSEJA ? 1 : 0), 0] } }) };
    if (t < GIREN - 0.5) return g({ toca: barrots, actua: { cap: [0.1, 0.15 * sin(t * 1.7)] } });
    if (t < 15.1) return g({ toca: barrots, actua: { cap: [0.32, 0.1], tronc: [-0.05, 0] } });      // (mira com giren les xifres)
    return g({ actua: { cap: [t < 17.4 ? 0.3 : 0.1, t < 15.6 ? 0.1 : 0.8], E: [0.12, 0.4, 0.15], D: t < 17.5 ? [1.15, 0.55, 0.15] : [0.12, 0.4, 0.15] } });      // (i l'assenyala)
  }
  /** La Vet anava cap a l'escala: la reixa li cau al davant. */
  protected vet(): Gest {
    const t = this.t, x = corba(t, [[ESCALA - 1.5, 13.2], [ESCALA - 0.25, 13.95], [ESCALA + 0.02, 13.95], [ESCALA + 0.4, 13.72]]), g = (m: Partial<Gest>, cara: 1 | -1 = 1) => this.gest(x, PIS_V, cara, m);
    if (t < CAU) return g({}); if (t < ESCALA - 1.5) return g({ actua: { cap: [-0.25, 0.5 * sin(t * 1.3)], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });      // (ha sentit el cop)
    if (t < ESCALA) return g({});
    if (t < ESCALA + 0.35) return g({ mal: 'vista' });
    if (t < 15.6) return g({ actua: { cap: [0.4 - 0.45 * entre(t, 12.8, 13.6), 0.1], E: [-0.5, 1.75, 0.62, 1.15], D: [-0.5, 1.75, 0.62, 1.15], tronc: [0.06, 0] } });
    if (t < 17.6) return g({ actua: { cap: [-0.35, 0.25], E: [-0.5, 1.75, 0.62, 1.15], D: [-0.12, 0.42, 0.2, 0.5] } });      // (mira cap avall, d'on ve la veu)
    return g({ actua: { cap: [-0.1 + 0.12 * sin(t * 4), 0.35], E: [0.42, 1.62, 0.04, 1.25], D: [0.62, 1.5, 0.04, 1.25] } });      // (compta, de braços plegats)
  }
}
