/**
 * El que tenen en comú les escenes noves, les que passen entre capítols (src/reixes.ts, src/cop.ts): un rellotge, coses que passen en un
 * moment concret, les frases, i l'Iri i la Vet fent el que els toca. Cada escena diu on és la càmera i què fa cadascuna a cada segon.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Gest, Persona } from './persona.ts';
import type { Alarma } from './alarma.ts';
import type { Soterrani } from './soterrani.ts';

export type Std = THREE.MeshStandardMaterial;
/** El que una escena pot demanar a fora: sons, sons que duren i la frase que es llegeix (o cap). */
export interface Veu { so: (nom: string, vol: number, to?: number, x?: number) => void; dura: (nom: string, vol: number, to?: number) => void; diu: (n: number | null) => void }
/** La sala de les màquines de la portada: el carro que dibuixa, el paper, els llumets i el llum del sostre. Quieta, la porta una escena. */
export interface Sala { quieta: boolean; carro: THREE.Mesh; paper: THREE.Mesh; leds: Std[]; tub: Std; llum: THREE.PointLight }
export interface Eines {
  escena: THREE.Scene; presa: THREE.Mesh; extrudeix: (pts: number[][], forats: number[][][], d: number, m: THREE.Material | THREE.Material[], z: number) => THREE.Mesh;
  tall: Std; formigo: Std; ferro: Std; pedra: Std; taca: THREE.Texture; iri: Persona; vet: Persona; tub: Std; llumGaleria: THREE.PointLight; contorn: number[][][]; rierol: { value: number }; reixa: THREE.Group; alarma: Alarma; sala: Sala;
  sol: THREE.Mesh; sec: THREE.Vector3; soterrani: Soterrani;      // (el terra del poble, tallat; on l'aigua no tenyeix el tall; i el que hi ha a sota)
  morse: (si: boolean) => void; finestra: (k: number | null) => void; nivell: (n: number | null) => void; juana: Persona; hora: (h: number | null) => void; nau: (on: [x: number, y: number, gir: number, z: number] | null) => void;      // (i el nivell de l'aigua: null, plena)      // (la finestra de la Juana: que faci senyals, o quanta llum fa)
}
export const entre = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
/** Un valor que passa per uns quants punts [segon, valor], suau entre l'un i l'altre. */
export const corba = (t: number, ps: [number, ...number[]][], i = 1): number => { let a = ps[0]; for (const b of ps) { if (t < b[0]) return a === b ? b[i] : a[i] + (b[i] - a[i]) * entre(t, a[0], b[0]); a = b; } return a[i]; };
export const atzar = (l: number) => () => { l = (l * 1664525 + 1013904223) % 4294967296; return l / 4294967296; };

/** Les peces que no es mouen, d'un mateix material i que fan (o no) ombra, en una sola malla: així es dibuixen d'un cop. `fora`, el que es mou. */
export function ajunta(g: THREE.Object3D, fora: THREE.Object3D[]): void {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), grups = new Map<string, THREE.Mesh[]>();
  g.traverse((o) => { if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !(o.material instanceof THREE.MeshStandardMaterial) || o.material.transparent) return; for (let q: THREE.Object3D | null = o; q && q !== g; q = q.parent) if (fora.includes(q)) return; const k = `${o.material.uuid}|${o.castShadow}`; grups.set(k, [...(grups.get(k) ?? []), o]); });
  for (const os of grups.values()) {
    if (os.length < 2) continue;
    const gs = os.map((o) => { const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(inv.clone().multiply(o.matrixWorld)); q.clearGroups(); for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; });
    const j = new THREE.Mesh(mergeGeometries(gs), os[0].material); j.castShadow = os[0].castShadow; j.receiveShadow = true; for (const o of os) { o.removeFromParent(); o.geometry.dispose(); } for (const q of gs) q.dispose(); g.add(j);
  }
}

export abstract class Acte {
  t = 0; abstract readonly dura: number; protected abstract frases: [de: number, a: number][];
  protected veu!: Veu; protected viva = false; protected quiet = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.15 : 1;
  private frase: number | null = null; private fets = new Set<string>(); private llum: { tub: number; galeria: number; cTub: THREE.Color; cGaleria: THREE.Color };
  constructor(protected e: Eines) { this.llum = { tub: e.tub.emissiveIntensity, galeria: e.llumGaleria.intensity, cTub: e.tub.emissive.clone(), cGaleria: e.llumGaleria.color.clone() }; }

  /** On mira la càmera: [x, y, quantes caselles d'alçada]. */
  abstract camera(): [number, number, number];
  /** Quant se separa l'ull cap a l'esquerra: 1, com a la portada; 0, de cara. */
  ull(): number { return -0.3; }
  protected abstract munta(): void; protected abstract desmunta(): void; protected abstract fa(dt: number): void;
  protected abstract iri(): Gest; protected abstract vet(): Gest; protected abstract fondaria: [iri: number, vet: number];

  entra(veu: Veu): void {
    const { e } = this; this.veu = veu; this.t = 0; this.viva = true; this.frase = null; this.fets.clear(); e.tub.emissive.set('#ffd9a0'); e.llumGaleria.color.set('#f0b068'); this.munta();
    for (const [p, gest, x] of [[e.iri, this.iri(), 14], [e.vet, this.vet(), 12]] as const) { e.escena.add(p.grup); p.grup.visible = true; p.trepitja = (q) => this.veu.so(`pas_pedra_${Math.floor(Math.random() * 4)}`, 0.1 + q * 0.1, 1, x); p.sona = p.calla = () => {}; p.teletransporta(gest); }
    this.pas(0);
  }
  surt(): void {
    if (!this.viva) return; const { e, llum } = this; this.viva = false; this.desmunta(); for (const q of [e.iri, e.vet, e.juana]) { q.grup.removeFromParent(); q.grup.visible = true; }      // (són les mateixes persones que a les sales: si l'escena les amagava, que no s'hi quedin)
    e.tub.emissiveIntensity = llum.tub; e.llumGaleria.intensity = llum.galeria; e.tub.emissive.copy(llum.cTub); e.llumGaleria.color.copy(llum.cGaleria); this.veu.diu(null);
  }
  pas(dt: number): void {
    const t = (this.t += dt), { e } = this; this.fa(dt);
    e.iri.anima(this.iri(), dt); e.iri.grup.position.z = this.fondaria[0]; e.vet.anima(this.vet(), dt); e.vet.grup.position.z = this.fondaria[1];
    const f = this.frases.findIndex(([a, b]) => t >= a && t < b), ara = f < 0 ? null : f; if (ara !== this.frase) { this.frase = ara; this.veu.diu(ara); }
  }
  /** Una cosa que passa un sol cop, en arribar a aquest segon. */
  protected un(nom: string, quan: number, fa: () => void): void { if (this.t >= quan && !this.fets.has(nom)) { this.fets.add(nom); if (this.t - quan < 0.5) fa(); } }
  protected gest(x: number, y: number, cara: 1 | -1, mes: Partial<Gest>): Gest { return { x, y, z: 0, cara, terra: true, vy: 0, empeny: false, girat: false, mal: '', mira: null, toca: null, prepara: false, pes: 1, puja: null, vora: null, rumb: null, espera: false, actua: null, ...mes }; }
}
