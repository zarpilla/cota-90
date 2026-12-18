/**
 * La prova de la persona (la fa córrer eines/prova.ts, dins de Chrome): l'Iri i la Vet fan una colla de moviments, sempre els
 * mateixos i amb el mateix atzar, i se n'apunta com té cada os de tant en tant. Si un canvi al mòdul comú (src/comu.ts) en mou
 * algun, la prova ho diu. No dibuixa res: només calcula.
 */
import * as THREE from 'three';
import { Persona, type Gest } from '../../src/comu.ts';

const FPS = 60, CADA = 10;
const quieta: Gest = { x: 0, y: 0, z: 0, cara: 1, terra: true, vy: 0, empeny: false, girat: false, mal: '', mira: null, toca: null, prepara: false, pes: 1, puja: null, vora: null, rumb: null, espera: false };
/** Cada moviment: quants segons dura i el gest de cada moment (`t`, en segons). */
const MOVIMENTS: [nom: string, segons: number, gest: (t: number) => Partial<Gest>][] = [
  ['quieta', 1, () => ({})],
  ['camina', 2, (t) => ({ x: 1.2 * t })],
  ['corre', 2, (t) => ({ x: 2.6 * t })],
  ['gira', 1.5, (t) => (t < 0.6 ? { x: 2 * t } : { x: 1.2 - 2 * (t - 0.6), cara: -1 })],
  ['empeny', 2, (t) => ({ empeny: true, x: t < 0.3 ? 0 : 1.6 * (t - 0.3) })],
  ['empeny pesat', 1.5, (t) => ({ empeny: true, pes: 2.5, x: 0.6 * t })],
  ['prepara i salta', 1.4, (t) => (t < 0.3 ? { prepara: true } : (() => { const u = t - 0.3, y = Math.max(0, 7 * u - 16 * u * u); return { x: 1.5 * u, y, vy: 7 - 32 * u, terra: u > 0.1 && y === 0 }; })())],
  ['cau', 1.2, (t) => (t < 0.7 ? { terra: false, y: 3 - 6 * t * t, vy: -12 * t } : { y: 0.06, mal: t < 0.9 ? 'caiguda' : '' })],
  ['enfila', 1, (t) => ({ terra: false, puja: { k: Math.min(1, t / 0.8), x: 0.35, y: 1, alt: 1 }, y: Math.min(1, t * 1.2), x: Math.min(0.5, t * 0.6) })],
  ['penja', 2, (t) => ({ terra: false, penja: 1.9, x: t < 0.5 ? 0 : 0.8 * (t - 0.5) })],
  ['vora', 3, () => ({ vora: { s: 1, d: 0.08 } })],
  ['toca', 1.2, () => ({ toca: [0.45, 0.9], mira: [0.45, 0.9] })],
  ['volant', 1, () => ({ toca: [0.4, 1.1], ambdues: true })],
  ['agenollada', 1.5, (t) => ({ ajupida: t < 0.8 ? 'escala' : 'ma' })],
  ['agafa', 1, (t) => ({ terra: false, y: 0.5 * t, agafa: { x: 0.3, y: 1.6, k: Math.min(1, t * 2), estira: Math.min(1, t), tira: true } })],
  ['ofega', 1, () => ({ mal: 'aigua', terra: false, vy: 0 })],
  ['la veuen', 1, () => ({ mal: 'vista' })],
  ['porta', 1.2, (t) => ({ rumb: Math.PI, z: -t })],
  ['fusible', 1.5, (t) => ({ fusible: true, x: 1.4 * t })],
  ['escala de mà', 2.5, (t) => ({ terra: false, rumb: Math.PI, escala: t < 2 ? 4 * t : 8 })],      // (l'Orbital Aqua)
  ['escena', 1, () => ({ actua: { E: [0.6, 1.1, 0.2], D: [-0.2, 0.4, 0.1], cap: [0.2, 0.4], tronc: [0.1, 0] } })],
  ['espera', 70, () => ({ espera: true })],                 // (fa gestos a l'atzar, i s'asseu)
];

const atzar = (llavor: number) => { let l = llavor; return () => { l = (l * 1664525 + 1013904223) % 4294967296; return l / 4294967296; }; };
const q = new THREE.Quaternion(), arrodoneix = (v: number) => Math.round(v * 1000) / 1000;
async function prova(qui: string): Promise<Record<string, number[][]>> {
  const r: Record<string, number[][]> = {};
  for (const [nom, segons, gest] of MOVIMENTS) {      // (cada moviment, amb una persona nova: no n'hi passa res d'un a l'altre)
    const p = await Persona.carrega(qui), ossos: THREE.Object3D[] = []; p.grup.traverse((o) => { if (o instanceof THREE.Bone) ossos.push(o); });
    Math.random = atzar([...nom].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1e6, 7));      // (l'atzar va amb el nom: afegir un moviment no en canvia cap altre)
    const g = (t: number): Gest => ({ ...quieta, ...gest(t) }); p.teletransporta(g(0)); r[nom] = [];
    for (let f = 0; f <= segons * FPS; f++) {
      p.anima(g(f / FPS), 1 / FPS);
      if (f % CADA) continue;
      p.grup.updateMatrixWorld(true); const fila: number[] = [];
      for (const o of [p.grup, ...ossos]) { o.getWorldQuaternion(q); const k = q.w < 0 ? -1 : 1; fila.push(q.x * k, q.y * k, q.z * k, q.w * k); }      // (q i -q són el mateix gir: sempre amb w positiva)
      const m = ossos[0].getWorldPosition(new THREE.Vector3()); fila.push(m.x, m.y, m.z);
      r[nom].push(fila.map(arrodoneix));
    }
  }
  return r;
}
const sortida = document.getElementById('resultat')!;
try { const r = { iri: await prova('iri'), vet: await prova('vet') }; sortida.textContent = JSON.stringify(r); }
catch (e) { sortida.textContent = 'ERROR ' + String((e as Error).stack ?? e); }
