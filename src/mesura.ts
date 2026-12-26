/**
 * `?fps`: què costa el joc en aquest aparell. Diu els fotogrames per segon, quant triga la CPU (les regles i el dibuix) i la resolució. «Prova-ho tot» mira
 * cada graó de qualitat, i el de dalt sense cada cosa, uns segons a la sala on ets, i «Copia» ho deixa al porta-retalls. Si la CPU triga poc i van pocs fotogrames, la que no pot és la gràfica.
 * Només per a qui fa el joc: en català i prou.
 */
import { GRAONS, type Grao } from './qualitat.ts';

export interface Dades { lloc: string; grao: string; mida: string; gpu: string; crides: number; triangles: number; llums: number }
const mitja = (v: number[]) => v.reduce((t, q) => t + q, 0) / Math.max(1, v.length), pitjor = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length * 0.95)] ?? 0;
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export class Mesura {
  private f: number[] = []; private regles: number[] = []; private dibuix: number[] = []; private taula: string[] = []; private text = document.createElement('pre'); private ultim = 0; private provant = false;
  constructor(private dades: () => Dades, private posa: (nom: string | null, g: Grao | null) => void) {
    const d = document.createElement('div'); d.id = 'fps'; d.style.cssText = 'position:fixed;left:8px;top:64px;z-index:50;background:#000c;color:#dfe;padding:8px 10px;border-radius:6px;font:13px/1.35 monospace;max-width:60vw';
    this.text.style.cssText = 'margin:0 0 6px;font:inherit;white-space:pre-wrap;pointer-events:none';
    const boto = (t: string, fa: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.textContent = t; b.style.cssText = 'font:inherit;color:#111;padding:8px 10px;margin-right:6px'; b.onclick = () => { b.blur(); fa(b); }; return b; };
    d.append(this.text, boto('Prova-ho tot', () => void this.tot()), boto('Copia', (b) => this.copia(b))); document.body.append(d);
  }
  /** Un fotograma: els ms des de l'anterior, els de les regles i els del dibuix (a la CPU). */
  pren(f: number, regles: number, dibuix: number): void {
    for (const [v, q] of [[this.f, f], [this.regles, regles], [this.dibuix, dibuix]] as const) { v.push(q); if (v.length > 180) v.shift(); }
    const t = performance.now(); if (t - this.ultim > 500) { this.ultim = t; this.text.textContent = this.resum(); }
  }
  private copia(b: HTMLButtonElement): void {
    const t = `${this.resum()}\n${navigator.userAgent}`, no = () => { b.textContent = 'No es pot: fes-ne una foto'; };
    if (navigator.clipboard) { navigator.clipboard.writeText(t).then(() => { b.textContent = 'Copiat'; }, no); return; }
    // (sense HTTPS, com quan es prova des d'un altre aparell de casa, només hi ha la manera antiga)
    const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); if (document.execCommand('copy')) b.textContent = 'Copiat'; else no(); a.remove();
  }
  private linia(): string { return `${(1000 / mitja(this.f)).toFixed(0)} fps (95 %: ${pitjor(this.f).toFixed(0)} ms) · CPU ${(mitja(this.regles) + mitja(this.dibuix)).toFixed(1)} ms`; }
  private resum(): string {
    const d = this.dades();
    return [`${this.linia()}${this.provant ? ' · provant…' : ''}`, `regles ${mitja(this.regles).toFixed(1)} ms, dibuix ${mitja(this.dibuix).toFixed(1)} ms (95 %: ${pitjor(this.dibuix).toFixed(0)})`, `${d.lloc} · graó ${d.grao} · ${d.mida} · pantalla ${devicePixelRatio}x`, `${d.crides} crides · ${Math.round(d.triangles / 1000)}k triangles · ${d.llums} llums`, d.gpu, ...this.taula].join('\n');
  }
  private async tot(): Promise<void> {
    if (this.provant) return; this.provant = true; this.taula = [`— ${this.dades().lloc} —`];
    const dalt = GRAONS[GRAONS.length - 1], casos: [string, Grao][] = [...GRAONS.map((g, i): [string, Grao] => [String(i), g]).reverse(), ['4 sense suavitzat', { ...dalt, mostres: 0 }], ['4 sense halo', { ...dalt, halo: 0 }], ['4 ombra petita', { ...dalt, ombra: 512, cada: 4 }], ['4 a resolució 1', { ...dalt, pr: 1 }]];
    for (const [nom, g] of casos) { this.posa(nom, g); await espera(1500); this.f = []; this.regles = []; this.dibuix = []; await espera(3000); this.taula.push(`${nom} (${this.dades().mida}): ${this.linia()}`); }
    this.posa(null, null); this.provant = false;
  }
}
