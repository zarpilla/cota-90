/**
 * Del capítol 7 al 8: el respirador de la torre, l'únic que surt de l'aigua, respira: treu bafarades d'aire. La Kessel el talla. La
 * càmera baixa fins al celler de sota la casa de la Juana, on l'Iri i la Vet esperen juntes: s'apaga la llum de tot el poble. Al cap
 * d'una estona, a la finestra, hi tremola una espelma. «Una espelma. Gasta aire.» «Doncs afanyem-nos.»
 */
import * as THREE from 'three';
import { Acte, atzar, corba, entre, type Eines } from './acte.ts';
import { FONS } from './soterrani.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const TALLA = 3.0, BAIXA = 4.3, FOSC = 7.8, ESPELMA = 11.2, MARXEN = 17.4, FI = 21;
const TORRE = [9.2, 6.1, 7.75, -5.4], XI = 6.6, XV = 5.95;
const { sin, max, min, PI } = Math;

export class Espelma extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[13.8, 15.6], [16.0, 17.3]]; protected fondaria: [number, number] = [-0.8, -1.15];
  private g = new THREE.Group(); private baf: { o: THREE.Sprite; c: number; y: number; z: number; d: number }[] = [];

  constructor(e: Eines) {
    super(e); const g = this.g, r = atzar(17);
    // --- Les bafarades: surten per les lames del respirador, a cada respiració ---
    for (let i = 0; i < 22; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: e.taca, color: '#dfeef0', transparent: true, opacity: 0, depthWrite: false })); o.renderOrder = 6; g.add(o); this.baf.push({ o, c: i % 3 === 0 ? -1 : 1, y: TORRE[1] + 0.6 + r() * (TORRE[2] - TORRE[1] - 0.7), z: TORRE[3] + 0.1 + r() * 0.7, d: r() }); }
    g.visible = false; e.escena.add(g);
  }

  protected munta(): void { this.g.visible = true; this.e.soterrani.mostra(true); }
  protected desmunta(): void { const { e } = this; this.g.visible = false; e.soterrani.mostra(false); e.finestra(null); e.soterrani.bombetes.forEach(({ m, l }) => { m.emissiveIntensity = 2.2; l.intensity = 2.4; }); }
  ull(): number { return corba(this.t, [[0, 0.35], [BAIXA, 0.35], [BAIXA + 2.5, -0.3]]); }

  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 9.0, 7.05, 3.3], [TALLA + 0.8, 9.05, 7.0, 3.4], [BAIXA + 3, 5.9, -0.9, 6.8], [ESPELMA + 1.2, 5.95, -1.0, 6.6], [MARXEN - 0.5, 6.2, -2.15, 4.9], [FI, 6.9, -2.2, 4.9]];
    return [corba(t, ps, 1), corba(t, ps, 2), corba(t, ps, 3)];
  }

  protected fa(): void {
    const { t, e } = this, so = this.veu.so, un = this.un.bind(this), s = e.soterrani;
    // --- El respirador: cada quatre segons, una bafarada; quan el tallen, la que surt és l'última ---
    for (const b of this.baf) {
      const per = 2.4, k = (t / per + b.d * 0.5) % 1, cicle = Math.floor(t / per + b.d * 0.5), viu = cicle * per - b.d * 0.5 * per < TALLA + 0.3, m = b.o.material as THREE.SpriteMaterial;
      b.o.visible = viu && k < 0.95; if (!b.o.visible) continue; const sx = TORRE[0] + b.c * (0.78 + k * 0.9);
      b.o.position.set(sx, b.y + k * 0.8, b.z); b.o.scale.setScalar(0.25 + k * 0.9); m.opacity = 0.32 * sin(k * PI) * (1 - 0.5 * k);
    }
    this.veu.dura('motor_bucle', t < TALLA ? 0.22 : max(0, 0.22 * (1 - (t - TALLA) / 1.4)), t < TALLA ? 0.7 : 0.7 - 0.35 * min(1, (t - TALLA) / 1.4)); this.veu.dura('aigua_bucle', t > FI - 0.8 ? 0 : 0.1 + 0.08 * entre(t, BAIXA, BAIXA + 2), 0.7);
    for (let i = 0; i < 2; i++) un(`respira${i}`, 0.3 + i * 2.4, () => so('vapor', 0.12, 0.7, 9)); un('talla', TALLA, () => { so('palanca', 0.6, 0.5, 9); so('cop_metall', 0.5, 0.6, 9); });
    // --- La llum: la finestra i les escletxes, encesa; s'apaga tot el poble; i una espelma ---
    const espelma = t < ESPELMA ? 0 : entre(t, ESPELMA, ESPELMA + 1.2) * (0.6 + 0.25 * sin(t * 17) * sin(t * 6.3) + 0.15 * sin(t * 29)), llum = t < FOSC ? 1 : t < FOSC + 0.3 ? (sin(t * 70) > 0 ? 0.5 : 0) : 0;
    e.finestra(max(llum, 0.16 * espelma)); s.llum(max(llum, 0.1 * espelma), 0); s.bombetes.forEach(({ m, l }) => { m.emissiveIntensity = 2.2 * llum; l.intensity = 2.4 * llum; }); s.goteja(t, t > BAIXA);
    un('fosc', FOSC, () => { so('brunzit', 0.3, 0.4, 6); so('palanca', 0.3, 0.9, 6); }); un('llumi', ESPELMA - 0.2, () => so('espurna', 0.12, 1.6, 6));
  }

  /** L'Iri mira la llum de dalt; la Vet, el plànol plegat. Quan s'apaga, miren amunt; amb l'espelma, s'hi acosten; i se'n van pel túnel. */
  protected iri(): Gest {
    const t = this.t, x = corba(t, [[ESPELMA, XI], [ESPELMA + 0.8, 6.4], [MARXEN, 6.4], [FI, 9.3]]), g = (m: Partial<Gest>, cara: 1 | -1 = t < MARXEN ? -1 : 1) => this.gest(x, FONS, cara, m);
    if (t < FOSC) return g({ actua: { cap: [0.5, 0.1 * sin(t * 0.6)], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });
    if (t < FOSC + 0.4) return g({ mal: 'vista' });
    if (t < ESPELMA) return g({ actua: { cap: [0.55, 0.5 * sin((t - FOSC) * 0.9)], E: [0.25, 0.6, 0.25], D: [0.25, 0.6, 0.25] } });
    if (t < MARXEN) return g({ actua: t < ESPELMA + 0.8 ? null : { cap: [t < 15.9 ? 0.65 : 0.2, t < 15.9 ? 0.05 : 0.9], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });
    return g({ actua: null });
  }
  protected vet(): Gest {
    const t = this.t, x = corba(t, [[MARXEN + 0.5, XV], [FI, 8.6]]), g = (m: Partial<Gest>, cara: 1 | -1 = 1) => this.gest(x, FONS, cara, m);
    if (t < FOSC) return g({ actua: { cap: [-0.5, 0.05 * sin(t)], E: [0.6, 1.3, 0.2, 0.4], D: [0.6, 1.3, 0.2, 0.4] } });      // (el plànol, plegat, a les mans)
    if (t < FOSC + 0.4) return g({ mal: 'vista' });
    if (t < MARXEN + 0.5) return g({ actua: { cap: [t < 13.6 ? 0.55 : 0.3, t < 13.6 ? -0.2 : 0.5], E: [0.42, 1.62, 0.04, 1.25], D: [0.62, 1.5, 0.04, 1.25] } });
    return g({ actua: null });
  }
}
