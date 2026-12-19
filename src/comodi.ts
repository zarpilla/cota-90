/**
 * Els comodins, comuns a Resclosa 90 i a l'Orbital Aqua: després de l'última pista, el joc ensenya la solució de la sala. N'hi ha un per
 * començar i un altre cada deu sales passades. La sala queda «vista» (`vistes`) i no feta; si després la fas tu des del principi, el
 * comodí torna. L'aspecte és a comu.css (#pista i #mostrada). (Fora de comu.ts perquè no toca les regles: les solucions desades valen igual.)
 */
export const comodins = (fetes: number, vistes: number): number => Math.max(0, 1 + Math.floor((fetes + vistes) / 10) - vistes);
export const nComodins = (t: string[], n: number): string => t[n === 1 ? 0 : 1].replace('{n}', String(n));

interface Textos { ofereix: string; ensenya: string[]; cap: string; ja_vista: string; torna: string }
/** L'oferta, a la capsa de les pistes. Si la solució d'aquesta sala ja s'ha vist, tornar-la a veure no gasta res. */
export function ofereix(on: HTMLElement, vista: boolean, n: number, C: Textos, ensenya: () => void): void {
  const p = document.createElement('p'); p.textContent = vista ? C.ja_vista : n ? C.ofereix : C.cap;
  on.replaceChildren(p); on.hidden = false; if (!vista && !n) return;
  const b = document.createElement('button'); b.textContent = vista ? C.torna : nComodins(C.ensenya, n); b.onclick = () => { b.disabled = true; ensenya(); }; on.append(b);
}
