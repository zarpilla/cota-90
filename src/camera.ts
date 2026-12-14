/**
 * On és la càmera a cada sala. No mira de cara: és a un costat i una mica amunt, i així de cada caixa, forat i plataforma se'n veuen
 * tres cares. Però no es gira: l'objectiu és desplaçat (com el d'una càmera d'arquitectura), i el tall de davant queda recte, sencer i
 * sempre al mateix lloc de la pantalla. Segueix una mica qui juga, i el fons es mou darrere del tall.
 * El costat el tria `tria` comptant què quedaria amagat darrere d'una vora; una sala el pot fixar amb `camera`. Sense cap dibuix: també
 * ho fa servir eines/comprova.ts, que avisa del que no es veu. L'alçada, perquè els terres on es camina no es vegin de cantell.
 */
import { H, W, type Mon, type Silueta } from './sim.ts';

export const FONS = 2.6, DAVANT = 1.0;         // la sala va de z = -FONS a z = DAVANT; es juga a z = 0
export const ANGLE = 32;                       // obertura de l'objectiu, en graus: com més obert, més fondària i més coses tapades
const SEGUEIX_X = 0.3, SEGUEIX_Y = 0.35;       // quina part del que es mou qui juga fa la càmera
const PICAT = 3.2;                             // quantes caselles més amunt que el terra hauria de ser l'ull, com a mínim
/** Quant se separa del mig de la sala: cap a la dreta i cap amunt. */
export type Lloc = [dx: number, dy: number];

/** El tros del pla de davant que omple la pantalla, i a quina distància se'l mira. */
export function quadre(aspecte: number): { w: number; h: number; d: number } {
  const h = Math.max(H - 0.35, (W + 0.35) / aspecte); return { w: h * aspecte, h, d: h / 2 / Math.tan((ANGLE * Math.PI) / 360) };
}
/** On és l'ull (x, y) quan qui juga és a (x, y) de la pantalla. */
export const ull = ([dx, dy]: Lloc, x: number, y: number): [number, number] => [W / 2 + dx + (x - W / 2) * SEGUEIX_X, H / 2 + dy + (y - H / 2) * SEGUEIX_Y];

const D = quadre(16 / 9).d;
/** On cau, a la paret del fons, l'ombra d'una cosa que és al tall de davant (vist des del lloc de sortida). */
export function alFons(m: Mon, x: number, y: number): [number, number] {
  const e = m.cossos()[0], [ux, uy] = ull(lloc(m), e.x, m.mon(e.y, 0.9)), k = (D + DAVANT + FONS) / D; return [ux + (x - ux) * k, uy + (y - uy) * k];
}

/** Les portes són baixes on només hi ha una casella d'alçada. */
export const altPorta = (m: Mon, x: number, y: number): number => (m.tiles[y + 1]?.[Math.floor(x)] === '' ? 1.37 : 0.88);

type Punt = [x: number, y: number, z: number];
interface Cosa { nom: string; punts: Punt[]; pes: number; avisa: number }          // avisa: quina part n'ha de quedar amagada perquè valgui la pena dir-ho
const graella = (x: number, y: number, z: number, w: number, h: number): Punt[] => [-1, -0.33, 0.33, 1].flatMap((a) => [-1, 0, 1].map((b): Punt => [x + (a * w) / 2, y + (b * h) / 2, z]));
const buit = (m: Mon, x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && (m.tiles[y][x] === '' || '%|'.includes(m.tiles[y][x]));
/** Quina part d'aquests punts queda darrere d'una paret, vista des d'aquí. Una caixa també tapa; una reixa tancada, la meitat: s'hi veu entre els barrots. */
function tapat(m: Mon, punts: Punt[], ux: number, uy: number): number {
  let n = 0;
  for (const [x, y, z] of punts) {
    let t = 0;
    for (let q = z + 0.05; q <= DAVANT && t < 1; q += 0.1) { const k = (q - z) / (D + DAVANT - z), a = Math.floor(x + (ux - x) * k), b = Math.floor(y + (uy - y) * k); if (!buit(m, a, b)) t = 1; else if (q > -0.45 && q < 0.45 && m.e.blocs.some((o) => o.material !== 'plat' && o.x === a && o.y === b)) t = 1; else if (a !== Math.floor(x) && m.reixes.some((r) => r.x === a && r.y === b)) t = 0.5; }
    n += t;
  }
  return n / punts.length;
}
/** Si un tros de la paret del fons d'aquesta mida es veu sencer en entrar a la sala. */
export const esVeu = (m: Mon, x: number, y: number, w: number, h: number): boolean => { const e = m.cossos()[0]; return tapat(m, graella(x, y, -FONS, w, h), ...ull(lloc(m), e.x, m.mon(e.y, 0.9))) === 0; };
/** El que s'ha de veure en entrar: les sortides, tot el que es toca i les caixes. */
function coses(m: Mon): Cosa[] {
  const r: Cosa[] = m.sortides.map(([x, y]) => ({ nom: 'la sortida', punts: graella(x + 0.5, y + 0.5 * altPorta(m, x, y), -FONS, 0.8, altPorta(m, x, y) - 0.14), pes: 5, avisa: 0.51 }));
  for (const f of m.fixes) {
    const t = m.sala.peces[f.lletra].tipus;
    if (t === 'roda' || t === 'palanca' || t === 'clau' || t === 'fusible') r.push({ nom: `${t} ${f.lletra}`, punts: graella(f.x + 0.5, f.y + 0.5, -0.7, 0.56, 0.6), pes: 3, avisa: 0.34 });
    else if (t === 'placa') r.push({ nom: `placa ${f.lletra}`, punts: graella(f.x + 0.5, f.y + 0.1, 0.7, 0.8, 0.1), pes: 2, avisa: 0.34 });
  }
  if (m.e.altra) r.push({ nom: `${m.e.altra.qui}, quan no és qui es mou`, punts: graella(m.e.altra.x, m.e.altra.y + 0.45, 0, 0.34, 0.7), pes: 3, avisa: 0.34 });
  m.e.blocs.forEach((b) => { if (b.material !== 'plat') r.push({ nom: `caixa (${b.x}, ${b.y})`, punts: graella(b.x + 0.5, b.y + 0.5, 0.45, 0.8, 0.8), pes: 2, avisa: 0.5 }); });
  return r;
}
/** Els llocs on pot haver-hi algú dret, amb la càmera on seria llavors: quant se'n veu. */
function dretes(m: Mon, l: Lloc): { x: number; y: number; t: number }[] {
  const r: { x: number; y: number; t: number }[] = [];
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) if (m.tiles[y][x] === '' && m.tiles[y - 1][x] !== '' && !m.e.blocs.some((b) => b.x === x && b.y === y)) r.push({ x, y, t: tapat(m, graella(x + 0.5, y + 0.45, 0, 0.34, 0.7), ...ull(l, x + 0.5, y)) });
  return r;
}
/** El que no es veu prou des d'aquí, i la nota: com més baixa, millor. */
export function mira(m: Mon, l: Lloc): { nota: number; amagat: string[] } {
  const e = m.cossos()[0], u = ull(l, e.x, e.y), amagat: string[] = []; let nota = 0;
  for (const c of coses(m)) { const t = tapat(m, c.punts, ...u); nota += c.pes * t * t; if (t >= c.avisa) amagat.push(`${c.nom} (${Math.round(t * 100)} %)`); }
  const d = dretes(m, l), pitjor = d.filter((q) => q.t >= 0.6); nota += (4 * d.reduce((a, q) => a + q.t * q.t, 0)) / Math.max(1, d.length);
  // Els terres que es veuen de cantell: l'ull ha de ser prou més amunt, des d'on és qui juga i també des del lloc de sortida
  const pla = (uy: number, y: number) => Math.max(0, 1 - (uy - y) / PICAT) ** 2; nota += (3 * d.reduce((a, q) => a + pla(ull(l, q.x + 0.5, q.y)[1], q.y) + 0.5 * pla(u[1], q.y), 0)) / Math.max(1, d.length);
  const cantell = [...new Set(d.filter((q) => ull(l, q.x + 0.5, q.y)[1] - q.y < PICAT * 0.4).map((q) => q.y))]; if (cantell.length) amagat.push(`el terra de l'alçada ${cantell.join(', ')} es veu de cantell`);
  if (pitjor.length) amagat.push(`qui és a ${pitjor.slice(0, 4).map((q) => `(${q.x}, ${q.y})`).join(' ')}${pitjor.length > 4 ? ` i ${pitjor.length - 4} llocs més` : ''}`);
  return { nota, amagat };
}
const triats = new WeakMap<object, Lloc>();
/** La càmera d'aquesta sala: la que diu el JSON o, si no en diu cap, la més desplaçada que no amagui res. */
export function lloc(m: Mon): Lloc {
  if (m.sala.camera) return m.sala.camera;
  let l = triats.get(m.sala); if (l) return l;
  let millor = Infinity;
  for (const dx of [5, -5, 4.2, -4.2, 3.4, -3.4, 2.6, -2.6]) for (const dy of [2.2, 3, 3.8, 4.6, 1.5]) {
    const n = mira(m, [dx, dy]).nota + (5 - Math.abs(dx)) * 0.12 + Math.abs(2.2 - dy) * 0.06; if (n < millor - 1e-6) { millor = n; l = [dx, dy]; }
  }
  triats.set(m.sala, l!); return l!;
}

/** La meitat del que fa de llarg la roba estesa, en caselles. */
export const ROBA = 0.7;
/** La línia del mig d'una silueta (en punts de la pantalla) i quant fa de gruix. */
export function eix(s: Silueta): { punts: [number, number][]; gruix: number } {
  if (s.que === 'engranatge') return { punts: [s.de, s.de], gruix: s.radi * 2.2 };
  if (s.que === 'arc') return { punts: [...Array(15)].map((_, i): [number, number] => { const a = -0.25 + (i / 14) * 2.15; return [s.de[0] - s.cap * Math.cos(a) * s.radi, s.de[1] + Math.sin(a) * s.radi]; }), gruix: s.gruix };
  if (s.que === 'barana') return { punts: [[s.de[0], s.de[1] + s.alt / 2], [s.a[0], s.a[1] + s.alt / 2]], gruix: s.alt };
  if (s.que === 'fanal') return { punts: [s.de, [s.de[0] + s.cap * s.llarg, s.de[1]], [s.de[0] + s.cap * s.llarg, s.de[1] - 1.1]], gruix: 0.75 };
  if (s.que === 'joncs') return { punts: [s.de, [s.de[0], s.de[1] + Math.max(0.1, s.alt - s.ample / 2)]], gruix: s.ample };
  if (s.que === 'roba') return { punts: [...Array(17)].map((_, i): [number, number] => { const k = i / 16; return [s.de[0] + (s.a[0] - s.de[0]) * k, s.de[1] + (s.a[1] - s.de[1]) * k - s.cau * 4 * k * (1 - k) - ROBA]; }), gruix: ROBA * 2 + 0.1 };
  if (s.que === 'llum') return { punts: [s.de, [s.de[0], s.de[1] - s.llarg]], gruix: 0.85 };
  if ('llarg' in s && s.que !== 'cadena') return { punts: [...Array(13)].map((_, i): [number, number] => { const k = i / 12; return [s.de[0] + Math.sin(k * 5 + s.de[0] * 3) * 0.22 * k * (s.que === 'alga' ? 1.3 : 1), s.de[1] - s.llarg * k]; }), gruix: s.que === 'alga' ? 0.5 : 0.3 };
  if ('llarg' in s) return { punts: [s.de, [s.de[0], s.de[1] - s.llarg]], gruix: 0.7 };
  const cau = s.que === 'cable' ? s.cau : 0, n = cau ? 16 : 1;
  return { punts: [...Array(n + 1)].map((_, i): [number, number] => { const k = i / n; return [s.de[0] + (s.a[0] - s.de[0]) * k, s.de[1] + (s.a[1] - s.de[1]) * k - cau * 4 * k * (1 - k)]; }), gruix: s.gruix };
}
/** D'un punt de la pantalla (amb l'ull al lloc de sortida) al lloc de debò, a la fondària `z`. */
export function aFondaria(m: Mon, [x, y]: [number, number], z: number): [number, number] {
  const e = m.cossos()[0], [ux, uy] = ull(lloc(m), e.x, m.mon(e.y, 0.9)), k = (D + DAVANT - z) / D; return [ux + (x - ux) * k, uy + (y - uy) * k];
}
/** El que tapen les siluetes de davant: ni la gent, ni les portes, ni res que es toqui hi ha de quedar a sota, sigui on sigui qui juga. */
export function davantTapa(m: Mon): string[] {
  const r = new Set<string>(), l = lloc(m), llocs = dretes(m, l), fixos = coses(m);
  for (const f of m.fixes) fixos.push({ nom: `${m.sala.peces[f.lletra].tipus} ${f.lletra}`, punts: graella(f.x + 0.5, f.y + 0.5, m.tiles[f.y][f.x] === '' ? 0 : DAVANT, 0.7, 0.7), pes: 0, avisa: 0 });
  for (const p of m.plataformes) for (let k = 0; k <= p.llarg; k++) fixos.push({ nom: `el camí de la plataforma ${p.lletra}`, punts: graella(p.x + p.dx * k + 0.5, p.y + p.dy * k + 1, 0, 0.8, 1.6), pes: 0, avisa: 0 });
  for (const s of m.sala.davant ?? []) {
    const { punts, gruix } = eix(s), p3 = punts.map((p) => aFondaria(m, p, s.z));
    const mira = ([x, y, z]: Punt, [ux, uy]: [number, number], nom: string) => {
      const kp = D / (D + DAVANT - z), X = ux + (x - ux) * kp, Y = uy + (y - uy) * kp, ks = D / (D + DAVANT - s.z), q = p3.map(([a, b]) => [ux + (a - ux) * ks, uy + (b - uy) * ks]);
      for (let i = 1; i < q.length; i++) { const [ax, ay] = q[i - 1], dx = q[i][0] - ax, dy = q[i][1] - ay, t = Math.max(0, Math.min(1, ((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(ax + dx * t - X, ay + dy * t - Y) < gruix / 2 + 0.15) { r.add(`${s.que} de davant: tapa ${nom}`); return; } }
    };
    for (const q of llocs) { const u = ull(l, q.x + 0.5, q.y); for (const p of graella(q.x + 0.5, q.y + 0.8, 0, 0.5, 1.5)) mira(p, u, `qui és a (${q.x}, ${q.y})`); for (const c of fixos) for (const p of c.punts) mira(p, u, c.nom); }
  }
  return [...r];
}
