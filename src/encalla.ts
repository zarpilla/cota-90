/**
 * Del capítol 8 al 9: totes tres al celler, per primer cop amb la Juana. L'aigua del pantà baixa. La Draga torna pel carrer, amb el
 * projector, i quan passa per on la Juana va falsejar els números, el terra cedeix: s'enfonsa de morro en el fang, les erugues giren
 * en va, el braç s'agita, el motor s'ofega i el llum s'apaga. «S'ha encallat.» «Al lloc on havia de ser.»
 */
import * as THREE from 'three';
import { Draga } from './draga.ts';
import { Acte, atzar, clamp, corba, entre, type Eines } from './acte.ts';
import { FONS } from './soterrani.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const VE = 2.0, ARRIBA = 7.4, CEDEIX = 7.6, ESTIRA = 9.0, OFEGA = 12.4, MARXEN = 19.2, FI = 21;
const XD = 1.0, YD = 0.16, ZD = -0.15, NIVELL = 6.55, BAIX = 4.6, ZJ = -0.4;
const { sin, exp, max, min, abs } = Math;

export class Encalla extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[15.0, 16.6], [17.0, 19.0]]; protected fondaria: [number, number] = [-0.8, -1.15];
  private g = new THREE.Group(); private draga: Draga; private gira = 0; private fang: { o: THREE.Sprite; x: number; d: number; v: number; s: number }[] = [];

  constructor(e: Eines) {
    super(e); const g = this.g, r = atzar(29);
    for (let i = 0; i < 24; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: e.taca, color: i % 3 ? '#7d7658' : '#a09878', transparent: true, opacity: 0, depthWrite: false })); o.renderOrder = 6; g.add(o); this.fang.push({ o, x: -1.9 + r() * 3.6, d: r() * 1.6, v: 0.6 + r() * 1.2, s: 1.0 + r() * 1.4 }); }
    this.draga = new Draga(e.ferro, e.taca); g.add(this.draga.grup); g.visible = false; e.escena.add(g);
  }

  protected munta(): void {
    const { e } = this, j = e.juana; this.gira = 0; this.g.visible = true; e.soterrani.mostra(true); this.draga.posa(-14, YD, ZD); this.draga.grup.rotation.set(0, 0, 0);
    e.escena.add(j.grup); j.grup.visible = true; j.trepitja = j.sona = j.calla = () => {}; j.teletransporta(this.juana());
  }
  protected desmunta(): void { const { e } = this; this.g.visible = false; e.soterrani.mostra(false); e.finestra(null); e.nivell(null); e.juana.grup.removeFromParent(); }

  ull(): number { return corba(this.t, [[0, 0.1], [VE + 2, 0.1], [ARRIBA, -0.3]]); }
  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 5.2, 2.4, 12.4], [VE + 2.6, 5.2, 2.4, 12.4], [ARRIBA - 0.6, 4.6, 0.9, 10.4], [CEDEIX + 1.2, 3.4, -0.1, 7.6], [OFEGA + 0.6, 3.6, -0.3, 7.4], [14.6, 6.0, -2.1, 5.1], [FI, 6.4, -2.15, 4.9]];
    const c = t - CEDEIX, s = (c > 0 && t < OFEGA ? 0.05 * exp(-c * 2) + 0.015 : 0) * this.quiet;
    return [corba(t, ps, 1) + sin(t * 61) * s, corba(t, ps, 2) + sin(t * 73 + 1) * s, corba(t, ps, 3)];
  }

  protected fa(dt: number): void {
    const { t, e } = this, so = this.veu.so, un = this.un.bind(this), c = t - CEDEIX, D = this.draga, viva = t < OFEGA;
    // --- L'aigua se'n va, a poc a poc ---
    e.nivell(NIVELL - (NIVELL - BAIX) * entre(t, 0.3, ARRIBA - 0.5));
    // --- La Draga: ve pel carrer; el terra cedeix i s'enfonsa de morro; les erugues giren en va; el braç s'agita; s'ofega ---
    const x = corba(t, [[VE, -14], [ARRIBA, XD]]) + (c > 0 && viva ? 0.04 * sin(t * 23) : 0), enfonsa = entre(c, 0, 1.6) * 0.75 + (c > 0 ? 0.12 * entre(c, 1.6, 4.5) : 0);
    D.grup.position.set(x, YD - enfonsa, ZD); D.grup.rotation.z = -0.2 * entre(c, 0, 1.4) + (c > 0 && viva ? 0.02 * sin(t * 13) : 0);
    if (c > 0 && viva) D.rodola(dt * (2.6 + 1.2 * sin(t * 3)) * (t < ESTIRA ? 0.5 : 1));
    const brac = c < 0 ? 0.1 : viva ? 0.35 + 0.45 * abs(sin((t - ESTIRA) * 1.7)) * entre(t, ESTIRA - 0.5, ESTIRA) : 0.35 - 0.4 * entre(t, OFEGA, OFEGA + 1.5);
    this.gira += dt * (viva ? 14 : 14 * exp(-(t - OFEGA) * 2)); const llum = viva ? (c > 2.5 && sin(t * 37) * sin(t * 11) > 0.6 ? 0.4 : 1) : t < OFEGA + 0.6 ? (sin(t * 60) > 0 ? 0.6 : 0.05) : 0;
    D.mou(brac, this.gira, llum, corba(t, [[VE, -0.25], [ARRIBA, -0.1], [CEDEIX + 1, 0.35], [OFEGA, 0.45]]));
    for (const f of this.fang) { const s = c > 0 ? (((c - f.d) % 1.6) + 1.6) % 1.6 : -1, m = f.o.material as THREE.SpriteMaterial; f.o.visible = c > f.d && (viva || c - f.d < (OFEGA - CEDEIX) + 1.6); if (!f.o.visible) continue; const q = 1 - exp(-s * 1.8); f.o.position.set(x + f.x - 0.6 * q, YD - enfonsa + 0.15 + f.v * q, 0.9); f.o.scale.setScalar(f.s * (0.4 + 0.9 * q)); m.opacity = 0.55 * min(1, s * 6) * exp(-s * 1.1) * (viva ? 1 : max(0, 1 - (t - OFEGA) / 1.5)); }
    // --- La llum: la finestra, apagada (la Juana és aquí); el projector de la Draga entra per les escletxes quan hi passa ---
    const freda = 0.45 * entre(t, ARRIBA - 2.5, ARRIBA - 1.2) * (1 - entre(t, CEDEIX + 0.8, CEDEIX + 1.6)); e.finestra(0); e.soterrani.llum(0, freda); e.soterrani.goteja(t, true, c > 0 && viva ? 2 : 1);
    // --- El que se sent ---
    const prop = clamp((x + 15) / 15, 0, 1); this.veu.dura('motor_bucle', viva ? 0.4 * prop : max(0, 0.4 * (1 - (t - OFEGA) / 1.2)), viva ? 0.42 + (c > 0 ? 0.35 + 0.1 * sin(t * 3) : 0) : 0.3);
    this.veu.dura('arrossega_metall_bucle', t > VE && t < ARRIBA ? 0.22 * prop : 0, 0.5); this.veu.dura('arrossega_pedra_bucle', c > 0 && viva ? 0.4 : 0, 0.55); this.veu.dura('aigua_bucle', t > FI - 0.8 ? 0 : 0.18, 0.6);
    un('cedeix', CEDEIX, () => { so('terra_fort', 1, 0.45, 2); so('gravetat', 0.7, 0.5); so('cop_pedra', 0.6, 0.5, 2); }); un('estira', ESTIRA, () => so('roda', 0.5, 0.45, 2));
    un('ofega', OFEGA, () => { so('palanca', 0.4, 0.5, 2); so('brunzit', 0.3, 0.35, 2); }); un('pedra', OFEGA + 1.6, () => so('cop_pedra', 0.25, 0.8, 3));
    // --- La Juana ---
    const j = e.juana; j.anima(this.juana(), dt); j.grup.position.z = ZJ;
  }

  /** La Juana, a la vora de les bótes: escolta, i quan la Draga s'encalla, somriu (gairebé) i és la primera de girar-se cap al túnel. */
  private juana(): Gest {
    const t = this.t, x = corba(t, [[MARXEN - 0.6, 5.35], [FI, 7.4]]), g = (m: Partial<Gest>, cara: 1 | -1 = t < MARXEN - 0.6 ? 1 : 1) => this.gest(x, FONS, cara, m);
    if (t < CEDEIX) return g({ actua: { cap: [0.35, 0.3 * sin(t * 0.4)], E: [0.42, 1.62, 0.04, 1.25], D: [0.62, 1.5, 0.04, 1.25], tronc: [0.08, 0] } });
    if (t < CEDEIX + 0.4) return g({ mal: 'vista' });
    if (t < MARXEN - 0.6) return g({ actua: { cap: [t < 16.9 ? 0.4 : 0.05, t < 16.9 ? -0.4 : 0.6], E: [-0.5, 1.75, 0.62, 1.15], D: [-0.5, 1.75, 0.62, 1.15] } });      // (les mans als malucs)
    return g({ actua: null });
  }
  protected iri(): Gest {
    const t = this.t, x = corba(t, [[MARXEN, 6.65], [FI, 9.0]]), g = (m: Partial<Gest>, cara: 1 | -1 = t < MARXEN ? -1 : 1) => this.gest(x, FONS, cara, m);
    if (t < CEDEIX) return g({ actua: { cap: [0.5, 0.15 * sin(t * 0.7)], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });
    if (t < CEDEIX + 0.4) return g({ mal: 'vista' });
    if (t < MARXEN) return g({ actua: { cap: [t < 15.0 ? 0.6 : 0.3, t < 15.0 ? 0.1 * sin(t) : 0.5], E: [0.2, 0.55, 0.2], D: [0.2, 0.55, 0.2] } });
    return g({ actua: null });
  }
  protected vet(): Gest {
    const t = this.t, x = corba(t, [[MARXEN + 0.4, 6.05], [FI, 8.4]]), g = (m: Partial<Gest>, cara: 1 | -1 = t < MARXEN + 0.4 ? 1 : 1) => this.gest(x, FONS, cara, m);
    if (t < CEDEIX) return g({ actua: { cap: [0.45, -0.2], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });
    if (t < CEDEIX + 0.4) return g({ mal: 'vista' });
    if (t < MARXEN + 0.4) return g({ actua: { cap: [t < 17.0 ? 0.55 : 0.1, t < 17.0 ? 0 : -0.7], E: [0.42, 1.62, 0.04, 1.25], D: [0.62, 1.5, 0.04, 1.25] } });      // (al final, mira la Juana)
    return g({ actua: null });
  }
}
