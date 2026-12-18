/**
 * Del capítol 6 al 7: per primer cop, juntes. Aixequen la persiana de la caseta de la corona (la que va baixar la Kessel al principi),
 * surten a la nit, baixen al moll i s'ho miren: l'aigua, les muntanyes, el rètol a zero. Podrien marxar. Allà a baix, sota l'aigua, la
 * finestra de la Juana fa una pampallugua. S'ho pensen, fan mitja volta, tornen a entrar i abaixen la persiana des de dins.
 */
import * as THREE from 'three';
import { Acte, ajunta, clamp, corba, entre, type Eines } from './acte.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const OBRE = 0.8, OBERTA = 2.1, SURT = 2.3, MOLL = 6.8, PAMPALLUGA = 9.0, TORNA = 13.8, DINS_I = 17.4, DINS_V = 18.0, TANCA = 18.6, FI = 21;
const PORTA = [12.97, 9.4, -0.95], CORONA = 8.12, ESCALA = [12.0, 12.55], PIS_MOLL = 7.27, ZI = 0.35, ZV = -0.05, ZD = -0.95;
const { sin, max } = Math;

/** A quina alçada trepitja, segons on és: la corona, l'escaleta o el moll. */
export const terra = (x: number) => (x >= ESCALA[1] ? CORONA : x <= ESCALA[0] ? PIS_MOLL : PIS_MOLL + ((x - ESCALA[0]) / (ESCALA[1] - ESCALA[0])) * (CORONA - PIS_MOLL));

/** El camí de cadascuna: [segon, x, z]. `d`, quant va darrere de l'altra. */
function cami(d: number, x1: number, z1: number): [number, number, number][] {
  return [[SURT + d, 13.4, ZD], [SURT + d + 0.75, 12.8, ZD], [SURT + d + 1.25, 12.68, z1], [MOLL + d * 0.6, x1, z1], [TORNA + d, x1, z1], [16.3 + d, 12.68, z1], [16.8 + d, 12.8, ZD], [DINS_I + d, 13.45, ZD]];
}
const IRI = cami(0, 10.85, ZI), VET = cami(0.6, 11.45, ZV);
const on = (c: [number, number, number][], t: number): [number, number] => [corba(t, c, 1), corba(t, c, 2)];

export class Moll extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[10.2, 11.8], [12.2, 13.5]];
  protected get fondaria(): [number, number] { return [on(IRI, this.t)[1], on(VET, this.t)[1]]; }
  private g = new THREE.Group(); private persiana: THREE.Mesh;

  constructor(e: Eines) {
    super(e); const g = this.g, fosc = new THREE.MeshStandardMaterial({ color: '#1c2224', roughness: 0.7, metalness: 0.5 });
    this.persiana = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.8).translate(0, -0.65, 0), e.ferro); this.persiana.position.set(PORTA[0] - 0.01, PORTA[1], PORTA[2]); this.persiana.castShadow = true; g.add(this.persiana);
    for (let k = 0; k < 6; k++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.8), fosc); o.position.set(-0.04, -0.15 - k * 0.2, 0); this.persiana.add(o); }
    ajunta(this.persiana, []); g.visible = false; e.escena.add(g);
  }

  protected munta(): void { const { e } = this; this.g.visible = e.alarma.grup.visible = true; e.alarma.posaXifres([0, 0, 0]); e.alarma.llums(1, Array(6).fill(0)); }
  protected desmunta(): void { const { e } = this; this.g.visible = e.alarma.grup.visible = false; e.finestra(null); }
  /** A la corona es mira des de l'esquerra, que és on la caseta té la porta; de lluny, gairebé de cara. */
  ull(): number { return corba(this.t, [[0, 1], [3.6, 1], [6.5, 0.25], [12.8, 0.25], [15.8, 1]]); }

  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 13.1, 8.95, 3.6], [SURT + 0.8, 12.9, 8.85, 3.8], [SURT + 2.2, 12.2, 8.4, 4.6], [MOLL - 0.3, 10.4, 4.75, 8.6], [TORNA - 0.2, 10.4, 4.75, 8.6], [16.2, 12.4, 8.6, 4.6], [FI, 12.95, 8.85, 3.8]];
    return [corba(t, ps, 1), corba(t, ps, 2), corba(t, ps, 3)];
  }

  protected fa(): void {
    const { t, e } = this, so = this.veu.so, un = this.un.bind(this);
    // --- La persiana: algú l'empeny des de dins i puja; al final, la tornen a abaixar ---
    const sacseja = t > 0.25 && t < OBRE ? 0.04 * Math.abs(sin(t * 38)) : 0, puja = entre(t, OBRE, OBERTA), baixa = clamp((t - TANCA) / 0.55, 0, 1) ** 1.6;
    this.persiana.scale.y = max(0.02, 1 - puja * (1 - baixa) - sacseja); this.persiana.position.x = PORTA[0] - 0.01 + (t < OBRE ? 0.01 * sin(t * 50) : 0);
    // --- La finestra: encesa, fixa; i una sola pampallugua, quan elles miren avall ---
    const p = t - PAMPALLUGA; e.finestra(p > 0 && (p < 0.22 || (p > 0.42 && p < 0.62)) ? 0.05 : 1);
    // --- El que se sent ---
    this.veu.dura('aigua_bucle', t > FI - 0.8 ? 0 : 0.14, 0.8); this.veu.dura('arrossega_metall_bucle', t > OBRE && t < OBERTA ? 0.3 : t > TANCA && t < TANCA + 0.5 ? 0.3 : 0, 1.0);
    for (let k = 0; k < 3; k++) un(`empeny${k}`, 0.3 + k * 0.17, () => so('cop_metall', 0.35, 1.2 + k * 0.05, 13));
    un('obre', OBERTA, () => so('palanca', 0.35, 1.1, 13)); un('tanca', TANCA + 0.5, () => { so('reixa', 0.8, 0.95, 13); so('cop_metall', 0.6, 0.8, 13); });
    un('passos', 0, () => { for (const [q, c] of [[e.iri, IRI], [e.vet, VET]] as const) q.trepitja = (k) => so(`pas_${on(c, this.t)[0] < ESCALA[1] ? 'ferro' : 'pedra'}_${Math.floor(Math.random() * 4)}`, 0.1 + k * 0.1, 1, 12); });
    // (dins de la caseta, no es veuen)
    e.iri.grup.visible = t > SURT + 0.15 && t < DINS_I - 0.05; e.vet.grup.visible = t > SURT + 0.75 && t < DINS_V - 0.05;
  }

  /** Les dues fan el mateix camí; al moll miren avall, i quan la finestra parpelleja, l'Iri se'n gira la primera. */
  private qui(c: [number, number, number][], jo: 'iri' | 'vet'): Gest {
    const t = this.t, [x] = on(c, t), d = jo === 'vet' ? 0.6 : 0, va = t < TORNA + d ? -1 : 1, g = (m: Partial<Gest>, cara: 1 | -1 = va) => this.gest(x, terra(x), cara, m);
    if (t < MOLL + d * 0.6 + 0.2) return g({ actua: null });
    if (t < PAMPALLUGA) return g({ actua: { cap: [-0.3 + 0.1 * sin(t * 0.7 + d), 0.2 * sin(t * 0.4 + d * 3)], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });      // (s'ho miren: l'aigua, les muntanyes)
    if (t < 10.0) return g({ actua: { cap: [-0.6, 0], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15], tronc: [0.08, 0] } });      // (la finestra, a sota)
    if (t < TORNA + d) return g({ actua: jo === 'vet' ? { cap: [t < 12 ? -0.4 : 0.05, t < 12 ? 0 : 1.1], E: [0.42, 1.62, 0.04, 1.25], D: [0.62, 1.5, 0.04, 1.25] } : { cap: [-0.45, t < 12.1 ? 0 : -1.0], E: [-0.12, 0.42, 0.2, 0.5], D: [-0.12, 0.42, 0.2, 0.5] } });
    return g({ actua: null });
  }
  protected iri(): Gest { return this.qui(IRI, 'iri'); }
  protected vet(): Gest { return this.qui(VET, 'vet'); }
}
