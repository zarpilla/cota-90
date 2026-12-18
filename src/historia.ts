/** El que es diu i com s'encadena: les frases, el cartell del capítol, i l'obertura i el final, que passen a la portada. */
import capitols from '../dades/capitols.json' with { type: 'json' };
import type { NomActe, Pla, Portada } from './portada.ts';
import { T, capitolEn, omple } from './text.ts';

export interface Frase { qui: string; diu: string }
interface Moment extends Frase { on: Pla; fa?: 'obre' | 'tanca' | 'tremola' | 'falla' | 'buida'; juntes?: boolean }      // (juntes: a la galeria hi són totes dues, i no només la que parla)
export interface Capitol { nom: string; fet?: boolean; obertura?: Moment[]; final?: Moment[] }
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
const espera = (ms: number) => new Promise<void>((ok) => { salta = ok; setTimeout(ok, ms); });
let salta: () => void = () => {};

/** Les frases d'una sala, una darrere l'altra i sense aturar el joc. */
export async function diu(fs: Frase[]): Promise<void> {
  const jo = ++torn; mostra(null); await espera(900);
  for (const f of fs) { if (jo !== torn) return; mostra(f); await espera(dura(f)); if (jo !== torn) return; mostra(null); await espera(260); }
}

/** Una escena a la portada. Amb `seguent()` es passa a la frase següent, i amb `fora()`, al final. */
export class Escena {
  private prou = false;
  constructor(private p: Portada, private so: (nom: string, vol: number, to?: number, x?: number) => void, private fosc: (si: boolean) => Promise<void>) {}
  async fes(ms: Moment[]): Promise<void> {
    const jo = ++torn; let on: Pla | '' = '', hiHa = '';
    // (si l'escena passa també al poble o a la sala de les màquines, l'Iri o la Vet hi són des del principi)
    if (ms.some((m) => m.on === 'poble')) this.p.lluny('iri'); if (ms.some((m) => m.on === 'maquines')) this.p.lluny('vet');
    for (const m of ms) {
      if (this.prou) break;
      // A la galeria hi ha la que parla. Si ja s'hi mirava i ara parla l'altra, que és en una altra galeria, es talla amb un fos a negre
      const ara = m.juntes ? 'iri+vet' : m.qui;
      if (m.on === 'presa' && ara && ara !== hiHa) { const talla = on === 'presa'; if (talla) await this.fosc(true); this.p.galeria(ara.split('+') as ('iri' | 'vet')[]); hiHa = ara; if (talla) { void this.fosc(false); await espera(350); } if (this.prou) break; }
      if (m.on === 'moll' && m.juntes && hiHa !== 'moll') { this.p.moll(); hiHa = 'moll'; }
      // (al poble i a la sala de les màquines s'hi entra i se'n surt amb un fos a negre: és un altre lloc, i no lliscant)
      const lluny = (p: Pla | '') => p === 'poble' || p === 'maquines';
      if (m.on !== on && on && (lluny(m.on) || lluny(on))) { await this.fosc(true); this.p.talla(m.on); on = m.on; void this.fosc(false); await espera(450); }
      if (m.on !== on) { this.p.mira(m.on); await espera(on ? 750 : 1300); on = m.on; }
      if (this.prou) break;
      if (m.fa === 'tanca') { this.p.obre(false); setTimeout(() => this.so('reixa', 1), 330); await espera(1300); }
      if (m.fa === 'tremola') { this.p.sacseja(3.2); this.so('gravetat', 0.7); await espera(3000); }
      if (m.fa === 'buida') { this.p.buida(); this.so('gravetat', 0.5); await espera(5200); }
      if (m.fa === 'falla') { this.p.falla(); await espera(5200); }
      mostra(m); if (m.diu) { await espera(dura(m)); mostra(null); await espera(220); }
      if (m.fa === 'obre') { this.p.obre(true); this.so('motor', 0.4); await espera(1500); }
    }
    if (jo === torn) calla();
  }
  /** Una escena nova, de les que no són una conversa: va sola d'una tirada. */
  async acte(nom: NomActe, frases: Frase[], dura: (nom: string, vol: number, to?: number) => void): Promise<void> {
    const jo = ++torn; this.sola = true;
    await this.p.acte(nom, { so: (nom, vol, to, x) => this.so(nom, vol, to, x), dura, diu: (n) => mostra(n === null ? null : frases[n]) });
    this.sola = false; if (jo === torn) calla();
  }
  private sola = false;
  seguent(): void { if (!this.sola) salta(); }
  fora(): void { this.prou = true; if (this.sola) this.p.acabaActe(); else salta(); }
}

/** El cartell amb el nom del capítol. */
export async function cartell(n: number): Promise<void> {
  const c = el('capitol'); el('cap-num').textContent = omple(T.capitol, n); el('cap-nom').textContent = CAPITOLS[n - 1].nom;
  c.classList.add('hi'); await espera(2600); c.classList.remove('hi'); await espera(500);      // (que s'hagi esvaït del tot abans que es vegi la sala)
}
