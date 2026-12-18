/**
 * El final: es fa de dia. Totes tres, al moll, miren com el pantà es buida: surten les teulades, els carrers, la plaça i, al mig, l'Eruga
 * encallada on la Juana havia fet que s'encallés. La Cantimplora s'acosta al moll; hi pugen (l'Iri, l'última, encara s'hi gira un moment) i se
 * n'enlaira per sobre de la presa. La càmera la segueix i baixa fins al rètol de la Kessel, al peu de la presa: «Dies sense incidents: 000».
 * Amb el dia, el llum del rètol s'apaga. «Mireu. La plaça.» «Anem.»
 */
import * as THREE from 'three';
import { Eruga } from './eruga.ts';
import { Acte, corba, entre, type Eines } from './acte.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const BUIDA = [0.8, 8.6], ACOSTA = 11.2, ATERRA = 13.0, PUGEN = 14.8, ENLAIRA = 18.8, RETOL = 23.0, APAGA = 25.0, FI = 27.5;
const PIS = 7.27, VORA = 10.15, PLE = 3.4, BUIT = -0.3, ZI = 0.35, ZV = -0.05, ZJ = -0.4;
const { sin, max, min } = Math;

/** El camí de cadascuna, [segon, x], fins a la porta de la Cantimplora. */
const VET: [number, number][] = [[PUGEN, 10.75], [PUGEN + 0.9, VORA - 0.05]];
const JUANA: [number, number][] = [[PUGEN + 0.4, 11.35], [PUGEN + 2.4, VORA - 0.05]];
const IRI: [number, number][] = [[PUGEN + 1.0, 11.95], [PUGEN + 2.1, 10.65], [PUGEN + 3.3, 10.65], [PUGEN + 3.9, VORA - 0.05]];
/** On és la Cantimplora: [segon, x, y, gir, z]. S'arrima al moll; per marxar, primer puja ben amunt (els focus de la corona fan fins a y ≈ 11) i després passa per sobre de la presa, cap a la vall. */
const NAU: [number, number, number, number, number][] = [[0, 7.7, 8.9, 0, -1.6], [ACOSTA, 7.7, 8.9, 0, -1.6], [ATERRA, 8.35, 8.72, 0, -1.6], [ENLAIRA, 8.35, 8.72, 0, -1.6], [ENLAIRA + 1.6, 8.4, 11.2, 0.04, -1.6], [ENLAIRA + 3.2, 11.5, 13.6, -0.08, -3], [RETOL + 0.4, 16.5, 12.6, -0.1, -14], [FI, 22, 9.6, -0.06, -45]];

export class Alba extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[8.9, 10.7], [PUGEN - 1.3, PUGEN - 0.1]]; protected fondaria: [number, number] = [ZI, ZV];
  private g = new THREE.Group(); private eruga: Eruga;

  constructor(e: Eines) {
    super(e); this.eruga = new Eruga(e.ferro, e.taca); this.g.add(this.eruga.grup); this.g.visible = false; e.escena.add(this.g);
  }

  protected munta(): void {
    const { e } = this, j = e.juana, D = this.eruga; this.g.visible = e.alarma.grup.visible = true; e.alarma.posaXifres([0, 0, 0]); e.soterrani.mostra(true);      // (buit, es veu el tall de terra, i el celler)
    // (l'Eruga, com va quedar: de morro dins el fang, apagada)
    D.posa(1.0, 0.16 - 0.87, -0.15); D.grup.rotation.set(0, 0, -0.2); D.mou(-0.05, 0, 0, 0.45);
    e.escena.add(j.grup); j.grup.visible = true; j.sona = j.calla = () => {}; j.trepitja = (k) => this.veu.so(`pas_ferro_${Math.floor(Math.random() * 4)}`, 0.08 + k * 0.08, 0.95, 11); j.teletransporta(this.juana());
  }
  protected desmunta(): void { const { e } = this; this.g.visible = e.alarma.grup.visible = false; e.hora(null); e.nau(null); e.nivell(null); e.finestra(null); e.juana.grup.removeFromParent(); e.soterrani.mostra(false); }

  /** De lluny, gairebé de cara; al moll, una mica des de l'esquerra; al rètol, de cara. */
  ull(): number { return corba(this.t, [[0, 0.6], [10.6, 0.6], [12.4, 0.25], [ENLAIRA, 0.25], [RETOL, 0]]); }
  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 3.8, 3.6, 15.2], [BUIDA[1], 4.4, 3.0, 14.6], [10.6, 4.6, 3.0, 14.4], [12.4, 10.5, 7.95, 6.4], [ENLAIRA, 10.2, 8.1, 6.8], [ENLAIRA + 2.6, 13.0, 11.3, 11.6], [ENLAIRA + 3.8, 15.0, 11.4, 12.6], [RETOL + 1.2, 17.6, 3.6, 5.6], [FI, 17.7, 3.4, 5.0]];
    return [corba(t, ps, 1), corba(t, ps, 2), corba(t, ps, 3)];
  }

  protected fa(dt: number): void {
    const { t, e } = this, so = this.veu.so, un = this.un.bind(this);
    // --- Es fa de dia, i el pantà es buida ---
    e.hora(corba(t, [[0, 5.8], [FI, 7.4]])); const b = entre(t, BUIDA[0], BUIDA[1]); e.nivell(PLE - (PLE - BUIT) * b); e.finestra(0);
    // --- La Cantimplora ---
    const vola = t > ENLAIRA, tremola = t > ACOSTA && !vola ? 0.02 * sin(t * 1.7) : 0;
    e.nau([corba(t, NAU, 1), corba(t, NAU, 2) + (t < ACOSTA ? 0.08 * sin(t * 0.9) : t < ATERRA ? 0 : tremola * 0.5), corba(t, NAU, 3) + tremola * 0.5, corba(t, NAU, 4)]);
    // --- El rètol: a zero; quan es fa de dia, el llum s'apaga ---
    const ap = t - APAGA, retol = ap < 0 ? 1 : ap < 0.5 ? (sin(ap * 60) > 0 ? 0.6 : 0.1) : 0; e.alarma.llums(retol, Array(6).fill(0));
    // --- El que se sent ---
    this.veu.dura('aigua_bucle', t < BUIDA[1] + 1 ? 0.18 + 0.3 * entre(t, BUIDA[0], BUIDA[0] + 1.5) * (1 - entre(t, BUIDA[1] - 2, BUIDA[1] + 1)) : 0.04, 0.6 + 0.3 * b);
    this.veu.dura('motor_bucle', t > ACOSTA - 0.5 && t < RETOL + 1 ? (vola ? 0.28 * max(0, 1 - (t - ENLAIRA - 2) / 3) + 0.1 : 0.12) : 0, vola ? 1.1 + 0.2 * min(1, t - ENLAIRA) : 0.9);
    un('buida', BUIDA[0], () => so('gravetat', 0.5, 0.6)); un('aterra', ATERRA, () => so('cop_metall', 0.35, 0.7, 10)); un('porta', PUGEN - 0.3, () => so('palanca', 0.3, 1.2, 10));
    un('tanca', PUGEN + 4.3, () => so('reixa', 0.4, 1.3, 10)); un('enlaira', ENLAIRA, () => so('vapor', 0.35, 0.8, 10)); un('apaga', APAGA, () => so('brunzit', 0.2, 0.5, 16));
    un('passos', 0, () => { for (const q of [e.iri, e.vet]) q.trepitja = (k) => so(`pas_ferro_${Math.floor(Math.random() * 4)}`, 0.1 + k * 0.1, 1, 11); });
    // --- La Juana; i, quan entren a la Cantimplora, ja no es veuen ---
    const j = e.juana; j.anima(this.juana(), dt); j.grup.position.z = ZJ;
    j.grup.visible = corba(t, JUANA) > VORA; e.vet.grup.visible = corba(t, VET) > VORA; e.iri.grup.visible = corba(t, IRI) > VORA;
  }

  /** Mentre el pantà es buida, totes tres miren avall. La Juana assenyala la plaça; i, quan l'Iri diu «Anem», van cap a la Cantimplora. */
  private qui(c: [number, number][], m: Partial<Gest>): Gest { const t = this.t; return this.gest(corba(t, c), PIS, -1, t < c[0][0] ? m : { actua: null }); }
  private juana(): Gest {
    const t = this.t, mira = { cap: [-0.45, 0] as [number, number], E: [0.42, 1.62, 0.04, 1.25] as [number, number, number, number], D: [0.62, 1.5, 0.04, 1.25] as [number, number, number, number] };
    return this.qui(JUANA, { actua: t > 8.8 && t < 10.9 ? { cap: [-0.3, 0], E: mira.E, D: [1.15, 0.1, 0.05] } : mira });      // (assenyala la plaça)
  }
  protected vet(): Gest { const t = this.t; return this.qui(VET, { actua: { cap: [t < 9.6 ? -0.5 : -0.35, t > 9.6 && t < 12 ? -0.4 : 0], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } }); }
  protected iri(): Gest {
    const t = this.t; if (t > IRI[1][0] && t < IRI[2][0]) return this.gest(IRI[1][1], PIS, -1, { actua: { cap: [-0.6, 0], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });      // (una última mirada, avall)
    return this.qui(IRI, { actua: { cap: [t < 12.5 ? -0.5 : 0.1, t > 12.5 ? 0.9 : 0], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });
  }
}
