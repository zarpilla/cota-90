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
  /** De dalt a baix i d'esquerra a dreta, com al mapa: entre quines dues gravetats canvia cada palanca (`g`). */ palanques: [NomG, NomG][];
  /** Finestres a la paret del fons: [columna, fila, amplada, alçada]. */ finestres?: [number, number, number, number][];
  aigua?: { de: [number, number]; a: [number, number]; gruix: number };
  mapa: string[];
}
export interface Palanca { x: number; y: number; entre: [G, G] }
export interface Tanc { x0: number; x1: number; y0: number; y1: number; gruix: number }
export interface Tram { d: Dades; /** Quin puzle és (0, si és un pas). */ num: number; mapa: string[]; finestres: [number, number, number, number][]; /** Cap on se'n surt. */ cap: [number, number]; ox: number; oy: number; W: number; H: number; g: G; palanques: Palanca[]; plaques: [number, number][]; portes: [number, number][]; fragils: [number, number][]; caixes: [number, number][]; entrada: [number, number]; sortida: [number, number]; tanc: Tanc | null }
/** Un bloc solt: la casella on és (o on va) i on es veu ara. `o`: abans era una plataforma. */
export interface Bloc { id: number; o: boolean; t: number; c: [number, number]; x: number; y: number; v: number; emp: number }
export interface Estat {
  t: number; g: G[]; blocs: Bloc[]; fora: number[];        // (fora: les plataformes que ja s'han desprès)
  aigua: { y: number; v: number }[];
  jo: Jo;
}
export type Manera = 'terra' | 'aire' | 'neda' | 'enfila' | 'flota' | 'fora';
export interface Jo { x: number; y: number; vt: number; vn: number; manera: Manera; cara: 1 | -1; aire: number; demanat: number; forca: number; empeny: boolean; trepitja: number[]; enf: { k: number; dura: number; de: [number, number]; a: [number, number]; cantell: number; alt: number } | null }
export interface Entrada { dx: number; dy: number; salta: boolean; usa: boolean }
export interface Fet { que: 'palanca' | 'salt' | 'terra' | 'terraFort' | 'enfila' | 'xap' | 'cop' | 'despren' | 'porta' | 'tram' | 'fora' | 'fi' | 'aigua'; x: number; y: number; f: number }

export const RX = 0.2, RY = 0.465;
export const VEL = 2.4;
const ACC = 16, ACC_AIRE = 6, GRAV = 30, SALT = 8.3, MAX_V = 15, COIOT = 0.08, ABANS = 0.14;      // (el salt arriba a 1,15 caselles)
const ENFILA = 1.1, ENFILA_AIRE = 0.6, ENFILA_AIGUA = 0.85, DINS = 0.62;                        // fins on s'enfila; i quant té a dins de l'aigua
const B = 0.485, VEL_EMP = 1.7, E = 1e-4;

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
      const cap: [number, number] = x[0] === W - 1 ? [1, 0] : x[0] === 0 ? [-1, 0] : x[1] === H - 1 ? [0, 1] : [0, -1], w = d.aigua, wx = w && (mir ? [W - 1 - w.a[0], W - 1 - w.de[0]] : [w.de[0], w.a[0]]), t = this.trams.length;
      for (let i = 0; i < H; i++) for (let c = 0; c < W; c++) { const k = this.clau(c + ox, oy + H - 1 - i), ja = this.celles.get(k); if (ja) throw new Error(`El tram «${d.nom}» trepitja «${this.trams[ja.t].d.nom}» a (${c + ox}, ${oy + H - 1 - i})`); this.celles.set(k, { c: mapa[i][c], t }); }
      this.trams.push({ d, num: d.pas ? 0 : ++num, mapa, cap, ox, oy, W, H, g: gir(d.g), entrada: a(s), sortida: a(x), plaques: troba('p').map(a), portes: troba('D').map(a), fragils: troba('o').map(a), caixes: troba('b').map(a),
        finestres: (d.finestres ?? []).map(([c, f, W1, H1]) => [mir ? W - c - W1 : c, f, W1, H1]),
        palanques: troba('g').map((p, i) => ({ x: p[0] + ox + 0.5, y: p[1] + oy + 0.5, entre: d.palanques[i].map(gir) as [G, G] })),
        tanc: w && wx ? { x0: ox + wx[0], x1: ox + wx[1] + 1, y0: oy + H - 1 - w.a[1], y1: oy + H - w.de[1], gruix: w.gruix } : null });
      const X = a(x); on = [X[0] + cap[0], X[1] + cap[1]];
    }
    this.comenca(0);
  }

  /** Tot com al principi d'un tram (els d'abans, com si ja s'hi hagués passat). */
  comenca(t: number): void {
    const T = this.trams[t], [ex, ey] = T.entrada, g = T.g; let id = 0;
    const blocs: Bloc[] = []; this.trams.forEach((q, i) => q.caixes.forEach((c) => blocs.push({ id: id++, o: false, t: i, c: [...c], x: c[0] + 0.5, y: c[1] + 0.5, v: 0, emp: 0 })));
    this.e = { t, g: this.trams.map((q) => q.g), blocs, fora: [], aigua: this.trams.map((q, i) => ({ y: q.tanc ? this.metaAigua(i, q.g) : 0, v: 0 })),
      jo: { x: ex + 0.5 + T.cap[0] * 0.05, y: ey + 0.5, vt: 0, vn: 0, manera: g < 0 ? 'flota' : 'aire', cara: (g === 2) !== !!T.d.mirall ? -1 : 1, aire: 1, demanat: 0, forca: 0, empeny: false, trepitja: [], enf: null } };
    if (g >= 0) { const [dx, dy] = AVALL[g]; this.e.jo.x += dx * (0.5 - RY - 0.001); this.e.jo.y += dy * (0.5 - RY - 0.001); }
    this.portaOberta = this.trams.map(() => false); this.fets = [];
  }
  copia(): Estat { return structuredClone(this.e); }
  posa(e: Estat): void { this.e = structuredClone(e); this.fets = []; this.portaOberta = this.trams.map((_, i) => this.premuda(i)); }

  get g(): G { return this.e.g[this.e.t]; }
  lletra(x: number, y: number): string { return this.celles.get(this.clau(x, y))?.c ?? ' '; }
  private metaAigua(i: number, g: G): number { const q = this.trams[i].tanc!; return g === 2 ? q.y1 - q.gruix / 2 : q.y0 + q.gruix / 2; }
  /** La placa d'un tram té alguna cosa a sobre? (totes) */
  private premuda(i: number): boolean { const T = this.trams[i], j = this.e.jo; return T.plaques.length > 0 && T.plaques.every(([x, y]) => this.e.blocs.some((b) => b.c[0] === x && b.c[1] === y && Math.abs(b.x - x - 0.5) + Math.abs(b.y - y - 0.5) < 0.1) || (j.x > x && j.x < x + 1 && j.y > y && j.y < y + 1)); }
  oberta(i: number): boolean { return this.portaOberta[i]; }
  /** Una casella plena: la paret, una plataforma que encara hi és, una porta tancada, o la comporta que es tanca darrere d'ella. */
  ple(x: number, y: number): boolean {
    const q = this.celles.get(this.clau(x, y)); if (!q) { const T = this.trams[0]; return x === T.entrada[0] - T.cap[0] && y === T.entrada[1] - T.cap[1]; } const { c, t } = q;      // (per on ha entrat, ja és tancat)
    return c === '#' || (c === 'X' && t < this.e.t) || (c === 'D' && !this.portaOberta[t]) || (c === 'o' && !this.e.fora.includes(this.clau(x, y)));
  }
  clau(x: number, y: number): number { return (x + 500) * 1000 + y + 500; }
  private deClau(k: number): [number, number] { const x = Math.floor(k / 1000); return [x - 500, k - x * 1000 - 500]; }

  // --- Topades ---
  private caixes(x: number, y: number, hx: number, hy: number, ignora?: Set<Bloc>): Caixa[] {
    const r: Caixa[] = [];
    for (let i = Math.floor(x - hx + E); i <= Math.floor(x + hx - E); i++) for (let k = Math.floor(y - hy + E); k <= Math.floor(y + hy - E); k++) if (this.ple(i, k)) r.push([i, i + 1, k, k + 1]);
    for (const b of this.e.blocs) if (!ignora?.has(b) && Math.abs(b.x - x) < B + hx - E && Math.abs(b.y - y) < B + hy - E) r.push([b.x - B, b.x + B, b.y - B, b.y + B, b]);
    return r;
  }
  private mides(g: G): [number, number] { return g === 1 || g === 3 ? [RY, RX] : [RX, RY]; }

  // --- El pas ---
  pas(dt: number, ent: Entrada): void {
    const e = this.e, j = e.jo; if (j.manera === 'fora') return;
    if (ent.usa && j.manera !== 'enfila') this.usa();
    this.mouAigua(dt); this.mouBlocs(dt);
    const g = this.g; if (g < 0) this.flota(dt, ent); else if (j.manera === 'enfila') this.enfilant(dt, g as 0); else this.camina(dt, ent, g as 0);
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
  aMa(): Palanca | null { const j = this.e.jo; return j.manera === 'enfila' || j.manera === 'fora' ? null : this.trams[this.e.t].palanques.find((p) => Math.abs(p.x - j.x) < 0.75 && Math.abs(p.y - j.y) < 0.95) ?? null; }
  private usa(): void {
    const p = this.aMa(), j = this.e.jo; if (!p || (j.manera === 'aire' && this.g >= 0)) return;
    const abans = this.g, nova = abans === p.entre[0] ? p.entre[1] : p.entre[0]; this.e.g[this.e.t] = nova; this.fets.push({ que: 'palanca', x: p.x, y: p.y, f: 1 });
    for (const b of this.e.blocs) if (b.t === this.e.t) b.v = 0;
    this.gira(nova, 0, 0, abans);
  }
  /** Ella passa a una altra gravetat: es posa dreta d'una altra manera, i si no hi cap, s'aparta una mica de la paret. */
  private gira(g: G, vx: number, vy: number, abans: G): void {
    const j = this.e.jo; j.enf = null; j.empeny = false; j.aire = 1; j.trepitja = g === abans ? j.trepitja : this.deixaTot(j.trepitja);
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
      if (b.emp) { const p = VEL_EMP * dt; if (d <= p) { b.x = mx; b.y = my; b.emp = 0; } else { b.x += Math.sign(dx) * p; b.y += Math.sign(dy) * p; } continue; }
      if (g < 0) continue;
      const [gx, gy] = AVALL[g], queda = dx * gx + dy * gy, nx = b.c[0] + gx, ny = b.c[1] + gy;
      const lliure = !this.ple(nx, ny) && !e.blocs.some((q) => q !== b && q.c[0] === nx && q.c[1] === ny) && !(Math.abs(nx + 0.5 - j.x) < 0.5 + hx - 0.03 && Math.abs(ny + 0.5 - j.y) < 0.5 + hy - 0.03);
      if (queda < 0.02 + b.v * dt && lliure) { b.c = [nx, ny]; }
      else if (queda <= E) { b.v = 0; continue; }
      b.v = Math.min(MAX_V, b.v + GRAV * dt); const p = b.v * dt, falta = (b.c[0] + 0.5 - b.x) * gx + (b.c[1] + 0.5 - b.y) * gy;
      if (p >= falta) { b.x = b.c[0] + 0.5; b.y = b.c[1] + 0.5; const f = b.v; if (f > 1.5) this.fets.push({ que: 'cop', x: b.x, y: b.y, f }); b.v = 0; } else { b.x += gx * p; b.y += gy * p; }
    }
    e.blocs = e.blocs.filter((b) => { const T = this.trams[b.t]; return b.y > T.oy - 7 && b.y < T.oy + T.H + 7 && b.x > T.ox - 9 && b.x < T.ox + T.W + 9; });
  }
  private deixaTot(ks: number[]): number[] { for (const k of ks) this.despren(k); return []; }
  private despren(k: number): void {
    if (this.e.fora.includes(k)) return; const [x, y] = this.deClau(k); this.e.fora.push(k);
    this.e.blocs.push({ id: 1000 + k, o: true, t: this.celles.get(k)!.t, c: [x, y], x: x + 0.5, y: y + 0.5, v: 0, emp: 0 }); this.fets.push({ que: 'despren', x: x + 0.5, y: y + 0.5, f: 1 });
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
    if (ent.salta) j.demanat = ABANS; j.demanat = Math.max(0, j.demanat - dt);
    if (Math.abs(d) > 0.1) j.cara = d > 0 ? 1 : -1;
    if (neda && j.manera !== 'neda') { if (j.manera === 'aire') this.fets.push({ que: 'xap', x: j.x, y: j.y, f: Math.abs(j.vn) }); j.manera = 'neda'; } else if (!neda && j.manera === 'neda') j.manera = 'aire';
    if (Math.abs(d) > 0.1 && (j.demanat > 0 || neda || (j.manera === 'aire' && j.vn < 4)) && this.provaEnfilar(d > 0 ? 1 : -1, g, neda)) return;
    const vel = neda ? 1.8 : VEL; j.vt += (d * vel - j.vt) * Math.min(1, dt * (neda ? 5 : j.manera === 'terra' ? ACC : ACC_AIRE));
    j.aire = j.manera === 'terra' ? 0 : j.aire + dt;
    if (j.demanat > 0 && j.aire < COIOT && !neda) { j.vn = SALT; j.manera = 'aire'; j.aire = COIOT; j.demanat = 0; this.fets.push({ que: 'salt', x: j.x, y: j.y, f: 1 }); }
    if (neda) { const falta = w!.fons - DINS; j.vn += (Math.min(1, falta) * 30 - (j.vn - w!.v * 0.6) * 6) * dt; j.vn = Math.max(-7, Math.min(5, j.vn)); } else j.vn = Math.max(-MAX_V, j.vn - GRAV * dt);
    // de costat: topar i empènyer
    const ja = new Set(this.caixes(j.x, j.y, hx, hy).flatMap((c) => (c[4] ? [c[4]] : [])));          // (un bloc que ja té a sobre no la tanca)
    const pt = j.vt * dt, tx = this.caixes(j.x + R[0] * pt, j.y + R[1] * pt, hx, hy, ja);
    if (!tx.length) { j.x += R[0] * pt; j.y += R[1] * pt; j.forca = 0; }
    else {
      const b = tx.length === 1 ? tx[0][4] : undefined, s = pt > 0 ? 1 : -1;
      if (b && j.manera === 'terra' && d * s > 0.5) { j.empeny = true; j.forca += dt; if (j.forca > 0.16 && !b.emp && !b.v) { const n: [number, number] = [b.c[0] + R[0] * s, b.c[1] + R[1] * s], sobre = [b.c[0] - D[0], b.c[1] - D[1]]; if (!this.ple(n[0], n[1]) && !e.blocs.some((q) => (q.c[0] === n[0] && q.c[1] === n[1]) || (q.c[0] === sobre[0] && q.c[1] === sobre[1]))) { b.c = n; b.emp = s; } } j.vt = s * VEL_EMP * (b.emp ? 1 : 0.2); }
      else { j.vt = 0; j.forca = 0; }
    }
    // amunt i avall
    const pn = -j.vn * dt, ty = this.caixes(j.x + D[0] * pn, j.y + D[1] * pn, hx, hy, ja);
    if (ty.length) {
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
  private provaEnfilar(s: 1 | -1, g: 0 | 1 | 2 | 3, neda: boolean): boolean {
    const j = this.e.jo, R = COSTAT[g], D = AVALL[g], [hx, hy] = this.mides(g), p = s * 0.12; const t = this.caixes(j.x + R[0] * p, j.y + R[1] * p, hx, hy); if (!t.length) return false;
    if (t.some((c) => c[4] && (c[4].v || c[4].emp))) return false;
    const peus = j.x * D[0] + j.y * D[1] + RY, puja = peus - Math.min(...t.map((c) => cara(c, D))); if (puja < 0.06 || puja > (neda ? ENFILA_AIGUA : j.manera === 'aire' ? ENFILA_AIRE : ENFILA)) return false;
    const lluny = s * (2 * RX + 0.14), dalt = [j.x - D[0] * (puja + 0.004), j.y - D[1] * (puja + 0.004)], a: [number, number] = [dalt[0] + R[0] * lluny, dalt[1] + R[1] * lluny];
    if (this.caixes(a[0], a[1], hx, hy).length || this.caixes(dalt[0], dalt[1], hx, hy).length) return false;
    const cantell = Math.max(0.2, Math.min(...t.map((c) => { const q = R[0] ? (s * R[0] > 0 ? c[0] : c[1]) : s * R[1] > 0 ? c[2] : c[3]; return Math.abs(q - (R[0] ? j.x : j.y)); })));
    j.enf = { k: 0, dura: 0.28 + 0.34 * puja, de: [j.x, j.y], a, cantell, alt: puja }; j.manera = 'enfila'; j.demanat = 0; j.vt = j.vn = 0; j.empeny = false; for (const k of j.trepitja) this.despren(k); j.trepitja = []; this.fets.push({ que: 'enfila', x: j.x, y: j.y, f: 1 }); return true;
  }
  private enfilant(dt: number, g: 0 | 1 | 2 | 3): void {
    const j = this.e.jo, q = j.enf!, D = AVALL[g], R = COSTAT[g]; q.k = Math.min(1, q.k + dt / q.dura); const s = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (q.k - a) / (b - a))); return k * k * (3 - 2 * k); }, n = s(0.05, 0.8), h = s(0.5, 1), dx = q.a[0] - q.de[0], dy = q.a[1] - q.de[1];
    const pn = (dx * D[0] + dy * D[1]) * n, pt = (dx * R[0] + dy * R[1]) * h; j.x = q.de[0] + D[0] * pn + R[0] * pt; j.y = q.de[1] + D[1] * pn + R[1] * pt; if (q.k >= 1) { j.enf = null; j.manera = 'terra'; j.aire = 0; }
  }
}
/** On és la cara d'una capsa que mira amunt, mesurat cap avall. */
function cara(c: Caixa, D: readonly [number, number]): number { return D[0] > 0 ? c[0] : D[0] < 0 ? -c[1] : D[1] > 0 ? c[2] : -c[3]; }
function max0(g: G): 0 | 1 | 2 | 3 { return g < 0 ? 0 : (g as 0 | 1 | 2 | 3); }
