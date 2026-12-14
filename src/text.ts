/**
 * Els textos, per idiomes. El que no és de cap sala (menú, ajuda, avisos, finals) és a textos/<idioma>/joc.json, amb les
 * mateixes claus a tots. Les sales i els capítols són escrits en català a sales/*.json i dades/capitols.json, i la
 * traducció (textos/en/sales.json i capitols.json) va de frase a frase: «text en català»: «text en anglès». Així, si una
 * frase catalana canvia, la vella no s'hi queda enganxada: surt en català fins que es torna a traduir. Ho comprova
 * `npm run textos`.
 *
 * L'idioma: `?lang=en`, o el que s'hagi triat al menú, o el primer dels del navegador que tinguem. Si no n'hi ha cap,
 * l'anglès (el català, si el navegador és en castellà). Com a Vesper.
 */
import ca from '../textos/ca/joc.json' with { type: 'json' };
import en from '../textos/en/joc.json' with { type: 'json' };
import enSales from '../textos/en/sales.json' with { type: 'json' };
import enCapitols from '../textos/en/capitols.json' with { type: 'json' };
import type { Sala } from './sim.ts';
import type { Capitol } from './historia.ts';

type Idioma = 'ca' | 'en';
type Frases = Record<string, string>;
const JOC: Record<Idioma, typeof ca> = { ca, en }, CLAU = 'resclosa.lang';
const es = (l?: string | null): l is Idioma => l === 'ca' || l === 'en';

function tria(): Idioma {
  const nav = (navigator.languages?.length ? navigator.languages : [navigator.language]).map((l) => l?.slice(0, 2).toLowerCase());
  return [new URLSearchParams(location.search).get('lang'), localStorage.getItem(CLAU), ...nav].find(es) ?? (nav[0] === 'es' ? 'ca' : 'en');
}
export const IDIOMA = tria();
export const T = JOC[IDIOMA];
/** L'altre idioma, dit en aquell idioma: és el botó del menú. */
export const ALTRE: { id: Idioma; nom: string } = IDIOMA === 'ca' ? { id: 'en', nom: 'English' } : { id: 'ca', nom: 'Català' };
/** Torna a obrir el joc en l'altre idioma (el títol i els cartells són pintats al decorat: cal refer-lo). */
export function canviaIdioma(): void {
  localStorage.setItem(CLAU, ALTRE.id);
  const u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u);
}

export const omple = (t: string, n: number) => t.replace('{n}', String(n));
/** [singular, plural] */
export const compta = (t: string[], n: number) => omple(t[n === 1 ? 0 : 1], n);

const passa = (f: Frases | undefined, t: string) => (IDIOMA === 'ca' ? t : (f?.[t] ?? t));
/** Una sala, amb els textos en l'idioma que toca. `id`: «1-03». */
export function salaEn(id: string, s: Sala): Sala {
  const f = (enSales as Record<string, Frases>)[id], frases = <Q extends { diu: string }>(q: Q[]) => q.map((x) => ({ ...x, diu: passa(f, x.diu) }));
  return { ...s, nom: passa(f, s.nom), pistes: s.pistes.map((p) => passa(f, p)), frases: s.frases && frases(s.frases), trobada: s.trobada && { ...s.trobada, frases: frases(s.trobada.frases) } };
}
export function capitolEn(c: Capitol, i: number): Capitol {
  const f = (enCapitols as unknown as Frases[])[i], ms = (q: Capitol['final']) => q?.map((m) => ({ ...m, diu: passa(f, m.diu) }));
  return { ...c, nom: passa(f, c.nom), obertura: ms(c.obertura), final: ms(c.final) };
}

/** Posa un text davant del que l'element ja té a dins (la tecla d'un botó). Entre asteriscos, en negreta. */
export function posaText(e: Element, t: string): void {
  for (const n of [...e.childNodes]) if (n.nodeType === Node.TEXT_NODE || n.nodeName === 'B') n.remove();
  e.prepend(...t.split('*').map((s, i) => { if (i % 2 === 0) return s; const b = document.createElement('b'); b.textContent = s; return b; }));
}
/** Els textos fixos de la pàgina: `data-t`, el que s'hi llegeix; `data-nom`, com es diu per a un lector de pantalla. */
export function posaTextos(): void {
  const busca = (k: string) => k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], T) as string;
  document.documentElement.lang = IDIOMA; document.title = `${T.titol} · ${T.subtitol}`; document.getElementById('carrega')!.textContent = T.carregant;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) posaText(e, busca(e.dataset.t!));
  for (const e of document.querySelectorAll<HTMLElement>('[data-nom]')) e.ariaLabel = busca(e.dataset.nom!);
}
