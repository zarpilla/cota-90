/**
 * El plànol de l'estació sencera, a escala: 91 trencaclosques i el que els lliga. Mateixes caselles que els trams (y, amunt).
 * Es recorre en ordre, amb un cursor: cada peça comença on acaba l'anterior. `comprova` mira que tot es toqui i que res no es trepitgi.
 * La forma és una dent de lleó: arrel, dues fulles, tija, flor (amb el dipòsit al mig) i la llavor que se'n va.
 */
export type Tipus = 'porta' | 'comporta' | 'ascensor' | 'escala' | 'escalav' | 'plataforma' | 'pou';
export interface Sala { n: number; cap: number; x: number; y: number; w: number; h: number; dir: 1 | -1; /** Punts de pas, arran de terra. */ entra: [number, number]; surt: [number, number]; forma?: 'diposit' | 'fora' }
/** El que lliga la sala `de` amb la següent. Les portes no ocupen lloc: són a la paret. */
export interface Pas { tipus: Tipus; de: number; x: number; y: number; w: number; h: number; entra: [number, number]; surt: [number, number] }
export interface Capitol { nom: string; de: number; a: number; que: string; /** On va el rètol. */ rx: number; ry: number; banda: 'start' | 'middle' | 'end' }
export interface Pla { sales: Sala[]; passos: Pas[]; capitols: Capitol[]; flor: { x: number; y: number; r: number }; llavor: [number, number] }

export function fesPla(): Pla {
  const sales: Sala[] = [], passos: Pas[] = []; let x = -9, y = 0, dir: 1 | -1 = 1, cap = 0;
  const sala = (w: number, h: number, forma?: Sala['forma']): void => {
    const n = sales.length + 1, abans = passos[passos.length - 1]; if (n > 1 && abans?.de !== n - 1) passos.push({ tipus: 'porta', de: n - 1, x, y, w: 0, h: 3, entra: [x, y], surt: [x, y] });
    sales.push({ n, cap, x: dir > 0 ? x : x - w, y, w, h, dir, entra: [x, y], surt: [x + dir * w, y], forma }); x += dir * w;
  };
  /** Un pas que segueix endavant, potser pujant o baixant. */
  const passa = (tipus: Tipus, w: number, dy = 0): void => { passos.push({ tipus, de: sales.length, x: dir > 0 ? x : x - w, y: Math.min(y, y + dy), w, h: Math.abs(dy) + 4, entra: [x, y], surt: [x + dir * w, y + dy] }); x += dir * w; y += dy; };
  /** Un pas que puja i torna enrere: se'n surt pel mateix costat per on s'hi ha entrat. */
  const gira = (tipus: Tipus, dy: number, w = AMPLE[tipus]): void => { passos.push({ tipus, de: sales.length, x: dir > 0 ? x : x - w, y, w, h: dy + 4, entra: [x, y], surt: [x, y + dy] }); dir = -dir as 1 | -1; y += dy; };
  /** Fins a una x, en tantes sales com es digui, d'amplades una mica diferents. */
  const fila = (fins: number, quantes: number, h: number): void => { for (let i = 0; i < quantes; i++) { const queda = Math.abs(fins - x), k = quantes - i, w = k === 1 ? queda : Math.round(queda / k + [1, -1, 2, -2][(sales.length + i) % 4]); sala(w, h - [0, 2, 1, 3, 0, 1][sales.length % 6]); } };
  const sostre = (a: number, b: number): number => Math.max(-99, ...[...sales, ...passos].filter((r) => r.x < Math.max(a, b) && r.x + r.w > Math.min(a, b)).map((r) => r.y + r.h));
  /** Una sala recolzada sobre el que hi ha a sota, i l'escala o la porta que hi calgui per arribar-hi. */
  const sobre = (w: number, h: number): void => {
    let t = 0, wp = 0; for (let i = 0; i < 12; i++) { const a = x + dir * wp, nou = Math.max(sostre(a, a + dir * w), wp ? sostre(x, a) : -99), d = Math.abs(nou - y), wn = d === 0 ? 0 : d > 6 ? AMPLE.escalav : d + 1; t = nou; if (wn === wp) break; wp = Math.max(wp, wn); }
    const dy = t - y; if (wp) passa(Math.abs(dy) > 6 ? 'escalav' : 'escala', wp, dy); sala(w, h);
  };

  // 1. L'arrel: quatre pisos, cada cop més amples
  sala(18, 11); gira('escalav', 11); fila(-23, 2, 11); gira('escala', 11); fila(28, 3, 11); gira('ascensor', 11); fila(-42, 4, 11);
  // 2. La fulla esquerra: cap a fora pel pis de sota, i torna per sobre
  cap = 1; [[19, 11, 2], [18, 11, 3], [18, 10, 4], [17, 10, 5], [16, 10, 6], [15, 9, 8]].forEach(([w, h, d]) => { passa(d > 6 ? 'escalav' : 'escala', d > 6 ? 3 : d + 1, d); sala(w, h); });
  gira('plataforma', 9); for (const [w, h] of [[17, 9], [18, 10], [19, 10], [19, 11], [20, 11], [18, 11]]) sobre(w, h);
  { const dy = sostre(x + 2, 33) - y; passa('escala', Math.max(2, Math.abs(dy) + 1), dy); const w = Math.floor((33 - x - 14) / 2); sala(w, 11); passa('plataforma', 14); sala(33 - x, 11); }
  // 3. La fulla dreta, un pis més amunt: surt per sobre de l'altra
  cap = 2; [[19, 11, 4], [18, 11, 5], [18, 10, 6], [17, 10, 4], [16, 10, 2], [15, 9, 1]].forEach(([w, h, d]) => { passa('escala', Math.abs(d) + 1, d); sala(w, h); });
  gira('pou', 9); for (const [w, h] of [[17, 9], [18, 10], [19, 10], [19, 11], [20, 11], [18, 11]]) sobre(w, h);
  { const a = x - 5, t = sostre(-15, a), dy = t - y; passa(Math.abs(dy) > 6 ? 'escalav' : 'escala', Math.abs(dy) > 6 ? 3 : Math.max(2, Math.abs(dy) + 1), dy); const w = Math.ceil((x + 10) / 2); sala(w, 11); sala(x + 10, 11); }
  // 4. La tija: una sala per pis, fent ziga-zaga, i una mica torta
  cap = 3; const T: Tipus[] = ['ascensor', 'escalav', 'plataforma', 'pou', 'escala', 'escalav', 'ascensor', 'pou', 'plataforma', 'escalav', 'escala'];
  gira('ascensor', 11); for (let i = 0; i < 11; i++) { const vinc = Math.round(Math.sin(i * 0.55) * 4), fins = i === 10 ? 12 : dir > 0 ? 12 + vinc : -10 + vinc; sala(Math.abs(fins - x), 10); if (i < 10) gira(T[i + 1], 10); }
  gira('ascensor', 34); passos[passos.length - 1].h += 8;          // (el de vidre, per fora; puja vuit caselles més: a la 50 s'hi entra per dalt, i es cau a l'aigua)
  // 5. La flor, per sota. `c`: el centre; el dipòsit fa 48 de diàmetre
  const R = 66, yf = y, cy = yf + 66; cap = 4;
  fila(-35, 3, 14); gira('escalav', 14); fila(49, 5, 14); gira('plataforma', 14); fila(-56, 6, 14); gira('ascensor', 14);
  // 6. L'esquerra del dipòsit, i el dipòsit
  cap = 5; fila(-29, 2, 16); gira('pou', 16, 5); fila(-59, 2, 16); gira('escalav', 16); fila(-24, 2, 16);
  { const s = y; sala(48, 48, 'diposit'); const d = sales[sales.length - 1]; d.y = yf + 42; d.entra = [-24, s]; d.surt = [24, d.y]; y = d.y; x = 24; }
  // 7. La dreta
  cap = 6; fila(58, 2, 16); gira('plataforma', 16); fila(29, 2, 16); gira('escalav', 16); fila(56, 2, 16); gira('ascensor', 16);
  // 8. La corona
  cap = 7; fila(-49, 6, 14); gira('pou', 14); fila(35, 5, 14); gira('escala', 14); fila(-25, 3, 14); gira('comporta', 14);
  // 9. La llavor: a fora, sense gravetat
  cap = 8; sala(74, 30, 'fora'); const ult = sales[sales.length - 1]; ult.surt = [ult.x + 70, ult.y + 24];

  const C: [string, string, number, number, 'start' | 'middle' | 'end'][] = [
    ["L'arrel", 'Caixes, plataformes que cauen i plaques; al final, la primera palanca.', 56, 12, 'start'],
    ['La fulla esquerra', 'El sostre és un altre terra. Caixes i plaques.', -104, 100, 'middle'],
    ['La fulla dreta', 'El que cau, cau cap on mana la gravetat.', 106, 116, 'middle'],
    ['La tija', 'Gravetat cap a les parets: una sala per pis.', -30, 152, 'end'],
    ['La flor, per sota', "L'aigua: nedar, i fer-la caure.", -92, 196, 'end'],
    ['El dipòsit', "Al voltant de l'aigua, i després a dins.", -112, 270, 'end'],
    ['La dreta del dipòsit', 'Dues gravetats a la mateixa sala.', 112, 244, 'start'],
    ['La corona', 'Tot alhora.', 112, 290, 'start'],
    ['La llavor', 'A fora, sense gravetat. I es veu tot.', 112, 338, 'start'],
  ];
  const capitols = C.map(([nom, que, rx, ry, banda], i) => { const s = sales.filter((q) => q.cap === i); return { nom, que, rx, ry, banda, de: s[0].n, a: s[s.length - 1].n }; });
  return { sales, passos, capitols, flor: { x: 0, y: cy, r: R }, llavor: ult.surt };
}
const AMPLE: Record<Tipus, number> = { porta: 0, comporta: 4, ascensor: 5, escala: 7, escalav: 3, plataforma: 6, pou: 4 };

/** El camí, de porta en porta. */
export function cami(p: Pla): [number, number][] {
  const r: [number, number][] = []; const posa = (a: [number, number]) => { const u = r[r.length - 1]; if (!u || u[0] !== a[0] || u[1] !== a[1]) r.push(a); };
  for (const s of p.sales) { posa(s.entra); if (s.forma === 'diposit') posa([s.x + s.w / 2, s.y + s.h / 2]); posa(s.surt); const q = p.passos.find((k) => k.de === s.n); if (!q) continue; posa(q.entra); const mig = q.x + q.w / 2; if (q.entra[0] === q.surt[0] && q.w) { posa([mig, q.entra[1]]); posa([mig, q.surt[1]]); } posa(q.surt); }
  return r;
}
export function llargada(c: [number, number][]): number { return c.reduce((t, a, i) => (i ? t + Math.hypot(a[0] - c[i - 1][0], a[1] - c[i - 1][1]) : 0), 0); }

/** Tot el que no quadra. Buit, si el mapa és de debò. */
export function errors(p: Pla): string[] {
  const r: string[] = [], tot = [...p.sales.map((s) => ({ ...s, nom: `sala ${s.n}` })), ...p.passos.filter((q) => q.w).map((q) => ({ ...q, nom: `${q.tipus} ${q.de}→${q.de + 1}` }))];
  if (p.sales.length !== 91) r.push(`hi ha ${p.sales.length} sales, i n'hi ha d'haver 91`);
  for (const a of tot) if (![a.x, a.y, a.w, a.h].every(Number.isInteger) || a.w < 1 || a.h < 4) r.push(`${a.nom}: mides estranyes (${a.x}, ${a.y}, ${a.w} × ${a.h})`);
  tot.forEach((a, i) => tot.slice(i + 1).forEach((b) => { if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) r.push(`${a.nom} trepitja ${b.nom}`); }));
  // cada porta és a la vora de totes dues peces, i hi ha alçada per passar-hi
  const vora = (q: { x: number; y: number; w: number; h: number }, [x, y]: [number, number]) => (x === q.x || x === q.x + q.w) && y >= q.y && y + 3 <= q.y + q.h;
  for (const s of p.sales.slice(0, -1)) { const q = p.passos.filter((k) => k.de === s.n), t = p.sales[s.n]; if (q.length !== 1) { r.push(`de la ${s.n} a la ${s.n + 1} hi ha ${q.length} passos`); continue; } const k = q[0];
    if (!vora(s, k.entra) || (k.w && !vora(k, k.entra))) r.push(`la ${s.n} no toca ${k.tipus}`); if (!vora(t, k.surt) || (k.w && !vora(k, k.surt))) r.push(`${k.tipus} no toca la ${t.n}`);
    if (s.surt.join() !== k.entra.join() || t.entra.join() !== k.surt.join()) r.push(`salt entre la ${s.n} i la ${t.n}`); }
  return r;
}
