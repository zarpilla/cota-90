/**
 * La qualitat del dibuix, en cinc graons: del 4 (tot) al 0 (el que cal perquè es llegeixi). No canvia res del que passa a la sala, només com es pinta.
 * En automàtic (el que hi ha si no es tria res) es comença per un graó segons l'aparell, es mesuren els fotogrames per segon i, en canviar de
 * sala, que és fosc, se'n baixa o se'n puja un. Només si va molt malament es baixa a mitja sala. El graó es desa.
 * Amb l'estalvi de bateria, alguns aparells no passen mai de 30 fotogrames per segon: si baixar no hi fa res, es torna on era.
 */
export interface Grao { pr: number; mostres: number; ombra: number; cada: number; halo: number; llums: number; pols: boolean }
/** pr: píxels per punt, com a molt · mostres: suavitzat de les vores · ombra: la mida del mapa, i cada quants fotogrames es refà · halo: a quina part de
 *  la resolució es fa (0, sense) · llums: quants llums de bombeta, com a molt */
export const GRAONS: Grao[] = [
  { pr: 0.8, mostres: 0, ombra: 512, cada: 3, halo: 0.35, llums: 4, pols: false },
  { pr: 1, mostres: 0, ombra: 1024, cada: 3, halo: 0.35, llums: 99, pols: true },
  { pr: 1.25, mostres: 0, ombra: 1024, cada: 2, halo: 0.35, llums: 99, pols: true },
  { pr: 1.5, mostres: 0, ombra: 1024, cada: 2, halo: 0.4, llums: 99, pols: true },
  { pr: 2, mostres: 4, ombra: 2048, cada: 1, halo: 0.5, llums: 99, pols: true },
];
export type Mode = 'auto' | 'alta' | 'baixa';
const MODES: Mode[] = ['auto', 'alta', 'baixa'], DALT = GRAONS.length - 1;
const LENT = 36, MOLT_LENT = 24, GENS = 15, SOBRAT = 57, MINIM = 3, ESCALFA = 2, OBLIDA = 7 * 24 * 3600e3;      // (fotogrames per segon; segons mesurats per decidir, i els primers, que no compten: encara es carreguen coses; al cap d'una setmana es torna a provar un graó que no anava)

export class Qualitat {
  mode: Mode = 'auto'; grao: number;
  private falla = DALT + 1; private quan = 0;           // el graó més baix que no ha anat prou bé, i quan es va veure
  private n = 0; private s = 0; private fred = ESCALFA; private abans: { grao: number; fps: number } | null = null; private limit = false;
  constructor(private clau: string, inicial: number, private aplica: (g: Grao) => void) {
    this.grao = inicial;
    try {
      const d = JSON.parse(localStorage.getItem(clau) ?? '{}') as { mode?: Mode; grao?: number; falla?: number; quan?: number };
      // (el mode desat no es llegeix: el botó del menú és amagat i sempre va en automàtica)
      if (typeof d.grao === 'number' && GRAONS[d.grao]) this.grao = d.grao;
      if (typeof d.falla === 'number' && Date.now() - (d.quan ?? 0) < OBLIDA) { this.falla = d.falla; this.quan = d.quan!; }
    } catch { /* (desat malament: com si no hi fos) */ }
  }
  /** El graó que es fa servir. */
  get ara(): number { return this.mode === 'alta' ? DALT : this.mode === 'baixa' ? 0 : this.grao; }
  posa(): void { this.n = this.s = 0; this.fred = ESCALFA; this.aplica(GRAONS[this.ara]); }
  canvia(): void { this.mode = MODES[(MODES.indexOf(this.mode) + 1) % MODES.length]; this.abans = null; this.desa(); this.posa(); }
  private desa(): void { localStorage.setItem(this.clau, JSON.stringify({ mode: this.mode, grao: this.grao, falla: this.falla, quan: this.quan })); }

  /** A cada fotograma que es juga. `dt`, els segons de debò des de l'anterior. */
  mesura(dt: number): void {
    if (this.mode !== 'auto' || dt > 1) return;      // (una estrebada tan llarga és d'haver canviat de pestanya o de carregar)
    if (this.fred > 0) { this.fred -= dt; return; }
    this.n++; this.s += dt; if (this.s > 4 && this.grao > 0 && !this.limit && this.n / this.s < MOLT_LENT) this.decideix();
    else if (this.s > 20) { this.n /= 2; this.s /= 2; }      // (compta més el que ha passat fa poc)
  }
  /** Ara es pot canviar (en obrir una sala). */
  decideix(): void {
    if (this.mode !== 'auto' || this.s < MINIM) return;
    const fps = this.n / this.s, a = this.abans, era = this.grao; this.n = this.s = 0; this.abans = null;
    if (a && a.grao > era && fps > 27 && fps < 32 && Math.abs(fps - a.fps) < 1.5) { this.limit = true; this.grao = a.grao; this.falla = DALT + 1; }
    else if (fps < (this.limit ? 26 : LENT)) { if (era > 0) { this.falla = era; this.quan = Date.now(); this.abans = { grao: era, fps }; this.grao = Math.max(0, era - (fps < GENS ? 2 : 1)); } }
    else if (fps >= SOBRAT && era < DALT && era + 1 < this.falla) this.grao = era + 1;
    if (this.grao !== era) { this.desa(); this.posa(); } else this.fred = ESCALFA;
  }
}
