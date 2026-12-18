/**
 * El món i ella, sense dibuix. Un sol recorregut vist de costat, fet de trams; cada tram té la seva gravetat, que val per a tot
 * el que hi ha a dins: ella, les caixes, el que es desprèn i l'aigua.
 *
 * EL MAPA ÉS DE DEBÒ: la sortida (`X`) d'un tram toca l'entrada (`S`) del següent, per qualsevol dels quatre costats, i cap tram
 * no en pot trepitjar un altre (si passa, el constructor es queixa). Així l'estació sencera es pot dibuixar a escala, i el camí
 * que s'hi ha fet és el que s'ha fet.
 *
 * x: cap a la dreta; y: amunt. Una casella = 1. La gravetat és 0 avall, 1 dreta, 2 amunt, 3 esquerra, i -1 si no n'hi ha.
 * Ella es mou en els seus eixos: `R` és el seu costat dret i `U` és amunt per a ella. Així les quatre direccions són el mateix codi.
 */
export type G = -1 | 0 | 1 | 2 | 3;
export type NomG = 'avall' | 'dreta' | 'amunt' | 'esquerra' | 'cap';
const DE_NOM: Record<NomG, G> = { cap: -1, avall: 0, dreta: 1, amunt: 2, esquerra: 3 };
type Parell = readonly [number, number];
export const COSTAT: readonly Parell[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];        // el costat dret d'ella, per a cada gravetat
export const AVALL: readonly Parell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];         // cap on cau tot

export interface Dades {
  nom: string; /** No és un puzle: un pou o un passadís que lliga dos trams. */ pas?: boolean; /** Girat com en un mirall: s'hi va cap a l'esquerra. */ mirall?: boolean; g: NomG; musica: string; frases?: string[]; nota?: string;
  /** Com és de difícil, de 1 a 5 (només per fer-les anar pujant; el joc no ho fa servir). */ valoracio?: { dificultat: number };
  /** De dalt a baix i d'esquerra a dreta, com al mapa: entre quines dues gravetats canvia cada palanca (`g`). */ palanques: [NomG, NomG][];
  /** Finestres a la paret del fons: [columna, fila, amplada, alçada]. */ finestres?: [number, number, number, number][];
  aigua?: { de: [number, number]; a: [number, number]; gruix: number };
  mapa: string[];
}
export interface Palanca { x: number; y: number; entre: [G, G] }
export interface Tanc { x0: number; x1: number; y0: number; y1: number; gruix: number }
export interface Ascensor { x0: number; x1: number; /** On té el terra, a baix i a dalt; de costat (`hor`), on té la vora esquerra a cada parada. */ ya: number; yb: number;
  /** La plataforma que va de costat: a quina alçada té el terra, i quina amplada fa. */ hor?: { y: number; w: number } }
export interface Tram { d: Dades; /** Quin puzle és (0, si és un pas). */ num: number; mapa: string[]; finestres: [number, number, number, number][]; /** Cap on se'n surt. */ cap: [number, number]; ox: number; oy: number; W: number; H: number; g: G; palanques: Palanca[]; plaques: [number, number][]; portes: [number, number][]; fragils: [number, number][]; caixes: [number, number][]; ascensor: Ascensor | null; entrada: [number, number]; sortida: [number, number]; tanc: Tanc | null }
/** Un bloc solt: la casella on és (o on va) i on es veu ara. `o`: abans era una plataforma. */
export interface Bloc { id: number; o: boolean; t: number; c: [number, number]; x: number; y: number; v: number; emp: number; /** Empesa: a quina velocitat va. */ vp: number }
export interface Estat {
  t: number; g: G[]; blocs: Bloc[]; fora: number[];        // (fora: les plataformes que ja s'han desprès)
  aigua: { y: number; v: number }[];
  /** L'ascensor de cada tram: on és, a quina velocitat va, quanta estona fa que ella hi és a sobre i si ja ha fet el viatge. */
  asc: { y: number; v: number; k: number; fet: boolean }[];
  jo: Jo;
}
export type Manera = 'terra' | 'aire' | 'neda' | 'enfila' | 'flota' | 'escala' | 'fora';
export interface Jo { x: number; y: number; vt: number; vn: number; manera: Manera; cara: 1 | -1; aire: number; demanat: number; forca: number; empeny: boolean; /** La caixa que empeny (id), o -1. */ duu: number; trepitja: number[]; /** Per l'escala de graons, si puja (1) o baixa (-1): al replà d'un tomb segueix igual. */ sentit?: 1 | -1; enf: { k: number; dura: number; de: [number, number]; a: [number, number]; cantell: number; alt: number } | null }
export interface Entrada { dx: number; dy: number; salta: boolean; usa: boolean }
export interface Fet { que: 'ascensor' | 'palanca' | 'salt' | 'terra' | 'terraFort' | 'enfila' | 'xap' | 'cop' | 'despren' | 'empeny' | 'porta' | 'tram' | 'fora' | 'caixa' | 'fi' | 'aigua'; x: number; y: number; f: number }

export const RX = 0.2, RY = 0.465;
export const VEL = 2.4;
const ACC = 16, ACC_AIRE = 6, GRAV = 30, SALT = 8.3, MAX_V = 15, COIOT = 0.08, ABANS = 0.14;      // (el salt arriba a 1,15 caselles)
const ENFILA = 1.1, ENFILA_AIRE = 0.6, ENFILA_AIGUA = 0.85, DINS = 0.62;                        // fins on s'enfila; i quant té a dins de l'aigua
const B = 0.485, E = 1e-4, VEL_ESC = 2, ASC = 3.2;
const EMPENTA = 2.1, ARRENCA = 5, ESPERA = 0.2, EMPENY_D = 0.2;       // (i a quina distància de la caixa té el cos: on té els palmells, mesurat; és on hi topa)     // empènyer (com a Resclosa 90): la velocitat de la caixa, com arrenca, i quanta estona fa força abans

type Caixa = [x0: number, x1: number, y0: number, y1: number, b?: Bloc];

export class Mon {
  trams: Tram[] = []; e!: Estat; fets: Fet[] = []; private portaOberta: boolean[] = []; private celles = new Map<number, { c: string; t: number }>();

  constructor(dades: Dades[]) {
    let on: [number, number] = [0, 0], num = 0;
    for (const d of dades) {
      const mir = !!d.mirall, mapa = mir ? d.mapa.map((f) => [...f].reverse().join('')) : d.mapa, H = mapa.length, W = mapa[0].length;
      // (es llegeix del mapa tal com és escrit, perquè l'ordre de les palanques no canviï; després es gira)
      const troba = (c: string) => { const r: [number, number][] = []; d.mapa.forEach((f, i) => [...f].forEach((q, x) => { if (q === c) r.push([mir ? W - 1 - x : x, H - 1 - i]); })); return r; };
      const gir = (n: NomG): G => { const g = DE_NOM[n]; return mir && g === 1 ? 3 : mir && g === 3 ? 1 : g; };
      const s = troba('S')[0], x = troba('X')[0], ox = on[0] - s[0], oy = on[1] - s[1], a = ([X, Y]: [number, number]): [number, number] => [X + ox, Y + oy];
      const pa = troba('a').map(a), pb = troba('A').map(a), x0a = Math.min(...pa.map((q) => q[0])), x1a = Math.max(...pa.map((q) => q[0])) + 1, ascensor: Ascensor | null = !pa.length || !pb.length ? null : pa[0][1] !== pb[0][1] ? { x0: x0a, x1: x1a, ya: pa[0][1], yb: pb[0][1] } : { x0: x0a, x1: x1a, ya: x0a, yb: Math.min(...pb.map((q) => q[0])), hor: { y: pa[0][1], w: x1a - x0a } };      // (si les dues parades són a la mateixa fila, va de costat)
      const cap: [number, number] = x[0] === W - 1 ? [1, 0] : x[0] === 0 ? [-1, 0] : x[1] === H - 1 ? [0, 1] : [0, -1], w = d.aigua, wx = w && (mir ? [W - 1 - w.a[0], W - 1 - w.de[0]] : [w.de[0], w.a[0]]), t = this.trams.length;
      for (let i = 0; i < H; i++) for (let c = 0; c < W; c++) { const k = this.clau(c + ox, oy + H - 1 - i), ja = this.celles.get(k); if (ja) throw new Error(`El tram «${d.nom}» trepitja «${this.trams[ja.t].d.nom}» a (${c + ox}, ${oy + H - 1 - i})`); this.celles.set(k, { c: mapa[i][c], t }); }
      this.trams.push({ d, num: d.pas ? 0 : ++num, mapa, cap, ox, oy, W, H, g: gir(d.g), entrada: a(s), sortida: a(x), plaques: troba('p').map(a), portes: troba('D').map(a), fragils: troba('o').map(a), caixes: troba('b').map(a), ascensor,
        finestres: (d.finestres ?? []).map(([c, f, W1, H1]) => [mir ? W - c - W1 : c, f, W1, H1]),
        palanques: troba('g').map((p, i) => ({ x: p[0] + ox + 0.5, y: p[1] + oy + 0.5, entre: d.palanques[i].map(gir) as [G, G] })),
        tanc: w && wx ? { x0: ox + wx[0], x1: ox + wx[1] + 1, y0: oy + H - 1 - w.a[1], y1: oy + H - w.de[1], gruix: w.gruix } : null });
      const X = a(x); on = [X[0] + cap[0], X[1] + cap[1]];
    }
    this.comenca(0);
  }

  /** Tot com al principi d'un tram (els d'abans, com si ja s'hi hagués passat). */
  /** Li ha caigut una caixa al cap (fins que torna a començar). */
  aixafada = false;
  comenca(t: number): void {
    this.aixafada = false;
    const T = this.trams[t], [ex, ey] = T.entrada, g = T.g; let id = 0;
    const blocs: Bloc[] = []; this.trams.forEach((q, i) => q.caixes.forEach((c) => blocs.push({ id: id++, o: false, t: i, c: [...c], x: c[0] + 0.5, y: c[1] + 0.5, v: 0, emp: 0, vp: 0 })));
    this.e = { t, g: this.trams.map((q) => q.g), blocs, fora: [], aigua: this.trams.map((q, i) => ({ y: q.tanc ? this.metaAigua(i, q.g) : 0, v: 0 })), asc: this.trams.map((q) => ({ y: q.ascensor?.ya ?? 0, v: 0, k: 0, fet: false })),
      jo: { x: ex + 0.5 + T.cap[0] * 0.05, y: ey + 0.5, vt: 0, vn: 0, manera: g < 0 ? 'flota' : 'aire', cara: (g === 2) !== !!T.d.mirall ? -1 : 1, aire: 1, demanat: 0, forca: 0, empeny: false, duu: -1, trepitja: [], enf: null } };
    if (g >= 0) { const [dx, dy] = AVALL[g]; this.e.jo.x += dx * (0.5 - RY - 0.001); this.e.jo.y += dy * (0.5 - RY - 0.001); }
    if (t === 0) { const j = this.e.jo; j.x += ex === T.ox ? 0.15 : ex === T.ox + T.W - 1 ? -0.15 : 0; j.y += ey === T.oy ? 0.15 : ey === T.oy + T.H - 1 ? -0.15 : 0; }      // (a l'entrada, la reixa és una mica endins: no hi surt enganxada)
    this.portaOberta = this.trams.map(() => false); this.fets = [];
  }
  copia(): Estat { return structuredClone(this.e); }
  posa(e: Estat): void { this.e = structuredClone(e); this.fets = []; this.aixafada = false; this.portaOberta = this.trams.map((_, i) => this.premuda(i)); }

  get g(): G { return this.e.g[this.e.t]; }
  lletra(x: number, y: number): string { return this.celles.get(this.clau(x, y))?.c ?? ' '; }
  private metaAigua(i: number, g: G): number { const q = this.trams[i].tanc!; return g === 2 ? q.y1 - q.gruix / 2 : q.y0 + q.gruix / 2; }
  /** La placa d'un tram té alguna cosa a sobre? (totes) */
  private premuda(i: number): boolean { const T = this.trams[i]; return T.plaques.length > 0 && T.plaques.every(([x, y]) => this.trepitjada(x, y)); }
  oberta(i: number): boolean { return this.portaOberta[i]; }
  /** No es mou res (ni hi ha un ascensor a punt de sortir). */
  quiet(): boolean { return this.e.blocs.every((b) => !b.v && !b.emp) && this.e.aigua.every((a) => !a.v) && this.e.asc.every((a) => !a.v && !(a.k > 0 && !a.fet)); }
  /** És en una escala vertical? */
  escala(x: number, y: number): boolean { return this.lletra(Math.floor(x), Math.floor(y)) === 'H'; }
  /** Una casella plena: la paret, una plataforma que encara hi és, una porta tancada, o la comporta que es tanca darrere d'ella. */
  ple(x: number, y: number): boolean {
    const q = this.celles.get(this.clau(x, y)); if (!q) { const T = this.trams[0]; return x === T.entrada[0] - T.cap[0] && (y === T.entrada[1] - T.cap[1] || y === T.entrada[1] + 1 - T.cap[1]); } const { c, t } = q;      // (per on ha entrat, ja és tancat: l'entrada fa dues caselles d'alt)
    return c === '#' || (c === 'X' && t < this.e.t) || (c === 'D' && !this.portaOberta[t]) || (c === 'o' && !this.e.fora.includes(this.clau(x, y)));
  }
  /** L'escala: cada graó (`e`) és un tram de quatre esglaons, i s'hi camina com per una rampa que puja (o baixa) fins al graó del
   *  costat, o fins al terra. Al replà d'un tomb hi ha dues rampes: la que puja i la que baixa. Torna les alçades (dels peus) que hi
   *  ha a `x`, a la casella de la fila `k`. Només aguanten des de dalt: el cap hi passa. */
  rampes(x: number, k: number): number[] {
    const i = Math.floor(x), t = x - i - 0.5, s = t < 0 ? -1 : 1, a = Math.abs(t), c = this.lletra(i, k), e = (p: number, q: number) => this.lletra(p, q) === 'e', buit = (p: number, q: number) => { const l = this.lletra(p, q); return l !== 'e' && l !== ' ' && !this.ple(p, q); };
    // (al peu, si el terra del costat té sostre, com una porta, la rampa comença on el cap ja hi passa, i és més dreta)
    if (c === 'e') { const r: number[] = []; if (e(i + s, k + 1)) r.push(k + 1 + a); if (e(i + s, k - 1)) r.push(k + 1 - a); else if (!e(i + s, k + 1) && buit(i + s, k) && this.ple(i + s, k - 1)) r.push(this.ple(i + s, k + 1) ? k + Math.max(0, 1 - a / 0.29) : k + 1 - a); return r.length ? r : [k + 1]; }
    return buit(i, k) && this.ple(i, k - 1) && e(i + s, k) && !this.ple(i, k + 1) && !e(i, k + 1) ? [k + a] : [];          // (sota el tram que puja no n'hi ha: no es veu un tram girat a sota)
  }
  /** Les baranes: al replà d'un tomb, pel costat que no té cap tram ni paret ni terra al costat, perquè no en caigui. [x de la
   *  vora, terra del replà, cap a on (1: dreta, -1: esquerra)]. */
  get baranes(): [number, number, 1 | -1][] {
    if (this._baranes) return this._baranes; const r: [number, number, 1 | -1][] = [], e = (p: number, q: number) => this.lletra(p, q) === 'e';
    for (const [k, { c }] of this.celles) { if (c !== 'e') continue; const [x, y] = this.deClau(k);
      for (const s of [1, -1] as const) { const n = this.lletra(x + s, y); if (e(x + s, y + 1) || e(x + s, y - 1) || n === 'e' || n === ' ' || this.ple(x + s, y) || this.ple(x + s, y - 1)) continue; r.push([s > 0 ? x + 1 : x, y + 1, s]); } }
    return (this._baranes = r);
  }
  private _baranes?: [number, number, 1 | -1][];
  /** És dreta enmig d'una escala de graons (no al graó de dalt de tot, que és on se'n surt). */
  private aLEscala(j: Jo, g: 0 | 1 | 2 | 3): boolean {
    if (g !== 0 || j.manera !== 'terra') return false; const i = Math.floor(j.x), k = Math.floor(j.y - RY - 0.01);
    const e = (p: number, q: number) => this.lletra(p, q) === 'e'; return [k, k - 1].some((q) => e(i, q) && (e(i - 1, q + 1) || e(i + 1, q + 1))) || (j.y - RY - k > 0.04 && (e(i - 1, k) || e(i + 1, k)));          // (o al primer esglaó, al peu)
  }
  /** Una placa té pes a sobre: una caixa ben posada, o ella. */
  trepitjada(x: number, y: number): boolean { const j = this.e.jo; return this.e.blocs.some((b) => b.c[0] === x && b.c[1] === y && Math.abs(b.x - x - 0.5) + Math.abs(b.y - y - 0.5) < 0.1) || (j.x > x && j.x < x + 1 && j.y > y && j.y < y + 1); }
  /** On té els peus l'escala sota x: la rampa més alta que no passa de `fins` (null, si no n'hi ha). Si hi camina (`peus`, i fins on
   *  pot baixar, `baix`), la que li queda més a prop dels peus, que és la que seguia; i al replà d'un tomb, on dues rampes surten
   *  igual de lluny, la que va cap on anava (`sentit`: amunt o avall). */
  private rampa(x: number, fins: number, peus?: number, baix = 0, sentit = 1): number | null {
    if (this.g !== 0) return null; let r: number | null = null, b: number | null = null, nota = Infinity;
    for (let k = Math.floor(fins) - 2; k <= Math.floor(fins); k++) for (const h of this.rampes(x, k)) if (h <= fins) {
      if (r === null || h > r) r = h;
      if (peus !== undefined && h > baix) { const n = Math.abs(h - peus) - sentit * (h - peus) * 0.5; if (n < nota) { nota = n; b = h; } }
    }
    return b ?? r;
  }
  /** Per on no passa cap caixa: el que és ple i les portes d'entrada i sortida. */
  private tapat(x: number, y: number): boolean { const c = this.lletra(x, y); return this.ple(x, y) || c === 'X' || c === 'S' || c === ' '; }
  clau(x: number, y: number): number { return (x + 500) * 1000 + y + 500; }
  private deClau(k: number): [number, number] { const x = Math.floor(k / 1000); return [x - 500, k - x * 1000 - 500]; }

  // --- Topades ---
  private caixes(x: number, y: number, hx: number, hy: number, ignora?: Set<Bloc>): Caixa[] {
    const r: Caixa[] = [];
    for (let i = Math.floor(x - hx + E); i <= Math.floor(x + hx - E); i++) for (let k = Math.floor(y - hy + E); k <= Math.floor(y + hy - E); k++) if (this.ple(i, k)) r.push([i, i + 1, k, k + 1]);
    for (const [bx, by, s] of this.baranes) { const a = s > 0 ? bx - 0.04 : bx, b = a + 0.04; if (x + hx > a + E && x - hx < b - E && y + hy > by + E && y - hy < by + 1.3 - E) r.push([a, b, by, by + 1.3]); }          // (la barana no es deixa saltar ni enfilar: per dalt, invisible, va més amunt)
    this.trams.forEach((T, i) => { const q = T.ascensor; if (!q) return; const [a, b, py] = this.terraAsc(q, this.e.asc[i].y); if (x + hx > a + E && x - hx < b - E && y + hy > py - 0.3 + E && y - hy < py - E) r.push([a, b, py - 0.3, py]); });      // (el terra de l'ascensor)
    for (const b of this.e.blocs) if (!ignora?.has(b) && Math.abs(b.x - x) < B + hx - E && Math.abs(b.y - y) < B + hy - E) r.push([b.x - B, b.x + B, b.y - B, b.y + B, b]);
    return r;
  }
  private mides(g: G): [number, number] { return g === 1 || g === 3 ? [RY, RX] : [RX, RY]; }

  // --- El pas ---
  pas(dt: number, ent: Entrada): void {
    const e = this.e, j = e.jo; if (j.manera === 'fora') return;
    if (ent.usa && j.manera !== 'enfila') this.usa();
    this.mouAigua(dt); this.mouBlocs(dt); this.mouAscensors(dt); if ((j.manera as Manera) === 'fora') return;          // (una caixa li ha caigut al cap)
    const g = this.g; if (g < 0) this.flota(dt, ent); else if (j.manera === 'enfila') this.enfilant(dt, g as 0); else if (j.manera === 'escala') this.escalant(dt, ent, g as 0); else this.camina(dt, ent, g as 0);
    for (let i = 0; i < this.trams.length; i++) { const o = this.premuda(i), [x, y] = this.trams[i].portes[0] ?? [0, 0]; if (o === this.portaOberta[i]) continue; if (!o && this.trams[i].portes.some(([a, b]) => Math.abs(j.x - a - 0.5) < 0.75 && Math.abs(j.y - b - 0.5) < 1)) continue; this.portaOberta[i] = o; this.fets.push({ que: 'porta', x, y, f: 1 }); }
    // passar de tram
    const s = this.trams[e.t + 1], [cx, cy] = this.trams[e.t].cap;
    if (s && (cx ? Math.abs(j.y - s.entrada[1] - 0.5) < 0.6 : Math.abs(j.x - s.entrada[0] - 0.5) < 0.6) && (j.x - s.entrada[0] - 0.5) * cx + (j.y - s.entrada[1] - 0.5) * cy >= 0 && j.manera !== 'enfila') {
      const abans = g, vx = abans < 0 ? j.vt : COSTAT[abans][0] * j.vt - AVALL[abans][0] * j.vn, vy = abans < 0 ? j.vn : COSTAT[abans][1] * j.vt - AVALL[abans][1] * j.vn;
      e.t++; this.gira(this.g, vx, vy, abans); this.fets.push({ que: 'tram', x: j.x, y: j.y, f: 1 });
    }
    const u = this.trams[this.trams.length - 1]; if (e.t === this.trams.length - 1 && (j.x - u.sortida[0] - 0.5) * u.cap[0] + (j.y - u.sortida[1] - 0.5) * u.cap[1] > 0.2 && Math.abs((j.x - u.sortida[0] - 0.5) * u.cap[1]) + Math.abs((j.y - u.sortida[1] - 0.5) * u.cap[0]) < 0.7) this.fets.push({ que: 'fi', x: j.x, y: j.y, f: 1 });
    const T = this.trams[e.t]; if (j.x < T.ox - 3 || j.x > T.ox + T.W + 3 || j.y < T.oy - 2.5 || j.y > T.oy + T.H + 2.5) { j.manera = 'fora'; this.fets.push({ que: 'fora', x: j.x, y: j.y, f: 1 }); }
  }

  /** La palanca que té a mà. */
  aMa(): Palanca | null { const j = this.e.jo; return j.manera === 'enfila' || j.manera === 'escala' || j.manera === 'fora' ? null : this.trams[this.e.t].palanques.find((p) => Math.abs(p.x - j.x) < 0.75 && Math.abs(p.y - j.y) < 0.95) ?? null; }
  /** La palanca que té a mà, si ara la pot fer servir (a l'aire només si no hi ha gravetat). */
  potUsar(): Palanca | null { return this.e.jo.manera === 'aire' && this.g >= 0 ? null : this.aMa(); }
  private usa(): void {
    const p = this.potUsar(); if (!p) return;
    const abans = this.g, nova = abans === p.entre[0] ? p.entre[1] : p.entre[0]; this.e.g[this.e.t] = nova; this.fets.push({ que: 'palanca', x: p.x, y: p.y, f: 1 });
    for (const b of this.e.blocs) if (b.t === this.e.t) b.v = 0;
    this.gira(nova, 0, 0, abans);
  }
  /** Ella passa a una altra gravetat: es posa dreta d'una altra manera, i si no hi cap, s'aparta una mica de la paret. */
  private gira(g: G, vx: number, vy: number, abans: G): void {
    const j = this.e.jo; j.enf = null; j.empeny = false; j.duu = -1; j.aire = 1; j.trepitja = g === abans ? j.trepitja : this.deixaTot(j.trepitja);
    if (g < 0) { j.manera = 'flota'; j.vt = vx; j.vn = vy; return; }
    j.vt = vx * COSTAT[g][0] + vy * COSTAT[g][1]; j.vn = -(vx * AVALL[g][0] + vy * AVALL[g][1]); if (g !== abans) j.manera = 'aire';
    const [hx, hy] = this.mides(g);
    for (let r = 0; r < 0.5 && this.caixes(j.x, j.y, hx, hy).length; r += 0.02) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (!this.caixes(j.x + a, j.y + b, hx, hy).length) { j.x += a; j.y += b; r = 1; break; }
  }

  // --- L'aigua i els blocs ---
  private mouAigua(dt: number): void {
    this.trams.forEach((T, i) => { if (!T.tanc) return; const a = this.e.aigua[i], meta = this.metaAigua(i, this.e.g[i]), d = meta - a.y; if (Math.abs(d) < 0.002 && Math.abs(a.v) < 0.05) { a.y = meta; a.v = 0; return; }
      const s = Math.sign(d); a.v += s * 17 * dt; const y = a.y + a.v * dt; if ((meta - y) * s <= 0) { if (Math.abs(a.v) > 2) this.fets.push({ que: 'aigua', x: (T.tanc.x0 + T.tanc.x1) / 2, y: meta, f: Math.abs(a.v) }); a.y = meta; a.v = 0; } else a.y = y; });
  }
  private mouBlocs(dt: number): void {
    const e = this.e, j = e.jo, [hx, hy] = this.mides(this.g);
    const pos = (b: Bloc) => { const [dx, dy] = AVALL[max0(e.g[b.t])]; return -(b.c[0] * dx + b.c[1] * dy); };
    for (const b of [...e.blocs].sort((p, q) => pos(p) - pos(q))) {
      const g = e.g[b.t], mx = b.c[0] + 0.5, my = b.c[1] + 0.5, dx = mx - b.x, dy = my - b.y, d = Math.abs(dx) + Math.abs(dy);
      if (b.emp) { b.vp = Math.min(EMPENTA, b.vp + ARRENCA * dt); const p = b.vp * dt; if (d <= p) { b.x = mx; b.y = my; b.emp = 0; } else { b.x += Math.sign(dx) * p; b.y += Math.sign(dy) * p; } continue; }
      if (j.duu !== b.id) b.vp = 0;
      if (g < 0) continue;
      const [gx, gy] = AVALL[g], queda = dx * gx + dy * gy, nx = b.c[0] + gx, ny = b.c[1] + gy;
      const buit = !this.tapat(nx, ny) && !e.blocs.some((q) => q !== b && q.c[0] === nx && q.c[1] === ny), ella = Math.abs(nx + 0.5 - j.x) < 0.5 + hx - 0.03 && Math.abs(ny + 0.5 - j.y) < 0.5 + hy - 0.03, lliure = buit && !ella;
      if (queda < 0.02 + b.v * dt && buit && ella && j.manera !== 'fora') { j.manera = 'fora'; this.aixafada = true; this.fets.push({ que: 'caixa', x: j.x, y: j.y, f: 1 }); }          // (com a la 90: una caixa que cau i la troba a sota li cau al cap, i torna a començar)
      if (queda < 0.02 + b.v * dt && lliure) { b.c = [nx, ny]; }
      else if (queda <= E) { b.v = 0; continue; }
      b.v = Math.min(MAX_V, b.v + GRAV * dt); const p = b.v * dt, falta = (b.c[0] + 0.5 - b.x) * gx + (b.c[1] + 0.5 - b.y) * gy;
      if (p >= falta) { b.x = b.c[0] + 0.5; b.y = b.c[1] + 0.5; const f = b.v; if (f > 1.5) this.fets.push({ que: 'cop', x: b.x, y: b.y, f }); b.v = 0; } else { b.x += gx * p; b.y += gy * p; }
    }
    e.blocs = e.blocs.filter((b) => { const T = this.trams[b.t]; return b.y > T.oy - 7 && b.y < T.oy + T.H + 7 && b.x > T.ox - 9 && b.x < T.ox + T.W + 9; });
  }
  /** On és el terra d'un ascensor o d'una plataforma que va de costat: d'on a on, i a quina alçada. `p`: on és, al llarg del seu camí. */
  private terraAsc(q: Ascensor, p: number): [number, number, number] { return q.hor ? [p, p + q.hor.w, q.hor.y] : [q.x0, q.x1, p]; }
  /** L'ascensor (o la plataforma de costat): si s'hi està quieta una estona, la porta a l'altra parada; i fins que no en baixa, no torna. */
  private mouAscensors(dt: number): void {
    const e = this.e, j = e.jo;
    this.trams.forEach((T, i) => {
      const q = T.ascensor, s = e.asc[i]; if (!q) return;
      const [a, b, py] = this.terraAsc(q, s.y), sobre = i === e.t && this.g === 0 && j.manera === 'terra' && Math.abs(j.y - RY - py) < 0.03 && j.x > a && j.x < b;
      if (!s.v) { if (!sobre) { s.k = 0; s.fet = false; return; } if (s.fet) return; s.k += dt; if (s.k < 0.4) return; s.v = s.y < (q.ya + q.yb) / 2 ? 1e-3 : -1e-3; this.fets.push({ que: 'ascensor', x: (a + b) / 2, y: py, f: 1 }); }
      const meta = s.v > 0 ? Math.max(q.ya, q.yb) : Math.min(q.ya, q.yb),          /* (la parada `a` pot ser la de dalt: llavors baixa) */ falta = Math.abs(meta - s.y), v = Math.min(ASC, Math.abs(s.v) + 5 * dt, Math.sqrt(2 * 5 * falta) + 0.25), d = Math.min(falta, v * dt) * Math.sign(s.v);
      s.y += d; if (sobre) { if (q.hor) j.x += d; else j.y += d; } s.v = Math.sign(s.v) * v; if (falta - Math.abs(d) < 1e-6) { s.y = meta; s.v = 0; s.fet = true; this.fets.push({ que: 'cop', x: (a + b) / 2 + (q.hor ? d : 0), y: py + (q.hor ? 0 : d), f: 2 }); }
    });
  }
  private deixaTot(ks: number[]): number[] { for (const k of ks) this.despren(k); return []; }
  private despren(k: number): void {
    if (this.e.fora.includes(k)) return; const [x, y] = this.deClau(k); this.e.fora.push(k);
    this.e.blocs.push({ id: 1000 + k, o: true, t: this.celles.get(k)!.t, c: [x, y], x: x + 0.5, y: y + 0.5, v: 0, emp: 0, vp: 0 }); this.fets.push({ que: 'despren', x: x + 0.5, y: y + 0.5, f: 1 });
  }

  // --- Ella ---
  private flota(dt: number, ent: Entrada): void {
    const j = this.e.jo, f = 1 - Math.exp(-dt * 0.5); j.manera = 'flota'; j.vt += ent.dx * 4.2 * dt - j.vt * f; j.vn += ent.dy * 4.2 * dt - j.vn * f; const v = Math.hypot(j.vt, j.vn); if (v > 2.6) { j.vt *= 2.6 / v; j.vn *= 2.6 / v; }
    const h = 0.34; if (this.caixes(j.x + j.vt * dt, j.y, h, h).length) j.vt *= -0.35; else j.x += j.vt * dt; if (this.caixes(j.x, j.y + j.vn * dt, h, h).length) j.vn *= -0.35; else j.y += j.vn * dt;
    if (Math.abs(j.vt) > 0.2) j.cara = j.vt > 0 ? 1 : -1;
  }
  /** Fins on arriba l'aigua per sobre dels seus peus (negatiu, si no la toca). I a quina velocitat es mou. */
  private aigua(g: G): { fons: number; v: number } | null {
    const T = this.trams[this.e.t], q = T.tanc, j = this.e.jo; if (!q || (g !== 0 && g !== 2) || j.x < q.x0 - 0.05 || j.x > q.x1 + 0.05) return null;
    const a = this.e.aigua[this.e.t], u = g === 0 ? 1 : -1, peus = j.y * u - RY, dalt = a.y * u + q.gruix / 2, baix = a.y * u - q.gruix / 2;
    return peus + 2 * RY < baix || peus > dalt ? null : { fons: dalt - peus, v: a.v * u };
  }
  private camina(dt: number, ent: Entrada, g: 0 | 1 | 2 | 3): void {
    const e = this.e, j = e.jo, R = COSTAT[g], D = AVALL[g], [hx, hy] = this.mides(g), d = Math.max(-1, Math.min(1, ent.dx * R[0] + ent.dy * R[1]));
    const w = this.aigua(g), neda = !!w && w.fons > DINS - 0.08; j.empeny = false;
    if (ent.salta && !this.aLEscala(j, g)) j.demanat = ABANS; j.demanat = Math.max(0, j.demanat - dt);          // (enmig d'una escala de graons no salta: si no, cau al tram de sota)
    if (Math.abs(d) > 0.1) j.cara = d > 0 ? 1 : -1;
    const u = -(ent.dx * D[0] + ent.dy * D[1]); if (!neda && (u > 0.5 || (u < -0.5 && j.manera === 'aire')) && this.escala(j.x, j.y)) { j.manera = 'escala'; j.vt = j.vn = 0; j.empeny = false; j.duu = -1; j.trepitja = this.deixaTot(j.trepitja); return; }
    if (neda && j.manera !== 'neda') { if (j.manera === 'aire') this.fets.push({ que: 'xap', x: j.x, y: j.y, f: Math.abs(j.vn) }); j.manera = 'neda'; } else if (!neda && j.manera === 'neda') j.manera = 'aire';
    if (Math.abs(d) > 0.1 && (j.demanat > 0 || neda || (j.manera === 'aire' && j.vn < 4)) && this.provaEnfilar(d > 0 ? 1 : -1, g, neda)) return;
    const vel = neda ? 1.8 : VEL; j.vt += (d * vel - j.vt) * Math.min(1, dt * (neda ? 5 : j.manera === 'terra' ? ACC : ACC_AIRE));
    j.aire = j.manera === 'terra' ? 0 : j.aire + dt;
    if (j.demanat > 0 && j.aire < COIOT && !neda) { j.vn = SALT; j.manera = 'aire'; j.aire = COIOT; j.demanat = 0; this.fets.push({ que: 'salt', x: j.x, y: j.y, f: 1 }); }
    if (neda) { const falta = w!.fons - DINS; j.vn += (Math.min(1, falta) * 30 - (j.vn - w!.v * 0.6) * 6) * dt; j.vn = Math.max(-7, Math.min(5, j.vn)); } else j.vn = Math.max(-MAX_V, j.vn - GRAV * dt);
    // de costat: topar i empènyer
    const ja = new Set(this.caixes(j.x, j.y, hx, hy).flatMap((c) => (c[4] ? [c[4]] : [])));          // (un bloc que ja té a sobre no la tanca)
    const pt = j.vt * dt, tx = j.duu >= 0 && this.segueix(d, g, hx, hy, ja, dt) ? [] : this.caixes(j.x + R[0] * pt, j.y + R[1] * pt, hx, hy, ja);
    if (j.duu < 0) {
      const peus = j.x * D[0] + j.y * D[1] + RY, esglao = tx.length ? peus - Math.min(...tx.map((c) => cara(c, D))) : 0;          // (un graonet de no res, com el d'una caixa al seu forat: hi passa per sobre)
      if (tx.length && esglao > 0 && esglao < 0.06 && !this.caixes(j.x + R[0] * pt - D[0] * esglao, j.y + R[1] * pt - D[1] * esglao, hx, hy, ja).length) { j.x += R[0] * pt - D[0] * esglao; j.y += R[1] * pt - D[1] * esglao; j.forca = 0; }
      else if (!tx.length) { j.x += R[0] * pt; j.y += R[1] * pt; j.forca = 0; }
      else {
        const b = tx.length === 1 ? tx[0][4] : undefined, s = pt > 0 ? 1 : -1;
        if (b && j.manera === 'terra' && d * s > 0.5) { j.empeny = true; j.forca += dt; j.vt = 0; if (j.forca > ESPERA && !b.emp && !b.v && this.potAnar(b, s, g)) { j.duu = b.id; this.arrenca(b, s, g); this.segueix(d, g, hx, hy, ja, dt); } }
        else { j.vt = 0; j.forca = 0; }
      }
    }
    // amunt i avall
    const pn = -j.vn * dt, ty = this.caixes(j.x + D[0] * pn, j.y + D[1] * pn, hx, hy, ja), sota = j.y - RY;
    // (l'escala: dreta, s'hi enganxa, amunt o avall, com si fos una rampa; caient, hi aterra)
    if (u > 0.5) j.sentit = 1; else if (u < -0.5) j.sentit = -1;          // (amunt o avall tria el tram, al replà)
    const rp = pn >= 0 && !neda ? (j.manera === 'terra' ? this.rampa(j.x, sota + 0.16, sota, sota - Math.max(pn, 0.16) - E, j.sentit ?? 1) : this.rampa(j.x, sota + 0.02)) : null, sostre = ty.length ? Math.max(...ty.map((c) => c[3])) : -Infinity;
    if (rp !== null && rp > sota - Math.max(pn, j.manera === 'terra' ? 0.16 : 0) - E && rp >= sostre && !this.caixes(j.x, rp + RY + E, hx, hy, ja).length) {
      if (j.manera === 'aire') { const f = -j.vn; if (f > 1) this.fets.push({ que: f > 10 ? 'terraFort' : 'terra', x: j.x, y: j.y, f }); }
      if (j.manera === 'terra' && Math.abs(rp - sota) > 0.002) j.sentit = rp > sota ? 1 : -1; j.y = rp + RY + E; j.vn = 0; j.manera = 'terra';
    } else if (ty.length) {
      if (pn > 0) {
        const [x0, x1, y0, y1] = ty.reduce((a, c) => (cara(c, D) < cara(a, D) ? c : a)); if (D[0] > 0) j.x = x0 - hx; else if (D[0] < 0) j.x = x1 + hx; else if (D[1] > 0) j.y = y0 - hy; else j.y = y1 + hy;
        if (j.manera === 'aire') { const f = -j.vn; if (f > 1) this.fets.push({ que: f > 10 ? 'terraFort' : 'terra', x: j.x, y: j.y, f }); } if (!neda) j.manera = 'terra';
      }
      j.vn = 0;
    } else { j.x += D[0] * pn; j.y += D[1] * pn; if (j.manera === 'terra') j.manera = 'aire'; }
    // les plataformes que no aguanten: quan les deixa, es desprenen
    const ara: number[] = []; if (j.manera === 'terra') for (const c of this.caixes(j.x + D[0] * 0.03, j.y + D[1] * 0.03, hx, hy)) if (!c[4] && this.lletra(c[0], c[2]) === 'o') ara.push(this.clau(c[0], c[2]));
    for (const k of j.trepitja) if (!ara.includes(k)) { const [x, y] = this.deClau(k).map((v) => v + 0.5); if (j.manera === 'aire' && Math.abs((j.x - x) * R[0] + (j.y - y) * R[1]) < 0.5 + RX) ara.push(k); else this.despren(k); }
    j.trepitja = ara;
  }
  /** Una caixa pot anar a la casella del costat: no hi ha res, ni cap altra caixa a sobre seu. */
  private potAnar(b: Bloc, s: number, g: 0 | 1 | 2 | 3): boolean {
    const R = COSTAT[g], D = AVALL[g], n = [b.c[0] + R[0] * s, b.c[1] + R[1] * s], sobre = [b.c[0] - D[0], b.c[1] - D[1]], sota = [b.c[0] + D[0], b.c[1] + D[1]];
    const aguanta = this.tapat(sota[0], sota[1]) || this.e.blocs.some((q) => q !== b && q.c[0] === sota[0] && q.c[1] === sota[1]);          // (a l'aire no s'empeny: primer ha de caure)
    return !b.v && aguanta && !this.tapat(n[0], n[1]) && !this.e.blocs.some((q) => (q.c[0] === n[0] && q.c[1] === n[1]) || (q.c[0] === sobre[0] && q.c[1] === sobre[1]));
  }
  private arrenca(b: Bloc, s: number, g: 0 | 1 | 2 | 3): void { const R = COSTAT[g]; b.c = [b.c[0] + R[0] * s, b.c[1] + R[1] * s]; b.emp = s; this.fets.push({ que: 'empeny', x: b.x, y: b.y, f: s }); }
  /** Empenyent (com a Resclosa 90): hi va enganxada fins al final de la casella; si encara empeny i la caixa hi cap, una altra. Torna fals si la deixa. */
  private segueix(d: number, g: 0 | 1 | 2 | 3, hx: number, hy: number, ja: Set<Bloc>, dt: number): boolean {
    const j = this.e.jo, b = this.e.blocs.find((q) => q.id === j.duu), R = COSTAT[g], s: 1 | -1 = !b ? j.cara : (b.x - j.x) * R[0] + (b.y - j.y) * R[1] > 0 ? 1 : -1;          // (cap on és la caixa, no cap on mira: si es girava, se n'anava a l'altre costat de la caixa, o l'empenyia cap a ella, i hi quedava a dins; en sortia per sobre, travessant el sostre)
    const deixa = () => { j.duu = -1; j.vt = 0; if (b) b.vp = 0; return false; };
    if (d * s < -0.1) return deixa();          // (fletxa a l'altre costat: la deixa anar)
    if (!b || (j.manera !== 'terra' && !(j.manera === 'aire' && j.aire < 0.12 && Math.abs(j.vn) < 1.5)) || b.v) return deixa();          // (un salt de no res, com el d'una caixa dins un forat, no la fa deixar)
    if (!b.emp) { if (d * s < 0.5 || !this.potAnar(b, s, g)) return deixa(); this.arrenca(b, s, g); }
    const ara = j.x * R[0] + j.y * R[1], meta = b.x * R[0] + b.y * R[1] - s * (B + EMPENY_D), lim = (b.vp + 0.6) * dt, on = ara + Math.max(-lim, Math.min(lim, meta - ara)), nx = j.x + R[0] * (on - ara), ny = j.y + R[1] * (on - ara);      // (s'hi posa a poc a poc, sense saltar)
    const ign = new Set([...ja, b]), t = this.caixes(nx, ny, hx, hy, ign); let px = nx, py = ny;
    if (t.length) { const D = AVALL[g], esglao = j.x * D[0] + j.y * D[1] + RY - Math.min(...t.map((c) => cara(c, D)));          // (el graonet d'una caixa dins un forat: hi passa per sobre sense deixar d'empènyer)
      if (!(esglao > 0 && esglao < 0.06) || this.caixes(nx - D[0] * esglao, ny - D[1] * esglao, hx, hy, ign).length) return deixa(); px = nx - D[0] * esglao; py = ny - D[1] * esglao; }
    j.x = px; j.y = py; j.vt = s * b.vp; j.empeny = true; j.forca = 0;
    return true;
  }
  private provaEnfilar(s: 1 | -1, g: 0 | 1 | 2 | 3, neda: boolean): boolean {
    const j = this.e.jo, R = COSTAT[g], D = AVALL[g], [hx, hy] = this.mides(g), p = s * 0.12; const t = this.caixes(j.x + R[0] * p, j.y + R[1] * p, hx, hy); if (!t.length) return false;
    if (t.some((c) => c[4] && (c[4].v || c[4].emp))) return false;
    const peus = j.x * D[0] + j.y * D[1] + RY, puja = peus - Math.min(...t.map((c) => cara(c, D))); if (puja < 0.06 || puja > (neda ? ENFILA_AIGUA : j.manera === 'aire' ? ENFILA_AIRE : ENFILA)) return false;
    const lluny = s * (2 * RX + 0.14), dalt = [j.x - D[0] * (puja + 0.004), j.y - D[1] * (puja + 0.004)], a: [number, number] = [dalt[0] + R[0] * lluny, dalt[1] + R[1] * lluny];
    if (this.caixes(a[0], a[1], hx, hy).length || this.caixes(dalt[0], dalt[1], hx, hy).length) return false;
    const cantell = Math.max(0.2, Math.min(...t.map((c) => { const q = R[0] ? (s * R[0] > 0 ? c[0] : c[1]) : s * R[1] > 0 ? c[2] : c[3]; return Math.abs(q - (R[0] ? j.x : j.y)); })));
    j.enf = { k: 0, dura: 0.28 + 0.34 * puja, de: [j.x, j.y], a, cantell, alt: puja }; j.manera = 'enfila'; j.demanat = 0; j.vt = 0; j.vn = 0; j.empeny = false; j.duu = -1; for (const k of j.trepitja) this.despren(k); j.trepitja = []; this.fets.push({ que: 'enfila', x: j.x, y: j.y, f: 1 }); return true;
  }
  /** A l'escala vertical: amunt i avall, i de costat (o Espai) per sortir-ne on hi ha terra. No es deixa anar. No se'n surt per dalt: s'atura amb els peus arran de la casella més alta, que és on hi ha la sortida. */
  private escalant(dt: number, ent: Entrada, g: 0 | 1 | 2 | 3): void {
    const j = this.e.jo, R = COSTAT[g], D = AVALL[g], [hx, hy] = this.mides(g), d = ent.dx * R[0] + ent.dy * R[1], u = -(ent.dx * D[0] + ent.dy * D[1]);
    const prova = (x: number, y: number) => !this.caixes(x, y, hx, hy).length;
    // sortir-ne cap a un costat on hi ha terra arran dels peus (a dalt de tot, o a baix): amb la fletxa d'aquell costat, o amb Espai (primer cap on mira); si no hi ha on sortir, Espai no fa res
    const surt = (s: 1 | -1): boolean => {
      // (amb una mica de marge: si li falta un pèl per arribar arran del terra, el puja aquest pèl)
      let a: [number, number] | null = null; for (const h of [0, 0.02, 0.04, 0.06, 0.08]) { const b: [number, number] = [j.x + R[0] * s * 0.75 - D[0] * h, j.y + R[1] * s * 0.75 - D[1] * h]; if (prova(b[0], b[1]) && prova(j.x + R[0] * s * 0.4 - D[0] * h, j.y + R[1] * s * 0.4 - D[1] * h)) { a = b; break; } }
      if (!a || prova(a[0] + D[0] * 0.05, a[1] + D[1] * 0.05)) return false;
      j.cara = s; j.enf = { k: 0, dura: 0.3, de: [j.x, j.y], a, cantell: 0.3, alt: 0 }; j.manera = 'enfila'; j.vt = 0; j.vn = 0; return true;
    };
    if (ent.salta && (surt(j.cara) || surt(-j.cara as 1 | -1))) return;
    if (Math.abs(d) > 0.5 && surt(d > 0 ? 1 : -1)) return;
    if (Math.abs(d) > 0.1) j.cara = d > 0 ? 1 : -1; j.vt = Math.abs(d) > 0.1 ? d * 1.6 : 0; j.vn = Math.abs(u) > 0.1 ? u * VEL_ESC : 0;
    // amunt i avall, sense passar de dalt de tot
    // (si el pas se'n passaria, puja just fins al límit: si no, es quedava un pèl per sota de la sortida i no en podia sortir)
    const pot = (q: number) => { const x = j.x - D[0] * q, y = j.y - D[1] * q; return prova(x, y) && (q < 0 || this.escala(x - D[0] * (0.999 - RY), y - D[1] * (0.999 - RY))); };
    let pn = j.vn * dt; if (pn && !pot(pn)) { let a = 0, b = pn; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (pot(m)) a = m; else b = m; } pn = a; }
    if (pn) { j.x -= D[0] * pn; j.y -= D[1] * pn; }
    // de costat, només per baixar-ne on hi ha terra (a dalt, a la sortida; o a baix); si no, es queda al mig de l'escala
    const pt = j.vt * dt, sx = j.x + R[0] * pt, sy = j.y + R[1] * pt; if (pt && prova(sx, sy) && !prova(sx + D[0] * 0.05, sy + D[1] * 0.05)) { j.x = sx; j.y = sy; } else j.vt = 0;
    if (!j.vt) { if (R[0]) j.x += (Math.floor(j.x) + 0.5 - j.x) * Math.min(1, dt * 10); else j.y += (Math.floor(j.y) + 0.5 - j.y) * Math.min(1, dt * 10); }
    if (!this.escala(j.x, j.y)) { j.manera = this.caixes(j.x + D[0] * 0.03, j.y + D[1] * 0.03, hx, hy).length ? 'terra' : 'aire'; j.vn = 0; }
  }
  private enfilant(dt: number, g: 0 | 1 | 2 | 3): void {
    const j = this.e.jo, q = j.enf!, D = AVALL[g], R = COSTAT[g]; q.k = Math.min(1, q.k + dt / q.dura); const s = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (q.k - a) / (b - a))); return k * k * (3 - 2 * k); }, n = s(0.05, 0.8), h = s(0.5, 1), dx = q.a[0] - q.de[0], dy = q.a[1] - q.de[1];
    const pn = (dx * D[0] + dy * D[1]) * n, pt = (dx * R[0] + dy * R[1]) * h; j.x = q.de[0] + D[0] * pn + R[0] * pt; j.y = q.de[1] + D[1] * pn + R[1] * pt; if (q.k >= 1) { j.enf = null; j.manera = 'terra'; j.aire = 0; }
  }
}
/** On és la cara d'una capsa que mira amunt, mesurat cap avall. */
function cara(c: Caixa, D: readonly [number, number]): number { return D[0] > 0 ? c[0] : D[0] < 0 ? -c[1] : D[1] > 0 ? c[2] : -c[3]; }
function max0(g: G): 0 | 1 | 2 | 3 { return g < 0 ? 0 : (g as 0 | 1 | 2 | 3); }
