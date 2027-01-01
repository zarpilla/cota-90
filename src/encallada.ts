/**
 * Una porta que s'hauria de tancar i no pot, perquè hi ha algú a sota: igual a Cota 90 i a l'Orbital Aqua. Per a les regles sempre ha
 * estat oberta; això només és com es veu. Baixa fins a dues persones i mitja per sobre del cap, s'encalla (crac) i s'hi queda mentre hi
 * hagi algú: de tant en tant agafa embranzida i ho torna a provar. Qui és a sota pot saltar: no el segueix ni el toca. Si puja de debò
 * (s'enfila, o es gira la gravetat), s'aparta. Tot en caselles, des del peu de la porta tancada.
 */
const LLUNY = 2.25, PROP = 1;      // quant de lloc deixa a sobre del cap, i a partir de quant s'aparta (un salt es queda a 1,1)
const MINIM = 0.14;                // en una porta baixa no hi ha tant de lloc: baixa això, que es vegi que ho prova
const CADA = 1.6, EMBRANZIDA = 0.3;      // cada quants segons ho torna a provar, i quanta estona abans comença a pujar per agafar embranzida
const { exp, abs, sin, min, max, PI } = Math;

/** `p`, on és la punta; `meta`, on s'encalla; `t`, segons des de l'últim cop (-1: encara baixa); `y`, on es dibuixa, amb la tremolor. */
export interface Encallada { p: number; meta: number; vel: number; t: number; y: number; cops: number }
/** El que es mou en un pas: res, el crac del primer cop o el cop fluix de quan ho torna a provar. */
export type Cop = '' | 'crac' | 'cop';

const quantBaixa = (lloc: number, marge: number): number => max(min(MINIM, max(0, lloc) / 2), lloc - marge);
/** On s'atura si a sobre del `cap` hi deixa aquest `marge`, i sense tallar cap raig (`raig`: el més alt que hi passa). */
const onPara = (obert: number, cap: number, raig: number, marge: number): number => min(obert, max(obert - quantBaixa(obert - cap, marge), raig));

/** Un pas. `q` és null si tot just comença, amb la punta a `punta`; `obert`, on és la punta amb la porta oberta. */
export function encalla(q: Encallada | null, punta: number, obert: number, cap: number, raig: number, dt: number): [Encallada, Cop] {
  const baixa = onPara(obert, cap, raig, LLUNY), cal = onPara(obert, cap, raig, PROP); let cop: Cop = '';
  q ??= { p: punta, meta: baixa, vel: max(4.5, (punta - baixa) / 0.31), t: -1, y: punta, cops: 0 };
  if (cal > q.meta) q.meta = cal;
  if (q.t < 0) {
    const abans = q.p; q.p -= q.vel * dt;
    if (q.p <= q.meta) { q.p = min(abans, q.meta); q.t = 0; cop = q.cops++ ? 'cop' : 'crac'; }
  } else {
    q.t += dt; q.p += (q.meta - q.p) * (1 - exp(-dt * 10));
    if (q.t >= CADA) { if (baixa < q.meta - 0.05) { q.meta = baixa; q.vel = 4.5; q.t = -1; } else { q.t = 0; q.cops++; cop = 'cop'; } }      // (si ja torna a haver-hi lloc, baixa una altra vegada)
  }
  const u = (q.t - CADA + EMBRANZIDA) / EMBRANZIDA, puja = u <= 0 ? 0 : u < 0.75 ? sin((u / 0.75) * (PI / 2)) : 1 - ((u - 0.75) / 0.25) ** 2;
  const mou = q.t < 0 ? 0 : (q.cops > 1 ? 0.04 : 0.07) * exp(-q.t * 11) * abs(sin(q.t * 38)) + 0.12 * puja;      // (sempre cap amunt, mai cap a qui és a sota)
  q.y = min(max(obert, q.p), max(q.p + mou, cap + 0.05));
  return [q, obert - q.meta < 0.03 ? '' : cop];
}
/** El més alt dels raigs que passen per la columna de la porta (`x`, el mig). */
export const raigDins = (trams: { x0: number; y0: number; x1: number; y1: number }[], x: number, baix: number): number =>
  max(-Infinity, ...trams.filter((s) => min(s.x0, s.x1) < x + 0.3 && max(s.x0, s.x1) > x - 0.3).map((s) => max(s.y0, s.y1) + 0.12 - baix));
