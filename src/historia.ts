/** El que es diu i com s'encadena: les frases, el cartell del capítol i les escenes, que passen a la portada. */
import capitols from '../dades/capitols.json' with { type: 'json' };
import type { NomActe, Portada } from './portada.ts';
import { T, capitolEn, omple } from './text.ts';

export interface Frase { qui: string; diu: string }
export interface Capitol { nom: string; fet?: boolean }
export const CAPITOLS = (capitols as Capitol[]).map(capitolEn);
const NOMS: Record<string, string> = T.qui;
const el = (id: string) => document.getElementById(id)!;
const dura = (f: Frase) => 1500 + f.diu.length * 58;

let torn = 0;                                     // cada cop que es diu una cosa nova, la d'abans es deixa córrer
function mostra(f: Frase | null): void {
  const p = el('frase'); p.classList.toggle('hi', !!f?.diu); document.body.classList.toggle('parlen', !!f?.diu);
  if (f?.diu) { const b = document.createElement('b'); b.textContent = NOMS[f.qui]; b.className = f.qui; p.replaceChildren(b, ' ' + f.diu); }
}
export function calla(): void { torn++; mostra(null); }
const espera = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

/** Les frases d'una sala, una darrere l'altra i sense aturar el joc. */
export async function diu(fs: Frase[]): Promise<void> {
  const jo = ++torn; mostra(null); await espera(900);
  for (const f of fs) { if (jo !== torn) return; mostra(f); await espera(dura(f)); if (jo !== torn) return; mostra(null); await espera(260); }
}

/** Una escena a la portada: va sola d'una tirada; amb `fora()`, se salta fins al final. */
export class Escena {
  constructor(private p: Portada, private so: (nom: string, vol: number, to?: number, x?: number) => void) {}
  async acte(nom: NomActe, frases: Frase[], dura: (nom: string, vol: number, to?: number) => void): Promise<void> {
    const jo = ++torn;
    await this.p.acte(nom, { so: (nom, vol, to, x) => this.so(nom, vol, to, x), dura, diu: (n) => mostra(n === null ? null : frases[n]) });
    if (jo === torn) calla();
  }
  fora(): void { this.p.acabaActe(); }
}

/** El cartell amb el nom del capítol. */
export async function cartell(n: number): Promise<void> {
  const c = el('capitol'); el('cap-num').textContent = omple(T.capitol, n); el('cap-nom').textContent = CAPITOLS[n - 1].nom;
  c.classList.add('hi'); await espera(2600); c.classList.remove('hi'); await espera(500);      // (que s'hagi esvaït del tot abans que es vegi la sala)
}
