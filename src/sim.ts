/**
 * Les regles del joc, sense cap dibuix: es poden fer córrer al navegador o en un programa (eines/comprova.ts).
 * Unitats: una casella = 1. X cap a la dreta, Y amunt, (0,0) a baix a l'esquerra. La x d'un bloc és la del seu costat
 * esquerre; la de la jugadora, la del mig; les y, sempre la de sota.
 * Gravetat: les y de l'estat són «cap on cau tot»: si la gravetat és girada (e.girat), la y = 0 és el sostre. Per saber on
 * és una cosa a la pantalla, `mon(y, alt)`. Les caselles del mapa i les peces fixes sempre són en coordenades de pantalla.
 * Què hi ha a cada sala i què fa cada peça és a sales/*.json; els materials dels blocs, a dades/materials.json.
 */
import materials from '../dades/materials.json' with { type: 'json' };

export const W = 20, H = 11, DT = 1 / 60;
export const AMPLE = 0.5, ALT = 0.9;
const CAMINA = 3.2, A_LAIRE = 2.9, G = 22, SALT = 7.9;
const GRAO = 0.4;                // una caixa que sura es pot pujar a la vora, si només li falta això
const EMPENTA = 2.2, ESPERA = 0.12;
const VEL_AIGUA = 0.9, VEL_PLAT = 1.3, VEL_PLATAFORMA = 1.8;
const FONDARIA = 0.75;           // amb més aigua que això, no fa peu
const CAIGUDA = 2.6;             // des de més amunt, es fa mal
const PES_JO = 1;
const EPS = 1e-4;

export type Material = keyof typeof materials;
export const MATERIALS: Record<Material, { sura: boolean; pes: number; calat?: number; condueix?: boolean; reflecteix?: string; color: string }> = materials;
type Cap = 'dreta' | 'esquerra' | 'amunt' | 'avall';
export type Peca =
  | { tipus: 'roda'; mou: string[] }                          // cada cop que gira, aquestes basses passen al nivell següent
  | { tipus: 'palanca'; gravetat?: boolean; commuta?: string[]; mou?: string[] }   // gira la gravetat, engega i apaga raigs, o mou plataformes
  | { tipus: 'plataforma'; recorregut: [number, number] }     // va i torna (caselles a la dreta, caselles amunt) amb el que porti a sobre
  | { tipus: 'placa'; obre: string[] }                        // mentre hi ha pes a sobre
  | { tipus: 'receptor'; obre: string[] }                     // mentre hi toca la llum (massís)
  | { tipus: 'motor'; obre: string[] }                        // mentre li arriba el corrent (massís)
  | { tipus: 'font' }                                         // d'on surt el corrent (massís)
  | { tipus: 'raig'; mena: 'llum' | 'camera'; cap: Cap; corrent?: boolean }   // massís; la càmera atrapa qui hi passa
  | { tipus: 'plat'; parella: string; puja: number }          // contrapès: quan la parella pesa més, aquest puja (o baixa, si és negatiu)
  | { tipus: 'reixa'; cal?: 'una' | 'tot' }                   // s'obre amb una de les coses que l'obren, o les demana totes
  | { tipus: 'bloc'; material: Material };
export interface Sala {
  nom: string;
  qui: 'iri' | 'vet';
  ambient: string;               // com és la sala: dades/ambients.json
  mapa: string[];                // # massís, % reixeta (massís, però hi passa la llum), - cable dins del massís, = cable a
                                 // l'aire, . buit, S entrada, X sortida; la resta de lletres, a `peces`
  peces: Record<string, Peca>;
  basses: { id: string; x0: number; x1: number; nivells: number[] }[];   // comença al primer nivell
  pistes: string[];
  sense_caigudes?: boolean;      // aquí es cau a poc a poc i ningú no es fa mal (sales amb gravetat)
  sense_solucio_si_falta: string[];   // peces imprescindibles: ho comprova eines/comprova.ts
}
export interface Entrada { dir: -1 | 0 | 1; salta: boolean; usa: boolean }
export interface Bloc { material: Material; x: number; y: number; vy: number; desti: number | null }
export interface Estat {
  x: number; y: number; vx: number; vy: number; cara: -1 | 1; terra: boolean; sobre: number;   // sobre: el bloc que trepitja, o -1
  coiot: number; cim: number; empeny: number; blocs: Bloc[]; nivells: number[]; fases: number[]; obertes: string[];
  alerta: -1 | 0 | 1;              // ha empès cap aquí i encara no ha deixat anar: no camina més enllà de la vora
  mogudes: string[]; avanc: number[];   // plataformes: les lletres que són (o van) a l'altra punta, i quantes caselles ha fet cadascuna
  girat: boolean; apagats: string[]; plats: number[];          // plats: quant s'ha desplaçat cada parella de contrapesos
  mal: '' | 'aigua' | 'caiguda' | 'vista'; fet: boolean;
}
export interface Tram { x0: number; y0: number; x1: number; y1: number }
export interface Raig { mena: 'llum' | 'camera'; trams: Tram[]; toca: [number, number] | null }
export type So = 'salt' | 'roda' | 'palanca' | 'empeny' | 'porta';
interface Fixa { x: number; y: number; lletra: string }
const VEC: Record<Cap, [number, number]> = { dreta: [1, 0], esquerra: [-1, 0], amunt: [0, 1], avall: [0, -1] };

export class Mon {
  tiles: string[][] = [];          // [y][x], de pantalla: el caràcter si és massís, '' si no
  cables: boolean[][] = [];
  fixes: Fixa[] = [];              // totes les peces que no es mouen
  comandaments: Fixa[] = [];       // rodes i palanques
  reixes: Fixa[] = [];
  parelles: { a: number; b: number; y: number; yb: number; puja: number }[] = [];
  plataformes: { i: number; lletra: string; x: number; y: number; dx: number; dy: number; llarg: number }[] = [];
  sortida: [number, number] = [0, 0];
  e: Estat;
  sala: Sala;
  succeeix: (s: So) => void = () => {};
  private obridors = new Map<string, Fixa[]>();

  constructor(sala: Sala) {
    this.sala = sala;
    const blocs: Bloc[] = []; let s: [number, number] = [1, 4];
    const plats = new Map<string, number>();
    const falla = (t: string): never => { throw new Error(`${sala.nom}: ${t}`); };
    if (sala.mapa.length !== H || sala.mapa.some((f) => f.length !== W)) falla(`el mapa ha de fer ${W}×${H}`);
    for (let y = 0; y < H; y++) {
      this.tiles[y] = []; this.cables[y] = [];
      for (let x = 0; x < W; x++) {
        const c = sala.mapa[H - 1 - y][x];
        this.tiles[y][x] = '#%-'.includes(c) ? c : '';
        this.cables[y][x] = c === '-' || c === '=';
        if (c === 'S') s = [x, y];
        else if (c === 'X') this.sortida = [x, y];
        else if (!'#%-=.'.includes(c)) {
          const p = sala.peces[c] ?? falla(`la lletra «${c}» del mapa no és a «peces»`);
          const f = { x, y, lletra: c };
          if (p.tipus === 'bloc') blocs.push({ material: p.material, x, y, vy: 0, desti: null });
          else if (p.tipus === 'plataforma') {
            const [dx, dy] = p.recorregut, llarg = Math.abs(dx) + Math.abs(dy);
            if (dx && dy) falla(`la plataforma «${c}» només pot anar en línia recta`);
            this.plataformes.push({ i: blocs.length, lletra: c, x, y, dx: Math.sign(dx), dy: Math.sign(dy), llarg });
            blocs.push({ material: 'plat', x, y, vy: 0, desti: null });
          } else if (p.tipus === 'plat') { plats.set(c, blocs.length); blocs.push({ material: 'plat', x, y, vy: 0, desti: null }); }
          else {
            this.fixes.push(f);
            if (p.tipus === 'roda' || p.tipus === 'palanca') this.comandaments.push(f);
            else if (p.tipus === 'reixa') this.reixes.push(f);
            else if (p.tipus !== 'placa') this.tiles[y][x] = c;
          }
        }
      }
    }
    for (const [l, p] of Object.entries(sala.peces)) {
      if (p.tipus === 'roda') for (const id of p.mou) if (!sala.basses.some((b) => b.id === id)) falla(`cap bassa es diu «${id}»`);
      if ('obre' in p) for (const r of p.obre) {
        if (sala.peces[r]?.tipus !== 'reixa') falla(`«${r}» no és cap reixa`);
        this.obridors.set(r, [...(this.obridors.get(r) ?? []), ...this.fixes.filter((f) => f.lletra === l)]);
      }
      if (p.tipus === 'plat' && p.puja > 0) {
        const a = plats.get(l), b = plats.get(p.parella);
        if (a !== undefined && b !== undefined) this.parelles.push({ a, b, y: blocs[a].y, yb: blocs[b].y, puja: p.puja });
      }
      if (p.tipus === 'palanca' && p.gravetat && sala.basses.length) falla('gravetat i aigua no poden anar juntes');
      if (p.tipus === 'palanca' && p.gravetat && this.plataformes.length) falla('gravetat i plataformes no poden anar juntes');
      if (p.tipus === 'palanca') for (const m of p.mou ?? []) if (sala.peces[m]?.tipus !== 'plataforma') falla(`«${m}» no és cap plataforma`);
    }
    this.e = {
      x: s[0] + 0.5, y: s[1], vx: 0, vy: 0, cara: 1, terra: true, sobre: -1, coiot: 0, cim: s[1], empeny: 0, blocs,
      nivells: sala.basses.map((b) => b.nivells[0]), fases: sala.basses.map(() => 0), obertes: [], alerta: 0, girat: false, apagats: [],
      mogudes: [], avanc: this.plataformes.map(() => 0), plats: this.parelles.map(() => 0), mal: '', fet: false,
    };
  }

  copia(): Estat { const e = this.e; return { ...e, nivells: [...e.nivells], fases: [...e.fases], obertes: [...e.obertes], apagats: [...e.apagats], plats: [...e.plats], mogudes: [...e.mogudes], avanc: [...e.avanc], blocs: e.blocs.map((b) => ({ ...b })) }; }

  /** D'una y de l'estat a la de pantalla, per a una cosa d'aquesta alçada (o al revés: és el mateix). */
  mon(y: number, alt: number): number { return this.e.girat ? H - y - alt : y; }

  private tancada(cx: number, cy: number): boolean { return this.reixes.some((r) => r.x === cx && r.y === cy && !this.e.obertes.includes(r.lletra)); }
  massis(cx: number, cy: number): boolean {
    if (cx < 0 || cx >= W || cy < 0 || cy >= H) return true;
    const y = this.mon(cy, 1);
    return this.tiles[y][cx] !== '' || this.tancada(cx, y);
  }

  /** El nivell de l'aigua a la x, o null si allà no hi ha cap bassa. */
  aigua(x: number): number | null {
    const i = this.sala.basses.findIndex((b) => x >= b.x0 && x < b.x1);
    return i < 0 ? null : this.e.nivells[i];
  }
  aiguaQuieta(): boolean { return this.sala.basses.every((b, i) => Math.abs(this.e.nivells[i] - b.nivells[this.e.fases[i]]) < EPS); }
  quiet(): boolean { return this.aiguaQuieta() && this.plataformes.every((_, k) => this.e.avanc[k] === this.meta(k)) && this.e.blocs.every((b) => b.desti === null && Math.abs(b.vy) < EPS); }

  private meta(k: number): number { const p = this.plataformes[k]; return this.e.mogudes.includes(p.lletra) ? p.llarg : 0; }

  /** La roda o la palanca que té a l'abast (o null). Només des de terra, o dreta damunt d'una caixa. */
  aMa(): Fixa | null {
    const e = this.e;
    if (!e.terra) return null;
    return this.comandaments.find(({ x, y }) => Math.abs(x + 0.5 - e.x) < 1 && Math.abs(this.mon(y, 1) - e.y) < 0.5) ?? null;
  }

  /** Les caselles (de pantalla) on arriba el corrent: cables, caixes de metall i aigua que es toquen. */
  corrent(): Set<number> {
    const out = new Set<number>(), cua: [number, number][] = [];
    for (const f of this.fixes) if (this.sala.peces[f.lletra].tipus === 'font') { cua.push([f.x, f.y]); out.add(f.y * W + f.x); }
    if (!cua.length) return out;
    const condueix = (x: number, y: number): boolean => {
      if (x < 0 || x >= W || y < 0 || y >= H) return false;
      if (this.cables[y][x]) return true;
      if (this.fixes.some((f) => { const t = this.sala.peces[f.lletra]; return f.x === x && f.y === y && (t.tipus === 'motor' || (t.tipus === 'raig' && t.corrent)); })) return true;
      if (this.e.blocs.some((b) => b.desti === null && MATERIALS[b.material].condueix && Math.abs(b.x - x) < 0.1 && Math.abs(this.mon(b.y, 1) - y) < 0.2)) return true;
      const n = this.aigua(x + 0.5);
      return n !== null && n > y + 0.6 && this.tiles[y][x] === '';
    };
    while (cua.length) {
      const [x, y] = cua.pop()!;
      for (const [dx, dy] of Object.values(VEC)) { const k = (y + dy) * W + x + dx; if (!out.has(k) && condueix(x + dx, y + dy)) { out.add(k); cua.push([x + dx, y + dy]); } }
    }
    return out;
  }

  /** Per on passa cada raig ara mateix, en coordenades de pantalla. */
  raigs(corrent = this.corrent()): Raig[] {
    const out: Raig[] = [];
    const blocs = this.e.blocs.map((b) => ({ x: b.x, y: this.mon(b.y, 1), m: MATERIALS[b.material] }));
    for (const f of this.fixes) {
      const p = this.sala.peces[f.lletra];
      if (p.tipus !== 'raig' || this.e.apagats.includes(f.lletra) || (p.corrent && !corrent.has(f.y * W + f.x))) continue;
      let [dx, dy] = VEC[p.cap], x = f.x + 0.5 + dx * 0.5, y = f.y + 0.5 + dy * 0.5, ultim = -1;
      const r: Raig = { mena: p.mena, trams: [], toca: null };
      for (let volta = 0; volta < 12; volta++) {
        // el primer massís, casella a casella
        let cx = Math.floor(x + dx * 0.01), cy = Math.floor(y + dy * 0.01);
        while (cx >= 0 && cx < W && cy >= 0 && cy < H && (this.tiles[cy][cx] === '' || this.tiles[cy][cx] === '%') && !this.tancada(cx, cy)) { cx += dx; cy += dy; }
        let d = dx ? (dx > 0 ? cx - x : x - cx - 1) : dy > 0 ? cy - y : y - cy - 1, qui = -1;
        blocs.forEach((b, i) => {
          if (i === ultim) return;
          const [c, lat, a] = dx ? [b.x, b.y, y] : [b.y, b.x, x];
          if (a <= lat || a >= lat + 1) return;
          const k = dx ? (dx > 0 ? c - x : x - c - 1) : dy > 0 ? c - y : y - c - 1;
          if (k > -0.02 && k < d) { d = k; qui = i; }
        });
        const mir = qui >= 0 ? blocs[qui].m.reflecteix : undefined;
        if (mir) d += 0.5;
        const nx = x + dx * d, ny = y + dy * d;
        r.trams.push({ x0: x, y0: y, x1: nx, y1: ny });
        if (!mir) { if (qui < 0) r.toca = [cx, cy]; break; }
        [dx, dy] = mir === '/' ? [dy, dx] : [-dy, -dx];
        x = nx; y = ny; ultim = qui;
      }
      out.push(r);
    }
    return out;
  }

  private xoca(x: number, y: number): number | 'mur' | null {
    const x0 = x - AMPLE / 2 + EPS, x1 = x + AMPLE / 2 - EPS, y0 = y + EPS, y1 = y + ALT - EPS;
    for (let cx = Math.floor(x0); cx <= Math.floor(x1); cx++) for (let cy = Math.floor(y0); cy <= Math.floor(y1); cy++) if (this.massis(cx, cy)) return 'mur';
    const i = this.e.blocs.findIndex((b) => x1 > b.x && x0 < b.x + 1 && y1 > b.y && y0 < b.y + 1);
    return i < 0 ? null : i;
  }

  private terraSota(x: number, y: number): boolean {
    return this.massis(Math.floor(x), Math.floor(y - 0.5)) || this.e.blocs.some((b) => b.desti === null && x >= b.x && x <= b.x + 1 && Math.abs(b.y + 1 - y) < 0.2);
  }

  private potAnar(i: number, dir: number): boolean {
    const b = this.e.blocs[i], tx = b.x + dir;
    if (b.material === 'plat' || b.desti !== null || Math.abs(b.vy) > EPS) return false;
    if (this.e.blocs.some((c, j) => j !== i && Math.abs(c.x - b.x) < 1 - EPS && c.y >= b.y + 0.5 && c.y < b.y + 1.05)) return false;   // en té un a sobre
    const cy = Math.floor(b.y + EPS), amunt = Math.ceil(b.y - EPS);
    let y = b.y;
    if (this.massis(tx, cy)) { if (amunt - b.y > GRAO || amunt === cy || this.massis(tx, amunt)) return false; y = amunt; }
    else if (this.massis(tx, Math.floor(y + 1 - EPS))) return false;
    if (this.e.blocs.some((c, j) => j !== i && Math.abs(c.x - tx) < 1 - EPS && c.y < y + 1 - EPS && c.y + 1 > y + EPS)) return false;
    b.y = y; b.desti = tx;
    return true;
  }

  /** El que hi ha damunt d'un bloc, i damunt d'això... (i si la jugadora hi és). */
  private carrega(i: number, out: Set<number> = new Set()): Set<number> {
    const b = this.e.blocs[i];
    this.e.blocs.forEach((c, j) => { if (!out.has(j) && j !== i && c.desti === null && c.material !== 'plat' && Math.abs(c.x - b.x) < 0.5 && Math.abs(c.y - b.y - 1) < 0.1) { out.add(j); this.carrega(j, out); } });
    return out;
  }

  private mouPlataformes(): void {
    const e = this.e;
    this.plataformes.forEach((p, k) => {
      const meta = this.meta(k), d = meta - e.avanc[k];
      if (!d) return;
      const pas = Math.sign(d) * Math.min(Math.abs(d), VEL_PLATAFORMA * DT), b = e.blocs[p.i];
      const van = this.carrega(p.i), porta = e.sobre === p.i || van.has(e.sobre), mx = p.dx * pas, my = p.dy * pas;
      // Si alguna cosa li barra el pas, s'espera
      const grup = new Set([p.i, ...van]);
      const toca = (x: number, y: number, w: number, h: number) => e.blocs.some((c, j) => !grup.has(j) && !this.plataformes.some((q) => q.i === j && q.lletra === p.lletra) && c.x < x + w - 0.02 && c.x + 1 > x + 0.02 && c.y < y + h - 0.02 && c.y + 1 > y + 0.02);
      const mur = (x: number, y: number, w: number, h: number) => { for (const cx of [Math.floor(x + 0.02), Math.floor(x + w - 0.02)]) for (const cy of [Math.floor(y + 0.02), Math.floor(y + h - 0.02)]) if (this.massis(cx, cy)) return true; return false; };
      for (const j of grup) { const c = e.blocs[j]; if (toca(c.x + mx, c.y + my, 1, 1) || (j !== p.i && mur(c.x + mx, c.y + my, 1, 1))) return; }
      if (porta) { if (mur(e.x + mx - AMPLE / 2, e.y + my, AMPLE, ALT)) return; }
      else for (const j of grup) { const c = e.blocs[j]; if (e.x - AMPLE / 2 < c.x + mx + 0.98 && e.x + AMPLE / 2 > c.x + mx + 0.02 && e.y < c.y + my + 0.98 && e.y + ALT > c.y + my + 0.02) return; }
      e.avanc[k] = Math.abs(d) <= Math.abs(pas) + EPS ? meta : e.avanc[k] + pas;
      b.x = p.x + p.dx * e.avanc[k]; b.y = p.y + p.dy * e.avanc[k];
      for (const j of van) { e.blocs[j].y += my; e.blocs[j].x = b.x; }
      if (porta) { e.x += mx; e.y += my; e.cim = e.y; }
    });
  }

  private mouBlocs(): void {
    const e = this.e;
    this.mouPlataformes();
    // Els contrapesos: baixa el que pesa més. Una caixa compta fins que n'ha sortit del tot
    const pes = (i: number): number => e.blocs.reduce((s, c, j) => (j !== i && Math.abs(c.x - e.blocs[i].x) < 1 - EPS && Math.abs(c.y - e.blocs[i].y - 1) < 0.1 ? s + MATERIALS[c.material].pes + pes(j) : s), e.sobre === i ? PES_JO : 0);
    this.parelles.forEach((p, k) => {
      const dif = pes(p.b) - pes(p.a), d = Math.min(p.puja, Math.max(0, e.plats[k] + Math.sign(dif) * VEL_PLAT * DT)), v = (d - e.plats[k]) / DT;
      e.plats[k] = d;
      const a = e.blocs[p.a], b = e.blocs[p.b];
      a.y = p.y + d; b.y = p.yb - d; a.vy = v; b.vy = -v;
    });
    e.blocs.map((_, i) => i).sort((i, j) => e.blocs[i].y - e.blocs[j].y).forEach((i) => {
      const b = e.blocs[i];
      if (b.material === 'plat') return;
      if (b.desti !== null) {
        const d = b.desti - b.x, pas = EMPENTA * DT;
        if (Math.abs(d) <= pas) { b.x = b.desti; b.desti = null; b.vy = -0.01; }   // (-0.01: abans de tornar-la a empènyer, que caigui si ha de caure)
        else b.x += Math.sign(d) * pas;
        return;
      }
      let terra = 0, carregat = false;
      for (let y = Math.floor(b.y + EPS) - 1; y >= 0; y--) if (this.massis(b.x, y)) { terra = y + 1; break; }
      e.blocs.forEach((c, j) => {
        if (j === i || Math.abs(c.x - b.x) >= 1 - EPS) return;
        if (c.y < b.y) terra = Math.max(terra, c.y + 1); else if (c.y < b.y + 1.05) carregat = true;
      });
      const n = this.aigua(b.x + 0.5), m = MATERIALS[b.material], sura = m.sura && !carregat && n !== null ? n - (m.calat ?? 0.3) : -Infinity;
      const repos = Math.max(terra, sura);
      if (b.y > repos + EPS) {
        // (si és l'aigua o un contrapès que baixa, el segueix; si cau, accelera)
        if (b.y - repos < 0.05 && b.vy > -2) { b.y = repos; b.vy = 0; }
        else { b.vy -= G * DT; b.y += b.vy * DT; if (b.y <= repos) { b.y = repos; b.vy = 0; } }
      } else { b.y = Math.min(repos, b.y + 2 * DT); b.vy = 0; }
    });
  }

  private activa(f: Fixa, corrent: Set<number>, raigs: Raig[]): boolean {
    const e = this.e, t = this.sala.peces[f.lletra].tipus;
    if (t === 'motor') return corrent.has(f.y * W + f.x);
    if (t === 'receptor') return raigs.some((r) => r.mena === 'llum' && r.toca?.[0] === f.x && r.toca[1] === f.y);
    const y = this.mon(f.y, 1);
    return e.blocs.some((b) => Math.abs(b.x - f.x) < 0.5 && Math.abs(b.y - y) < 0.1) || (Math.abs(e.x - f.x - 0.5) < 0.6 && Math.abs(e.y - y) < 0.1);
  }
  /** Quines peces que obren reixes estan activades (per dibuixar-les). */
  actives(corrent = this.corrent(), raigs = this.raigs(corrent)): Set<Fixa> {
    return new Set(this.fixes.filter((f) => 'obre' in this.sala.peces[f.lletra] && this.activa(f, corrent, raigs)));
  }

  pas(t: Entrada): void {
    const e = this.e;
    if (e.mal || e.fet) return;
    // 1 · Rodes, palanques i aigua
    const ma = t.usa && this.quiet() ? this.aMa() : null;
    if (ma) {
      const p = this.sala.peces[ma.lletra];
      if (p.tipus === 'roda') this.sala.basses.forEach((b, i) => { if (p.mou.includes(b.id)) e.fases[i] = (e.fases[i] + 1) % b.nivells.length; });
      if (p.tipus === 'palanca') {
        for (const l of p.commuta ?? []) e.apagats = e.apagats.includes(l) ? e.apagats.filter((o) => o !== l) : [...e.apagats, l];
        for (const l of p.mou ?? []) e.mogudes = e.mogudes.includes(l) ? e.mogudes.filter((o) => o !== l) : [...e.mogudes, l];
        if (p.gravetat) {
          e.y = H - e.y - ALT; for (const b of e.blocs) { b.y = H - b.y - 1; b.vy = -0.01; }
          e.girat = !e.girat; e.terra = false; e.sobre = -1; e.vy = 0; e.cim = e.y;
        }
      }
      this.succeeix(p.tipus === 'roda' ? 'roda' : 'palanca');
    }
    this.sala.basses.forEach((b, i) => {
      const d = b.nivells[e.fases[i]] - e.nivells[i], pas = VEL_AIGUA * DT;
      e.nivells[i] = Math.abs(d) <= pas ? b.nivells[e.fases[i]] : e.nivells[i] + Math.sign(d) * pas;
    });
    // 2 · Els blocs (i qui hi va a sobre)
    this.mouBlocs();
    if (e.sobre >= 0) { const b = e.blocs[e.sobre]; if (Math.abs(b.x + 0.5 - e.x) < 0.5 + AMPLE / 2) e.y = b.y + 1; }
    // 3 · El que obre les reixes (que no es tanquen mentre hi hagi algú a sota)
    const corrent = this.corrent();
    let raigs = this.raigs(corrent);
    for (const l of new Set(this.reixes.map((r) => r.lletra))) {
      const p = this.sala.peces[l], qui = this.obridors.get(l) ?? [];
      const oberta = e.obertes.includes(l), si = (f: Fixa) => this.activa(f, corrent, raigs);
      const obre = qui.length > 0 && (p.tipus === 'reixa' && p.cal === 'tot' ? qui.every(si) : qui.some(si));
      const ocupada = this.reixes.some((r) => { const y = this.mon(r.y, 1); return r.lletra === l && ((Math.abs(e.x - r.x - 0.5) < 0.5 + AMPLE / 2 && e.y < y + 1 && e.y + ALT > y)
        || e.blocs.some((b) => Math.abs(b.x - r.x) < 1 && Math.abs(b.y - y) < 1)); });
      if (obre === oberta || (!obre && ocupada)) continue;
      e.obertes = obre ? [...e.obertes, l] : e.obertes.filter((o) => o !== l);
      raigs = this.raigs(corrent);
      this.succeeix('porta');
    }
    // 4 · Salt
    e.coiot = e.terra ? 0.07 : Math.max(0, e.coiot - DT);
    if (t.salta && e.coiot > 0) { e.vy = SALT; e.terra = false; e.sobre = -1; e.coiot = 0; e.cim = e.y; this.succeeix('salt'); }
    // 5 · De costat, i empènyer
    e.vx = t.dir * (e.terra ? CAMINA : A_LAIRE);
    if (t.dir) e.cara = t.dir;
    if (t.dir !== e.alerta) e.alerta = 0;
    // (qui empeny una caixa al buit no hi cau al darrere: s'atura a la vora fins que deixa anar i hi torna)
    if (e.alerta && e.terra && !this.terraSota(e.x + e.vx * DT, e.y)) e.vx = 0;
    if (e.vx) {
      const nx = e.x + e.vx * DT, q = this.xoca(nx, e.y);
      if (q === null) { e.x = nx; e.empeny = Math.max(0, e.empeny - DT); }
      else {
        const vora = q === 'mur' ? (t.dir > 0 ? Math.floor(nx + AMPLE / 2) : Math.ceil(nx - AMPLE / 2)) : (t.dir > 0 ? e.blocs[q].x : e.blocs[q].x + 1);
        const x = vora - t.dir * AMPLE / 2;
        if ((x - e.x) * t.dir >= 0 && this.xoca(x, e.y) === null) e.x = x;
        e.vx = 0;
        if (q !== 'mur' && e.terra) {
          const b = e.blocs[q];
          e.empeny += DT;
          if (b.desti === null && e.sobre !== q && b.y + 1 - e.y > 0.45 && e.empeny > ESPERA && this.potAnar(q, t.dir)) { e.alerta = t.dir; this.succeeix('empeny'); }
        } else e.empeny = 0;
      }
    } else e.empeny = 0;
    // 6 · Amunt i avall
    e.vy = Math.max(e.vy - G * DT, this.sala.sense_caigudes ? -7 : -30);
    const ny = e.y + e.vy * DT, q = this.xoca(e.x, ny);
    const abans = e.terra;
    if (q === null) { e.y = ny; e.terra = false; e.sobre = -1; if (abans) e.cim = e.y; e.cim = Math.max(e.cim, e.y); }
    else if (e.vy <= 0) {
      e.y = q === 'mur' ? Math.floor(ny + EPS) + 1 : e.blocs[q].y + 1;
      e.vy = 0; e.terra = true; e.sobre = q === 'mur' ? -1 : q;
      if (e.cim - e.y > CAIGUDA && !this.sala.sense_caigudes) e.mal = 'caiguda';
      e.cim = e.y;
    } else e.vy = 0;
    // 7 · L'aigua, les càmeres i la sortida
    const n = this.aigua(e.x);
    if (n !== null && n - e.y > FONDARIA) e.mal = 'aigua';
    const y0 = this.mon(e.y, ALT) + 0.05, y1 = y0 + ALT - 0.1, x0 = e.x - AMPLE / 2 + 0.05, x1 = e.x + AMPLE / 2 - 0.05;
    for (const r of raigs) if (r.mena === 'camera') for (const s of r.trams)
      if (Math.min(s.x0, s.x1) < x1 && Math.max(s.x0, s.x1) > x0 && Math.min(s.y0, s.y1) < y1 && Math.max(s.y0, s.y1) > y0) e.mal = 'vista';
    if (e.terra && Math.abs(e.x - this.sortida[0] - 0.5) < 0.3 && Math.abs(e.y - this.mon(this.sortida[1], 1)) < 0.1) e.fet = true;
  }

  /** Un moment on es pot tornar sense por de tornar a caure al mateix lloc. */
  segur(): boolean { const e = this.e; return e.terra && !e.mal && this.quiet() && (this.aigua(e.x) ?? -1) < e.y; }
}
