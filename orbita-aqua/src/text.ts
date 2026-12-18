/**
 * Els textos, per idiomes, com a Resclosa 90. El que no és de cap tram (menú, ajuda, avisos) és a textos/<idioma>/joc.json, amb
 * les mateixes claus a tots. Els trams són escrits en català a trams/*.json, i la traducció (textos/en/trams.json) va de frase a
 * frase: «text en català»: «text en anglès». Si una frase catalana canvia, surt en català fins que es torna a traduir. Ho
 * comprova `npm run textos`.
 *
 * L'idioma: `?lang=en`, o el que s'hagi triat al menú, o el primer dels del navegador que tinguem. Si no n'hi ha cap,
 * l'anglès (el català, si el navegador és en castellà).
 */
import ca from '../textos/ca/joc.json' with { type: 'json' };
import en from '../textos/en/joc.json' with { type: 'json' };
import enTrams from '../textos/en/trams.json' with { type: 'json' };
import type { Dades } from './mon.ts';

type Idioma = 'ca' | 'en';
const JOC: Record<Idioma, typeof ca> = { ca, en }, CLAU = 'orbita.lang';
const es = (l?: string | null): l is Idioma => l === 'ca' || l === 'en';

function tria(): Idioma {
  const nav = (navigator.languages?.length ? navigator.languages : [navigator.language]).map((l) => l?.slice(0, 2).toLowerCase());
  let desat: string | null = null; try { desat = localStorage.getItem(CLAU); } catch { /* (sense desar) */ }
  return [new URLSearchParams(location.search).get('lang'), desat, ...nav].find(es) ?? (nav[0] === 'es' ? 'ca' : 'en');
}
export const IDIOMA = tria();
export const T = JOC[IDIOMA];
/** L'altre idioma, dit en aquell idioma: és el botó del menú. */
export const ALTRE: { id: Idioma; nom: string } = IDIOMA === 'ca' ? { id: 'en', nom: 'English' } : { id: 'ca', nom: 'Català' };
/** Torna a obrir el joc en l'altre idioma (el rètol és pintat al decorat: cal refer-lo). */
export function canviaIdioma(): void {
  try { localStorage.setItem(CLAU, ALTRE.id); } catch { /* (sense desar) */ }
  const u = new URL(location.href); u.searchParams.set('lang', ALTRE.id); location.replace(u);
}
export const omple = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** Un tram, amb els textos en l'idioma que toca. `id`: el nom del fitxer, sense .json («010-arribar»). */
export function tramEn(id: string, d: Dades): Dades {
  if (IDIOMA === 'ca') return d;
  const f = (enTrams as Record<string, Record<string, string>>)[id], p = (t: string) => f?.[t] ?? t;
  return { ...d, nom: p(d.nom), frases: d.frases?.map(p), pistes: d.pistes?.map(p) };
}

/** Posa un text davant del que l'element ja té a dins (la tecla d'un botó). Entre asteriscos, en negreta. */
export function posaText(e: Element, t: string): void {
  for (const n of [...e.childNodes]) if (n.nodeType === Node.TEXT_NODE || n.nodeName === 'B') n.remove();
  e.prepend(...t.split('*').map((s, i) => { if (i % 2 === 0) return s; const b = document.createElement('b'); b.textContent = s; return b; }));
}
/** Els textos fixos de la pàgina: `data-t`, el que s'hi llegeix; `data-nom`, com es diu per a un lector de pantalla. */
export function posaTextos(): void {
  const busca = (k: string) => k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], T) as string;
  document.documentElement.lang = IDIOMA; document.title = T.titol;
  for (const e of document.querySelectorAll<HTMLElement>('[data-t]')) posaText(e, busca(e.dataset.t!));
  for (const e of document.querySelectorAll<HTMLElement>('[data-nom]')) e.ariaLabel = busca(e.dataset.nom!);
}
