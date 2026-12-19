/**
 * «Història», a la portada: què és el món de Vesper, joc per joc, i de què volen parlar els jocs de Mala Herba Soft. Comú a Resclosa 90 i a
 * l'Orbital Aqua (vegeu IGUALS.md): el text, en tots dos idiomes, és a textos/mon.json, i l'aspecte, a comu.css (#historia).
 * Compte amb el text: es pot llegir abans de jugar. No hi pot sortir el que cada joc es guarda (la Juana a la 90, què hi ha a l'estació...).
 */
import textos from '../textos/mon.json' with { type: 'json' };

type Part = { titol: string; joc?: string; text: string[] };
/** Els jocs que ja es poden jugar des de la web. (L'Orbital Aqua, quan s'hi enllaci: vegeu jocs.ts del web.) */
const OBERTS = ['aigua-verne', 'resclosa-90', 'vesper'];

/** Si s'està llegint (per no recarregar la pàgina a mitja lectura). */
export const llegint = (): boolean => document.getElementById('historia')?.hidden === false;

/** Posa el botó al menú de la portada, després de «Sales», i la pàgina que obre. `joc`: el d'ara, que no s'enllaça. */
export function posaHistoria(joc: string, idioma: 'ca' | 'en'): void {
  const T = textos[idioma], fes = <K extends keyof HTMLElementTagNameMap>(q: K, text = '', ...dins: Node[]) => { const e = document.createElement(q); e.append(text, ...dins); return e; };
  const obre = fes('button', T.boto), tanca = fes('button', T.torna), pag = fes('section'), titol = fes('h2', T.titol), cos = fes('div');
  obre.id = 'm-historia'; pag.id = 'historia'; pag.hidden = true; titol.id = 'h-titol'; tanca.id = 'h-tanca'; pag.setAttribute('role', 'dialog'); pag.setAttribute('aria-labelledby', titol.id);
  for (const p of T.parts as Part[]) {
    const art = fes('article');
    if (p.titol) { const h = fes('h3', p.titol); if (p.joc === joc) h.append(' ', fes('small', T.ara)); art.append(h); }
    art.append(...p.text.map((t) => fes('p', t.replace('Terra-2', 'Terra-\u20602'))));
    if (p.joc && p.joc !== joc && OBERTS.includes(p.joc)) { const a = fes('a', T.juga); a.href = `https://malaherbasoft.cat/${p.joc}/?lang=${idioma}`; a.target = '_blank'; a.rel = 'noopener'; a.ariaLabel = `${T.juga}: ${p.titol}`; art.append(a); }
    cos.append(art);
  }
  pag.append(fes('header', '', titol, tanca), cos);
  document.getElementById('m-sales')!.after(obre); document.getElementById('sales')!.after(pag);

  const surt = () => { pag.hidden = true; obre.focus({ preventScroll: true }); };
  obre.onclick = () => { pag.hidden = false; pag.scrollTop = 0; tanca.focus({ preventScroll: true }); }; tanca.onclick = surt;
  // mentre es llegeix, Esc tanca i les fletxes (i W, S) fan córrer el text; les altres tecles no arriben al joc
  addEventListener('keydown', (ev) => {
    if (pag.hidden) return;
    ev.stopImmediatePropagation();
    if (ev.code === 'Escape') { ev.preventDefault(); surt(); return; }
    const d = ({ ArrowDown: 0.15, KeyS: 0.15, ArrowUp: -0.15, KeyW: -0.15, PageDown: 0.85, PageUp: -0.85 } as Record<string, number>)[ev.code];
    if (d && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { ev.preventDefault(); pag.scrollBy({ top: d * pag.clientHeight }); }
  }, true);
}
