/**
 * L'inici: de vespre, abans de tot. Al peu de la presa, el rètol de la Kessel: «Dies sense incidents: 214». L'Iri arriba pel rierol, s'hi
 * atura i el llegeix. A dalt, al moll, la Vet: «Fins avui.», i entra per la porta de la caseta. A baix, l'Iri aixeca la reixa de la
 * claveguera, que acaba de pujar sola, i s'hi fica. De lluny, la presa sencera, quieta, i el rètol encara a 214. (Al capítol 1, tot això cau.)
 */
import { Acte, clamp, corba, entre, type Eines } from './acte.ts';
import { terra } from './moll.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const ATURA = 4.0, LLEGEIX = [4.6, 6.6], AMUNT = 7.0, VET_VA = 10.0, AVALL = 12.4, REIXA = 14.4, AIXECA = 15.5, OBERTA = 16.5, DINS = 17.2, LLUNY = 19.0, FI = 24;
const TERRA = 1.2, RETOL = 18.15, BARRA = 16.45, ZI = -0.45, ZV = -0.05, ZD = -0.95, TANCADA = TERRA + 0.63, OBRE = 1.12, PUJA = 0.5;
const { sin, max } = Math;
/** On és l'Iri mentre arriba: ve de la vall, cada cop més a poc a poc. El rierol, que gira cap al fons, el salta entre SALTA[0] i SALTA[1]. */
const SALTA = [20.5, 19.7], arriba = (t: number) => 22.6 + (RETOL - 22.6) * (1 - (1 - t / ATURA) ** 2), quan = (x: number) => ATURA * (1 - Math.sqrt(1 - (22.6 - x) / (22.6 - RETOL)));

/** Els camins: [segon, x] de l'Iri; [segon, x, z] de la Vet, del moll fins a dins de la caseta. */
const IRI: [number, number][] = [[ATURA, RETOL], [AVALL + 0.3, RETOL], [REIXA - 0.1, BARRA], [OBERTA, BARRA], [DINS + 1.8, 15.0]];
const VET: [number, number, number][] = [[VET_VA, 11.35, ZV], [VET_VA + 1.4, 12.68, ZV], [VET_VA + 1.9, 12.8, ZD], [VET_VA + 2.6, 13.4, ZD]];

export class Inici extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[LLEGEIX[0], LLEGEIX[1]], [8.6, 9.8]];
  protected get fondaria(): [number, number] { return [ZI, corba(this.t, VET, 2)]; }

  constructor(e: Eines) { super(e); }

  protected munta(): void { const { e } = this; e.alarma.grup.visible = true; e.alarma.posaXifres([2, 1, 4]); e.alarma.llums(1, Array(6).fill(0)); }
  protected desmunta(): void { const { e } = this; e.alarma.grup.visible = false; }

  /** A baix, de cara al rètol; a dalt, des de l'esquerra, que és on la caseta té la porta; i de lluny, com a la portada. */
  ull(): number { return corba(this.t, [[0, 0], [AMUNT, 0], [AMUNT + 1.4, 0.8], [AVALL, 0.8], [AVALL + 1.4, -0.2], [LLUNY, -0.2], [FI, 1]]); }
  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 18.6, 2.9, 5.6], [ATURA + 0.6, 18.0, 2.9, 4.9], [AMUNT, 17.9, 2.9, 4.8], [AMUNT + 1.4, 12.0, 8.6, 5.6], [AVALL, 12.3, 8.7, 5.6], [AVALL + 1.4, 16.9, 2.4, 4.3], [DINS + 0.6, 16.2, 2.3, 4.1], [LLUNY + 2.5, 9.8, 6.5, 13], [FI, 9.8, 6.5, 13]];
    return [corba(t, ps, 1), corba(t, ps, 2), corba(t, ps, 3)];
  }

  protected fa(): void {
    const { t, e } = this, so = this.veu.so, un = this.un.bind(this);
    // --- La reixa: tancada; l'Iri l'aixeca fins a mitja alçada i, d'allà, puja sola (el contrapès) ---
    const m = ma(t), sola = clamp((t - AIXECA) / (OBERTA - AIXECA), 0, 1) ** 0.7 * (OBRE - PUJA);
    e.reixa.position.y = TANCADA + m + sola + (t > OBERTA ? 0.03 * max(0, sin((t - OBERTA) * 14)) * Math.exp(-(t - OBERTA) * 5) : 0);
    // --- El que se sent ---
    this.veu.dura('aigua_bucle', t > FI - 0.8 ? 0 : 0.1, 0.9); this.veu.dura('arrossega_metall_bucle', t > REIXA + 0.3 && t < OBERTA ? 0.3 : 0, 0.8);
    un('agafa', REIXA + 0.2, () => so('cop_metall', 0.3, 1.1, 16)); un('contrapes', AIXECA, () => so('roda', 0.35, 0.9, 16)); un('oberta', OBERTA, () => { so('reixa', 0.5, 1.1, 16); so('cop_metall', 0.4, 0.8, 16); });
    un('salt', quan(SALTA[0]), () => so('salt', 0.3, 1.1, 18)); un('cau', quan(SALTA[1]), () => so('terra', 0.35, 1, 18));
    un('porta', VET_VA + 2.3, () => so('palanca', 0.2, 1.3, 13));
    un('passos', 0, () => { e.iri.trepitja = (k) => so(`pas_pedra_${Math.floor(Math.random() * 4)}`, 0.1 + k * 0.1, 1, 17); e.vet.trepitja = (k) => so(`pas_${corba(this.t, VET, 1) < 12.55 ? 'ferro' : 'pedra'}_${Math.floor(Math.random() * 4)}`, 0.1 + k * 0.1, 1, 12); });
    // (dins de la caseta, la Vet ja no es veu)
    e.vet.grup.visible = corba(t, VET, 1) < 13.05;
  }

  /** L'Iri: arriba, s'atura d'esquena i llegeix el rètol; va a la reixa, l'aixeca amb totes dues mans, i entra. */
  protected iri(): Gest {
    const t = this.t, x = t < ATURA ? arriba(t) : corba(t, IRI), k = clamp((SALTA[0] - x) / (SALTA[0] - SALTA[1]), 0, 1), salta = k > 0 && k < 1;
    const g = (m: Partial<Gest>) => this.gest(x, TERRA + 0.02 + 0.3 * sin(Math.PI * k), -1, { terra: !salta, vy: salta ? (k < 0.5 ? 2 : -2) : 0, ...m });
    if (t < ATURA - 0.2) return g({ actua: null });      // (arriba, i salta el rierol d'una gambada)
    if (t < AVALL + 0.3) return g({ rumb: Math.PI * 0.82, actua: { cap: [0.35, 0], E: [0.12, 0.4, 0.15], D: [0.12, 0.4, 0.15] } });      // (d'esquena, mirant el rètol)
    if (t < REIXA) return g({ actua: null });
    if (t < AIXECA + 0.3) return g({ toca: [16.25, TERRA + 0.23 + ma(t)], ambdues: true, actua: { cap: [0.2, 0], tronc: [0.08, 0] } });
    if (t < OBERTA + 0.2) return g({ actua: { cap: [0.45, 0], E: [0.12, 0.4, 0.15], D: [0.12, 0.4, 0.15] } });      // (la mira com puja)
    return g({ actua: null });
  }
  /** La Vet: al moll, mirant avall; diu «Fins avui.» i va cap a la caseta. */
  protected vet(): Gest {
    const t = this.t, x = corba(t, VET, 1), g = (m: Partial<Gest>, cara: 1 | -1 = 1) => this.gest(x, terra(x), cara, m);
    if (t < VET_VA) return g({ actua: { cap: [-0.35, t > 8.4 ? 0 : 0.15 * sin(t * 0.5)], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });
    return g({ actua: null });
  }
}

/** Quant ha pujat la reixa per les mans de l'Iri. */
const ma = (t: number) => entre(t, REIXA + 0.3, AIXECA) * PUJA;
