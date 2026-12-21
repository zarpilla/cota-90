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
import type { Cosa } from './vida.ts';
export type G = -1 | 0 | 1 | 2 | 3;
export type NomG = 'avall' | 'dreta' | 'amunt' | 'esquerra' | 'cap';
const DE_NOM: Record<NomG, G> = { cap: -1, avall: 0, dreta: 1, amunt: 2, esquerra: 3 };
type Parell = readonly [number, number];
export const COSTAT: readonly Parell[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];        // el costat dret d'ella, per a cada gravetat
export const AVALL: readonly Parell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];         // cap on cau tot

export interface Dades {
  /** Una gravetat per a cada una: cada palanca gira només la de qui la toca. Les caixes, l'aigua i les plataformes van amb la del tram, que no canvia. */
  dues?: boolean;
  /** Amb poc pes (a dins del dipòsit, sota l'aigua): la gravetat d'aquest tram, d'1 avall. Se salta més alt i tot cau més a poc a poc. */
  pes?: number;
  nom: string; /** No és un puzle: un pou o un passadís que lliga dos trams. */ pas?: boolean; /** Girat com en un mirall: s'hi va cap a l'esquerra. */ mirall?: boolean; g: NomG; musica: string; frases?: string[]; /** Qui diu les frases, si ha de ser una de les dues (si no, la que es porta). */ parla?: Qui; /** Una conversa: qui diu cada frase, en el mateix ordre. Fins que arriba, l'Iri parla pel comunicador. */ diuen?: Qui[]; /** Les pistes del botó 💡, de menys a més (com a la 90): la primera, una idea; l'última, gairebé la solució. */ pistes?: string[]; nota?: string;
  /** Com és de difícil, de 1 a 5 (només per fer-les anar pujant; el joc no ho fa servir). */ valoracio?: { dificultat: number };
  /** De dalt a baix i d'esquerra a dreta, com al mapa: entre quines dues gravetats canvia cada palanca (`g`). */ palanques: [NomG, NomG][];
  /** Finestres a la paret del fons: [columna, fila, amplada, alçada]. */ finestres?: [number, number, number, number][];
  /** On va el número pintat a la paret del fons (el mig, en [columna, fila], i la mida, d'1 avall), si el lloc que es tria sol no es veu bé. */ numero?: [number, number, number];
  aigua?: { de: [number, number]; a: [number, number]; gruix: number };
  /** La sala de fora (91): quantes files, des de dalt, són a l'espai. Van lligades amb una corda (l'altra segueix la que es mou) i no se'n poden allunyar. */ fora?: number; /** La roda de la mànega, [columna, fila] del mig: s'hi agafen totes dues i gira. És el final. */ roda?: [number, number];
  /** Les caixes de fusible (`q` buida, `Q` plena), de dalt a baix i d'esquerra a dreta: quins raigs alimenten (els emissors, en el mateix ordre), quins apaguen quan són plenes (un tallacircuits) i si obren la porta. Un raig que no té cap caixa sempre és encès. */
  fusibles?: { raigs?: number[]; apaga?: number[]; obre?: boolean }[];
  /** El que s'hi mou sol, i on (src/vida.ts): cables, eines, gotes, vapor, ventiladors... i el que passa per fora. */ vida?: Cosa[];
  mapa: string[];
}
export interface Palanca { x: number; y: number; entre: [G, G] }
export interface Tanc { x0: number; x1: number; y0: number; y1: number; gruix: number }
export interface Ascensor { x0: number; x1: number; /** On té el terra, a baix i a dalt; de costat (`hor`), on té la vora esquerra a cada parada. */ ya: number; yb: number;
  /** La plataforma que va de costat: a quina alçada té el terra, i quina amplada fa. */ hor?: { y: number; w: number } }
/** Un emissor de raig, encastat a la paret (`>` `<` `^` `v`): tira un raig cap a `d` fins que topa amb el que és ple o amb un bloc. */
export interface Emissor { x: number; y: number; d: [number, number] }
/** Un raig, ara: d'on surt i fins on arriba (en caselles, de cantell a cantell). */
export interface Raig { t: number; x0: number; y0: number; x1: number; y1: number; d: [number, number]; /** Cap fusible no l'alimenta. */ apagat: boolean }
const EMISSOR: Record<string, [number, number]> = { '>': [1, 0], '<': [-1, 0], '^': [0, 1], v: [0, -1] };
export const es_emissor = (c: string): boolean => c in EMISSOR;
/** Una caixa de fusible: on és, de quin tram, si comença plena, quins emissors alimenta (índexs del tram) i si obre la porta. */
export interface Endoll { t: number; x: number; y: number; ple: boolean; raigs: number[]; apaga: number[]; obre: boolean }
export type Qui = 'vet' | 'iri';
export interface Tram { d: Dades; /** Els emissors de raig. */ emissors: Emissor[]; /** On espera l'Iri, a la sala on entra (la resclosa d'aire de fora). */ iri: [number, number] | null; /** Quin puzle és (0, si és un pas). */ num: number; mapa: string[]; finestres: [number, number, number, number][]; /** Cap on se'n surt. */ cap: [number, number]; ox: number; oy: number; W: number; H: number; g: G; palanques: Palanca[]; plaques: [number, number][]; portes: [number, number][]; /** La resclosa (`R`): la porta del dipòsit d'aigua. */ rescloses: [number, number][]; fragils: [number, number][]; caixes: [number, number][]; /** Les plataformes de carril, i cap on va el carril. */ carrils: [number, number, 0 | 1][]; ascensor: Ascensor | null; /** La gravetat del tram (1, la de sempre; menys, amb poc pes). */ pes: number; /** Una gravetat per a cada una. */ dues: boolean; /** Els tubs pneumàtics (`U` xucla, `u` treu; per parelles, en ordre de lectura). */ tubs: { de: [number, number]; a: [number, number] }[]; entrada: [number, number]; sortida: [number, number]; tanc: Tanc | null; /** El mig de la roda de la mànega. */ roda: [number, number] | null }
/** Un bloc solt: la casella on és (o on va) i on es veu ara. `o`: abans era una plataforma. */
export interface Bloc { id: number; o: boolean; /** Una plataforma de carril (`m`): només es mou al llarg del carril (0, de costat; 1, amunt i avall), cap on mana la gravetat, i no s'empeny. */ eix?: 0 | 1; t: number; c: [number, number]; x: number; y: number; v: number; emp: number; /** Empesa: a quina velocitat va. */ vp: number }
export interface Estat {
  t: number; g: G[]; blocs: Bloc[]; fora: number[];        // (fora: les plataformes que ja s'han desprès)
  /** L'altra, la que no es mou ara (o cap, abans que arribi l'Iri). Als passos va amb la que es mou (`amb`). */ altra: Jo | null;
  /** Quines caixes de fusible són plenes (totes les de l'estació). */ fusibles: boolean[];
  /** La porta de cada tram, oberta? (una porta oberta no es tanca mentre hi ha algú a tocar: no surt de les plaques, i s'ha de desar) */ portes: boolean[];
  /** L'aigua de cada tram: el rectangle que ocupa ara (x0, x1, y0, y1) i a quina velocitat es mou. */ aigua: { r: [number, number, number, number]; v: number }[];
  /** L'ascensor de cada tram: on és, a quina velocitat va, quanta estona fa que ella hi és a sobre i si ja ha fet el viatge. */
  asc: { y: number; v: number; k: number; fet: boolean }[];
  jo: Jo;
  /** A fora: per on ha passat la que es mou, des de l'altra fins a ella (la corda), i quant ha girat la roda (de 0 a 1). */ corda?: [number, number][]; roda?: number;
}
export type Manera = 'terra' | 'aire' | 'neda' | 'enfila' | 'flota' | 'escala' | 'penja' | 'fora';
export interface Jo { qui: Qui; /** La seva gravetat, si el tram en té una per a cada una. */ g?: G; /** Penjada (l'Iri): la casella de la barra. */ barra: [number, number] | null; /** S'acaba de deixar anar: encara no s'hi torna a agafar. */ solta: number; /** A quina banda de la roda és agafada (0, l'esquerra; 1, la dreta). */ roda?: 0 | 1; /** Porta un fusible (la Vet). */ fus: boolean; /** Va amb l'altra, en un pas: no es veu ni es mou. */ amb: boolean; x: number; y: number; vt: number; vn: number; manera: Manera; cara: 1 | -1; aire: number; demanat: number; forca: number; empeny: boolean; /** La caixa que empeny (id), o -1. */ duu: number; /** Acaba d'entrar al tram amb la fletxa premuda: no empeny res fins que la deixi anar. */ entra?: boolean; trepitja: number[]; enf: { k: number; dura: number; de: [number, number]; a: [number, number]; cantell: number; alt: number } | null }
export interface Entrada { dx: number; dy: number; salta: boolean; usa: boolean; /** Passa a moure l'altra. */ canvia?: boolean; /** Cap on va l'altra tota sola (`vaSola`). */ altra?: { dx: number; dy: number } }
export interface Fet { que: 'canvia' | 'roda' | 'espera' | 'penja' | 'fusible' | 'raig' | 'ascensor' | 'palanca' | 'salt' | 'terra' | 'terraFort' | 'enfila' | 'xap' | 'cop' | 'despren' | 'empeny' | 'porta' | 'tram' | 'fora' | 'caixa' | 'fi' | 'aigua' | 'tub'; x: number; y: number; f: number }

export const RX = 0.2, RY = 0.465;
export const VEL = 2.4;
const ACC = 16, ACC_AIRE = 6, GRAV = 30, SALT = 8.3, MAX_V = 15, COIOT = 0.08, ABANS = 0.14;      // (el salt arriba a 1,15 caselles)
/** Les barres (com a la 90): fins on arriben les mans des dels peus, a quina velocitat s'hi avança i el salt per deixar-les. */
export const MANS = 0.98; const VEL_PENJA = 1.7, SALT_PENJA = 6;
const ENFILA = 1.1, ENFILA_AIRE = 0.6, ENFILA_AIGUA = 0.85, DINS = 0.62;                        // fins on s'enfila; i quant té a dins de l'aigua
const B = 0.485, E = 1e-4, VEL_ESC = 2, ASC = 3.2;
const EMPENTA = 2.1, ARRENCA = 5, ESPERA = 0.2, EMPENY_D = 0.2;       // (i a quina distància de la caixa té el cos: on té els palmells, mesurat; és on hi topa)     // empènyer (com a Cota 90): la velocitat de la caixa, com arrenca, i quanta estona fa força abans

type Caixa = [x0: number, x1: number, y0: number, y1: number, b?: Bloc];

/** La corda que les lliga, a fora, i la roda de la mànega: el radi, a quina distància del mig s'hi agafen, quant gira i quanta estona. */
export const CORDA = 2.3, RODA = { r: 1.3, cos: 1.67, gira: -Math.PI * 1.5, dura: 6 };

const QUIETA: Entrada = { dx: 0, dy: 0, salta: false, usa: false };

export class Mon {
  trams: Tram[] = []; endolls: Endoll[] = []; e!: Estat; fets: Fet[] = []; private celles = new Map<number, { c: string; t: number }>();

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
      const llegeix = (cs: string) => { const r: [string, number, number][] = []; d.mapa.forEach((f, i) => [...f].forEach((q, x) => { if (cs.includes(q)) r.push([q, mir ? W - 1 - x : x, H - 1 - i]); })); return r; };      // (en ordre de lectura, com es numeren)
      const emissors = llegeix('><^v').map(([c, X, Y]) => { const [px, py] = a([X, Y]); return { x: px, y: py, d: [mir ? -EMISSOR[c][0] : EMISSOR[c][0], EMISSOR[c][1]] as [number, number] }; });
      llegeix('qQ').forEach(([c, X, Y], k) => { const [px, py] = a([X, Y]), f = d.fusibles?.[k]; this.endolls.push({ t, x: px, y: py, ple: c === 'Q', raigs: f?.raigs ?? [], apaga: f?.apaga ?? [], obre: !!f?.obre }); });
      const iri = troba('I').map(a)[0] ?? null;
      this.trams.push({ emissors, iri, d, num: d.pas ? 0 : ++num, mapa, cap, ox, oy, W, H, g: gir(d.g), entrada: a(s), sortida: a(x), plaques: troba('p').map(a), portes: troba('D').map(a), rescloses: troba('R').map(a), pes: d.pes ?? 1, dues: !!d.dues, tubs: troba('U').map(a).flatMap((p, k) => { const q = troba('u').map(a)[k]; return q ? [{ de: p, a: q }] : []; }), fragils: troba('o').map(a), caixes: troba('b').map(a), carrils: troba('m').map(([X, Y]) => { const f = d.mapa[H - 1 - Y], x0 = mir ? W - 1 - X : X, hor = '-m'.includes(f[x0 - 1] ?? '#') || '-m'.includes(f[x0 + 1] ?? '#'); const [px, py] = a([X, Y]); return [px, py, hor ? 0 : 1] as [number, number, 0 | 1]; }), ascensor,
        roda: d.roda ? [ox + d.roda[0] + 0.5, oy + H - d.roda[1] - 0.5] : null,
        finestres: (d.finestres ?? []).map(([c, f, W1, H1]) => [mir ? W - c - W1 : c, f, W1, H1]),
        palanques: troba('g').map((p, i) => ({ x: p[0] + ox + 0.5, y: p[1] + oy + 0.5, entre: d.palanques[i].map(gir) as [G, G] })),
        tanc: w && wx ? { x0: ox + wx[0], x1: ox + wx[1] + 1, y0: oy + H - 1 - w.a[1], y1: oy + H - w.de[1], gruix: w.gruix } : null });
      const X = a(x); on = [X[0] + cap[0], X[1] + cap[1]];
    }
    this.comenca(0);
  }

  /** Tot com al principi d'un tram (els d'abans, com si ja s'hi hagués passat). */
  /** Li ha caigut una caixa al cap (fins que torna a començar). */
  aixafada = false; /** La caixa que li ha caigut al cap: acaba de caure-hi a sobre, perquè es vegi què ha passat. */ private aixafa: { b: number; fet: number } | null = null;
  /** Una d'elles, a punt per entrar a un tram per (x, y). */
  private cos(qui: Qui, x: number, y: number, T: Tram, g: G): Jo {
    const j: Jo = { qui, barra: null, solta: 0, fus: false, amb: false, x: x + 0.5 + T.cap[0] * 0.05, y: y + 0.5, vt: 0, vn: 0, manera: g < 0 ? 'flota' : 'aire', cara: (g === 2) !== !!T.d.mirall ? -1 : 1, aire: 1, demanat: 0, forca: 0, empeny: false, duu: -1, trepitja: [], enf: null };
    if (g >= 0) { const [dx, dy] = AVALL[g]; j.x += dx * (0.5 - RY - 0.001); j.y += dy * (0.5 - RY - 0.001); }
    return j;
  }
  /** El tram on arriba l'Iri (o -1). */
  get arribaIri(): number { return this.trams.findIndex((T) => T.iri); }
  comenca(t: number): void {
    this.aixafada = false; this.aixafa = null;
    const T = this.trams[t], [ex, ey] = T.entrada, g = T.g; let id = 0;
    const blocs: Bloc[] = []; this.trams.forEach((q, i) => { q.caixes.forEach((c) => blocs.push({ id: id++, o: false, t: i, c: [...c], x: c[0] + 0.5, y: c[1] + 0.5, v: 0, emp: 0, vp: 0 })); q.carrils.forEach(([x, y, eix]) => blocs.push({ id: id++, o: false, eix, t: i, c: [x, y], x: x + 0.5, y: y + 0.5, v: 0, emp: 0, vp: 0 })); });
    const ai = this.arribaIri, altra = ai < 0 || t < ai ? null : T.iri ? this.cos('iri', T.iri[0], T.iri[1], T, g) : { ...this.cos('iri', ex, ey, T, g), amb: !T.num };
    if (altra && t === ai) { altra.x -= T.cap[0] * 0.05; altra.cara = -altra.cara as 1 | -1; }
    this.e = { t, altra, portes: this.trams.map(() => false), fusibles: this.endolls.map((q) => q.ple), g: this.trams.map((q) => q.g), blocs, fora: [], aigua: this.trams.map((q, i) => ({ r: q.tanc ? this.metaAigua(i, q.g, null) : [0, 0, 0, 0], v: 0 })), asc: this.trams.map((q) => ({ y: q.ascensor?.ya ?? 0, v: 0, k: 0, fet: false })),
      jo: this.cos('vet', ex, ey, T, g) };
    if (t === 0) { const j = this.e.jo; j.x += ex === T.ox ? 0.15 : ex === T.ox + T.W - 1 ? -0.15 : 0; j.y += ey === T.oy ? 0.15 : ey === T.oy + T.H - 1 ? -0.15 : 0; }      // (a l'entrada, la reixa és una mica endins: no hi surt enganxada)
    this.fets = [];
  }
  copia(): Estat { return structuredClone(this.e); }
  posa(e: Estat): void { this.e = structuredClone(e); this.fets = []; this.aixafada = false; this.aixafa = null; }

  get g(): G { return this.gDe(this.e.jo); }
  /** La gravetat d'una de les dues: la seva, si el tram en té una per a cada una; si no, la del tram. */
  gDe(j: Jo): G { return this.trams[this.e.t].dues && j.g !== undefined ? j.g : this.e.g[this.e.t]; }
  lletra(x: number, y: number): string { return this.celles.get(this.clau(x, y))?.c ?? ' '; }
  /** On va a parar l'aigua d'un tram amb una gravetat: a la paret del tanc cap on cau, amb el mateix volum (`gruix` és l'alçada que fa a baix). Sense gravetat, on era. */
  metaAigua(i: number, g: G, ara: [number, number, number, number] | null): [number, number, number, number] {
    const q = this.trams[i].tanc!, w = (q.gruix * (q.x1 - q.x0)) / (q.y1 - q.y0);
    return g === 0 ? [q.x0, q.x1, q.y0, q.y0 + q.gruix] : g === 2 ? [q.x0, q.x1, q.y1 - q.gruix, q.y1] : g === 1 ? [q.x1 - w, q.x1, q.y0, q.y1] : g === 3 ? [q.x0, q.x0 + w, q.y0, q.y1] : ara ?? [q.x0, q.x1, q.y0, q.y0 + q.gruix];
  }
  /** La placa d'un tram té alguna cosa a sobre? (totes) */
  premuda(i: number): boolean {
    const T = this.trams[i], fs = this.endolls.map((q, k) => [q, k] as const).filter(([q]) => q.t === i && q.obre), pl = T.plaques.length ? T.plaques.every(([x, y]) => this.trepitjada(x, y)) : null, fu = fs.length ? fs.some(([, k]) => this.e.fusibles[k]) : null;
    return (pl ?? true) && (fu ?? true) && (pl !== null || fu !== null);
  }
  /** Les dues, si hi ha l'altra (i no va amb ella). */
  cossos(): Jo[] { const a = this.e.altra; return a && !a.amb ? [this.e.jo, a] : [this.e.jo]; }
  oberta(i: number): boolean { return this.e.portes[i]; }
  /** No es mou res (ni hi ha un ascensor a punt de sortir). */
  quiet(): boolean { return this.cossos().every((j) => j === this.e.jo || j.manera === 'terra' || j.manera === 'penja' || j.manera === 'escala' || j.manera === 'flota' || (j.manera === 'neda' && Math.abs(j.vn) < 0.3)) && this.e.blocs.every((b) => !b.v && !b.emp) && this.e.aigua.every((a) => !a.v) && this.e.asc.every((a) => !a.v && !(a.k > 0 && !a.fet)); }
  /** És en una escala vertical? */
  escala(x: number, y: number): boolean { return this.lletra(Math.floor(x), Math.floor(y)) === 'H'; }
  /** La fletxa (dx, dy) és «amunt» per a ella, i amb aquesta fletxa ara salta (com a la 90): no si té una escala o, l'Iri, una barra a l'abast, que amunt hi va. */
  saltaAmunt(dx: number, dy: number): boolean {
    const j = this.e.jo, g0 = this.g; if (g0 < 0 || j.manera !== 'terra') return false;
    const g = g0 as 0 | 1 | 2 | 3, D = AVALL[g]; if (-(dx * D[0] + dy * D[1]) < 0.5) return false;
    return !this.escala(j.x, j.y) && !(j.qui === 'iri' && !j.solta && this.barraAMa(g, j.x, j.y, 0.6));
  }
  /** Una casella plena: la paret, una plataforma que encara hi és, una porta tancada, o la comporta que es tanca darrere d'ella. */
  ple(x: number, y: number): boolean {
    const q = this.celles.get(this.clau(x, y)); if (!q) { const T = this.trams[0]; return x === T.entrada[0] - T.cap[0] && (y === T.entrada[1] - T.cap[1] || y === T.entrada[1] + 1 - T.cap[1]); } const { c, t } = q;      // (per on ha entrat, ja és tancat: l'entrada fa dues caselles d'alt)
    return c === '#' || c in EMISSOR || (c === 'X' && t < this.e.t) || (c === 'D' && !this.e.portes[t]) || (c === 'R' && !this.resclosa(t, x, y)) || (c === 'o' && !this.e.fora.includes(this.clau(x, y)));
  }
  /** La resclosa d'un tram és oberta? S'obre quan algú hi és a tocar, però mai si l'aigua la toca (no en sortiria ni una gota); si hi ha algú a dins, no es tanca. */
  resclosa(t: number, x: number, y: number): boolean {
    const T = this.trams[t], a = (m: number) => this.cossos().some((q) => Math.abs(q.x - x - 0.5) < 0.5 + m && Math.abs(q.y - y - 0.5) < 0.5 + m); if (t !== this.e.t) return false; if (a(0.1)) return true;
    if (T.tanc) { const [x0, x1, y0, y1] = this.e.aigua[t].r, ox = Math.min(x + 1, x1) - Math.max(x, x0), oy = Math.min(y + 1, y1) - Math.max(y, y0); if (x1 > x0 && ((ox > 0.05 && oy > -0.05) || (oy > 0.05 && ox > -0.05))) return false; }          // (de cantonada no la toca)
    return a(0.9);
  }
  /** Una casella és tota a dins de l'aigua del tram? */
  mullada(t: number, x: number, y: number): boolean { const T = this.trams[t]; if (!T.tanc) return false; const [x0, x1, y0, y1] = this.e.aigua[t].r; return x >= x0 - 0.02 && x + 1 <= x1 + 0.02 && y >= y0 - 0.02 && y + 1 <= y1 + 0.02; }
  /** Una placa té pes a sobre: una caixa ben posada, o ella. */
  trepitjada(x: number, y: number): boolean { return this.e.blocs.some((b) => b.c[0] === x && b.c[1] === y && Math.abs(b.x - x - 0.5) + Math.abs(b.y - y - 0.5) < 0.1) || this.cossos().some((j) => j.x > x && j.x < x + 1 && j.y > y && j.y < y + 1); }
  /** Per on no passa cap caixa: el que és ple i les portes d'entrada i sortida. */
  private tapat(x: number, y: number): boolean { const c = this.lletra(x, y); return this.ple(x, y) || c === 'X' || c === 'S' || c === ' '; }
  clau(x: number, y: number): number { return (x + 500) * 1000 + y + 500; }
  private deClau(k: number): [number, number] { const x = Math.floor(k / 1000); return [x - 500, k - x * 1000 - 500]; }

  // --- Topades ---
  private caixes(x: number, y: number, hx: number, hy: number, ignora?: Set<Bloc>): Caixa[] {
    const r: Caixa[] = [];
    for (let i = Math.floor(x - hx + E); i <= Math.floor(x + hx - E); i++) for (let k = Math.floor(y - hy + E); k <= Math.floor(y + hy - E); k++) if (this.ple(i, k)) r.push([i, i + 1, k, k + 1]);
    this.trams.forEach((T, i) => { const q = T.ascensor; if (!q) return; const [a, b, py] = this.terraAsc(q, this.e.asc[i].y); if (x + hx > a + E && x - hx < b - E && y + hy > py - 0.3 + E && y - hy < py - E) r.push([a, b, py - 0.3, py]); });      // (el terra de l'ascensor)
    for (const b of this.e.blocs) if (!ignora?.has(b) && Math.abs(b.x - x) < B + hx - E && Math.abs(b.y - y) < B + hy - E) r.push([b.x - B, b.x + B, b.y - B, b.y + B, b]);
    return r;
  }
  private mides(g: G): [number, number] { return g === 1 || g === 3 ? [RY, RX] : [RX, RY]; }

  // --- El pas ---
  /** Alguna de les dues ja no hi és (ha caigut a fora, l'ha tocada un raig o li ha caigut una caixa al cap). */
  fora(): boolean { return this.cossos().some((j) => j.manera === 'fora'); }
  pas(dt: number, ent: Entrada): void {
    const e = this.e; if (this.fora()) { this.cauAlCap(dt); return; }
    if (ent.canvia && e.altra && !e.altra.amb && e.jo.manera !== 'enfila' && e.altra.manera !== 'enfila') { [e.jo, e.altra] = [e.altra, e.jo]; e.corda?.reverse(); this.fets.push({ que: 'canvia', x: e.jo.x, y: e.jo.y, f: 1 }); }
    const j = e.jo;
    if (ent.usa && j.manera !== 'enfila') this.usa();
    this.mouAigua(dt); this.mouBlocs(dt); this.mouAscensors(dt); if (this.fora()) return;          // (una caixa li ha caigut al cap)
    this.mouCos(dt, ent); const a = e.altra; if (a && !a.amb && this.trams[e.t].roda) this.estira(dt, a); else if (a && !a.amb) { e.jo = a; e.altra = j; this.mouCos(dt, ent.altra ? { ...QUIETA, ...ent.altra } : QUIETA); e.jo = j; e.altra = a; this.reten(a); }
    if (this.fora()) return;
    this.giraRoda(dt);
    const g = this.g;
    for (let i = 0; i < this.trams.length; i++) { const o = this.premuda(i), [x, y] = this.trams[i].portes[0] ?? [0, 0]; if (o === this.e.portes[i]) continue; if (!o && this.trams[i].portes.some(([a, b]) => this.cossos().some((q) => Math.abs(q.x - a - 0.5) < 0.75 && Math.abs(q.y - b - 0.5) < 1))) continue; this.e.portes[i] = o; this.fets.push({ que: 'porta', x, y, f: 1 }); }
    // passar de tram
    const s = this.trams[e.t + 1], [cx, cy] = this.trams[e.t].cap;
    if (s && (cx ? Math.abs(j.y - s.entrada[1] - 0.5) < 0.6 : Math.abs(j.x - s.entrada[0] - 0.5) < 0.6) && (j.x - s.entrada[0] - 0.5) * cx + (j.y - s.entrada[1] - 0.5) * cy >= 0 && j.manera !== 'enfila') {
      // (d'una sala se'n surt juntes: si l'altra no és a tocar de la porta, s'espera a la porta)
      const sx = this.trams[e.t].sortida, al = e.altra, juntes = !al || al.amb || (Math.abs(al.x - sx[0] - 0.5) < 1.6 && Math.abs(al.y - sx[1] - 0.5) < 1.2 && al.manera !== 'aire');
      if (!juntes) { const d = (j.x - s.entrada[0] - 0.5) * cx + (j.y - s.entrada[1] - 0.5) * cy + 0.02; j.x -= cx * d; j.y -= cy * d; j.vt = 0; if (!this.espera) this.fets.push({ que: 'espera', x: j.x, y: j.y, f: 1 }); this.espera = 0.6; }
      else {
        const abans = g, vx = abans < 0 ? j.vt : COSTAT[abans][0] * j.vt - AVALL[abans][0] * j.vn, vy = abans < 0 ? j.vn : COSTAT[abans][1] * j.vt - AVALL[abans][1] * j.vn;
        e.t++; j.g = s.dues ? e.g[e.t] : undefined; this.gira(this.g, vx, vy, abans); j.entra = true; this.fets.push({ que: 'tram', x: j.x, y: j.y, f: 1 });
        if (al) Object.assign(al, { g: j.g, x: j.x, y: j.y, vt: 0, vn: 0, manera: j.manera, cara: j.cara, barra: null, enf: null, duu: -1, empeny: false, trepitja: [], amb: !s.num });      // (als passos va amb ella; a la sala següent, entra darrere seu)
        if (al && s.iri) { const tancada = j.qui === 'iri' ? j : al, lliure = tancada === j ? al : j, ia = this.cos('iri', s.iri[0], s.iri[1], s, this.g); Object.assign(tancada, { x: ia.x, y: ia.y, manera: ia.manera, vt: 0, vn: 0, amb: false }); lliure.entra = true; if (tancada === j) { e.jo = lliure; e.altra = tancada; } }      // (a les separades, l'Iri ja hi és, tancada a la seva banda: entra per una altra resclosa d'aire)
        else if (s.iri) { const ia = this.cos('iri', s.iri[0], s.iri[1], s, this.g); ia.x -= s.cap[0] * 0.05; ia.cara = -ia.cara as 1 | -1; e.altra = ia; }      // (l'Iri, si s'hi arriba caminant: la mateixa que a comenca)
      }
    }
    this.espera = Math.max(0, this.espera - dt);
    const u = this.trams[this.trams.length - 1]; if (e.t === this.trams.length - 1 && (j.x - u.sortida[0] - 0.5) * u.cap[0] + (j.y - u.sortida[1] - 0.5) * u.cap[1] > 0.2 && Math.abs((j.x - u.sortida[0] - 0.5) * u.cap[1]) + Math.abs((j.y - u.sortida[1] - 0.5) * u.cap[0]) < 0.7) {
      const al = e.altra, juntes = !al || al.amb || (Math.abs(al.x - u.sortida[0] - 0.5) < 1.6 && Math.abs(al.y - u.sortida[1] - 0.5) < 1.2 && al.manera !== 'aire');      // (de l'última, també juntes)
      if (juntes) this.fets.push({ que: 'fi', x: j.x, y: j.y, f: 1 }); else { const d = (j.x - u.sortida[0] - 0.5) * u.cap[0] + (j.y - u.sortida[1] - 0.5) * u.cap[1] - 0.15; j.x -= u.cap[0] * d; j.y -= u.cap[1] * d; j.vt = 0; if (!this.espera) this.fets.push({ que: 'espera', x: j.x, y: j.y, f: 1 }); this.espera = 0.6; }
    }
  }
  private espera = 0;
  /** L'altra va sola cap a la porta, on ja l'esperen: el que fan totes dues en aquest pas, o null si no pot (no és al mateix pla, o li cal més que caminar). */
  vaSola(): Entrada | null {
    const { jo: j, altra: a, t } = this.e, T = this.trams[t]; if (!a || a.amb || T.roda || this.fora() || a.manera !== 'terra') return null;
    const g = this.gDe(a); if (g < 0 || g !== this.gDe(j)) return null; const R = COSTAT[g], sx = T.sortida[0] + 0.5, sy = T.sortida[1] + 0.5, d = (sx - a.x) * R[0] + (sy - a.y) * R[1], alt = Math.abs((sx - a.x) * R[1]) + Math.abs((sy - a.y) * R[0]); if (alt > 0.6) return null;
    const s = Math.abs(d) < 0.1 ? 0 : Math.sign(d), prop = Math.abs(d) < 1.3; return { dx: prop ? T.cap[0] : 0, dy: prop ? T.cap[1] : 0, salta: false, usa: false, altra: { dx: R[0] * s, dy: R[1] * s } };
  }
  /** Hi arribaria, sortint de com està tot ara? Ho prova amb les regles de debò, sense deixar-ne rastre: caminant recte, sense moure cap caixa ni trepitjar res que es desprengui. */
  potAnarSola(): boolean {
    if (!this.vaSola()) return false; const abans = this.copia(), fets = this.fets, espera = this.espera, caixes = () => JSON.stringify(this.e.blocs.map((b) => b.c)), c0 = caixes(); let be = false, parada = 0; this.fets = [];
    for (let k = 0; k < 900 && parada < 20; k++) { const ent = this.vaSola(), { x, y } = this.e.altra!; if (!ent) break; this.pas(1 / 60, ent); parada = this.e.altra && Math.hypot(this.e.altra.x - x, this.e.altra.y - y) > 0.005 ? 0 : parada + 1; if (this.fets.some((f) => f.que === 'tram' || f.que === 'fi')) { be = true; break; } if (this.fets.some((f) => f.que === 'despren' || f.que === 'raig' || f.que === 'caixa' || f.que === 'fora' || f.que === 'empeny' || f.que === 'tub') || caixes() !== c0) break; this.fets.length = 0; }
    this.posa(abans); this.fets = fets; this.espera = espera; return be;
  }
  /** Les que són a la porta del tram i no en surten perquè han d'esperar l'altra. */
  esperantSe(): Jo[] {
    const { jo: j, altra: al, t } = this.e, T = this.trams[t], [cx, cy] = T.cap, r: Jo[] = []; if (this.espera) r.push(j);
    if (al && !al.amb && Math.abs((al.x - T.sortida[0] - 0.5) * cx + (al.y - T.sortida[1] - 0.5) * cy + 0.02) < 0.01 && Math.abs((al.x - T.sortida[0] - 0.5) * cy) + Math.abs((al.y - T.sortida[1] - 0.5) * cx) < 0.6) r.push(al); return r;
  }
  /** L'altra (la que no es mou) no surt mai sola per la porta del tram: si la gravetat la hi porta, s'hi queda a tocar. */
  private reten(q: Jo): void {
    const T = this.trams[this.e.t], [cx, cy] = T.cap, [sx, sy] = T.sortida, al = (q.x - sx - 0.5) * cx + (q.y - sy - 0.5) * cy, de = Math.abs((q.x - sx - 0.5) * cy) + Math.abs((q.y - sy - 0.5) * cx);
    if (de < 0.6 && al > -0.02) { q.x -= cx * (al + 0.02); q.y -= cy * (al + 0.02); const g = this.gDe(q); if (g >= 0 && AVALL[g][0] * cx + AVALL[g][1] * cy > 0) { q.vn = Math.max(q.vn, 0); if (q.manera === 'aire') q.manera = 'terra'; }          /* (la comporta tancada li fa de terra: si no, l'altra no la tindria mai a punt per sortir) */ else if ((COSTAT[max0(g)][0] * cx + COSTAT[max0(g)][1] * cy) * q.vt > 0) q.vt = 0; }
  }
  /** El que fa una de les dues, la que és a `e.jo` ara: caminar, penjar-se, enfilar-se, nedar... i si la toca un raig o cau a fora. */
  private mouCos(dt: number, ent: Entrada): void {
    const e = this.e, j = e.jo, g = this.g; if (j.manera === 'fora') return; j.solta = Math.max(0, j.solta - dt); if (j.roda !== undefined) { this.alaRoda(dt, j); return; }
    if (g < 0) this.flota(dt, ent); else if (j.manera === 'enfila') this.enfilant(dt, g as 0); else if (j.manera === 'escala') this.escalant(dt, ent, g as 0); else if (j.manera === 'penja') this.penjant(dt, ent, g as 0); else this.camina(dt, ent, g as 0);
    const tb = j.manera === 'terra' || j.manera === 'aire' || j.manera === 'neda' ? this.trams[e.t].tubs.find((q) => this.xuclada(q.de, j.x, j.y) && !e.blocs.some((b) => (b.c[0] === q.a[0] && b.c[1] === q.a[1]) || (b.c[0] === q.de[0] && b.c[1] === q.de[1]))) : undefined; if (tb) this.xucla(j, tb.a);          // (si hi ha una caixa a la boca de sortida, el tub és embussat)
    if ((j.manera as Manera) !== 'fora' && this.trams[e.t].emissors.length && this.tocaRaig()) { j.manera = 'fora'; this.fets.push({ que: 'raig', x: j.x, y: j.y, f: 1 }); return; }
    const T = this.trams[e.t]; if ((j.manera as Manera) !== 'fora' && (j.x < T.ox - 3 || j.x > T.ox + T.W + 3 || j.y < T.oy - 2.5 || j.y > T.oy + T.H + 2.5)) { j.manera = 'fora'; this.fets.push({ que: 'fora', x: j.x, y: j.y, f: 1 }); }
  }

  /** Cap on bufa la boca d'un tub: cap a l'única casella buida del costat. */
  boca(x: number, y: number): [number, number] { return ([[0, 1], [1, 0], [-1, 0], [0, -1]] as [number, number][]).find(([dx, dy]) => !this.ple(x + dx, y + dy) && this.lletra(x + dx, y + dy) !== ' ') ?? [0, 1]; }
  /** La boca d'un tub la xucla? Si és a dins, o a davant de la boca (fins a 0,9 caselles del mig) i no gaire de través. */
  xuclada([x, y]: [number, number], px: number, py: number): boolean { const [dx, dy] = this.boca(x, y), rx = px - x - 0.5, ry = py - y - 0.5, al = rx * dx + ry * dy, de = Math.abs(rx * dy) + Math.abs(ry * dx); return al > -0.5 && al < 0.9 && de < 0.45; }
  /** El tub se l'endú: surt per l'altra boca, empesa enfora; després, la gravetat que hi hagi. */
  private xucla(j: Jo, [x, y]: [number, number]): void {
    const [dx, dy] = this.boca(x, y), g = this.g, V = 6, fora = !this.ple(x + dx, y + dy) ? 0.7 : 0; j.x = x + 0.5 + dx * fora; j.y = y + 0.5 + dy * fora;          // (surt ja una mica enfora de la boca: si no, amb la gravetat de través s'hi quedaria a dins)
    if (g < 0) { j.vt = dx * V; j.vn = dy * V; } else { j.vt = (dx * COSTAT[g][0] + dy * COSTAT[g][1]) * V; j.vn = -(dx * AVALL[g][0] + dy * AVALL[g][1]) * V; j.manera = 'aire'; j.aire = COIOT; }
    j.barra = null; j.enf = null; j.duu = -1; j.empeny = false; j.trepitja = this.deixaTot(j.trepitja); this.fets.push({ que: 'tub', x: j.x, y: j.y, f: 1 });
  }
  /** Els raigs d'un tram, ara: cada un, fins a la primera casella plena o fins al primer bloc que li passa pel mig. */
  raigs(t: number): Raig[] {
    const fs = this.endolls.map((q, k) => [q, k] as const).filter(([q]) => q.t === t);
    return this.trams[t].emissors.map((q, i) => {
      const [dx, dy] = q.d, cx = q.x + 0.5, cy = q.y + 0.5; let fi = 0.5;
      const seus = fs.filter(([f]) => f.raigs.includes(i)), talla = fs.some(([f, k]) => f.apaga.includes(i) && this.e.fusibles[k]); if (talla || (seus.length && !seus.some(([, k]) => this.e.fusibles[k]))) return { t, x0: cx + dx * 0.5, y0: cy + dy * 0.5, x1: cx + dx * 0.5, y1: cy + dy * 0.5, d: q.d, apagat: true };
      for (let k = 1; k < 200; k++) { const x = q.x + dx * k, y = q.y + dy * k; if (this.ple(x, y) || this.lletra(x, y) === ' ') { fi = k - 0.5; break; } fi = k + 0.5; }
      for (const b of this.e.blocs) { const al = (b.x - cx) * dx + (b.y - cy) * dy, de = Math.abs((b.x - cx) * dy) + Math.abs((b.y - cy) * dx); if (de < B && al > 0 && al - B < fi) fi = Math.max(0.5, al - B); }
      if (this.trams[t].tanc) { const [x0, x1, y0, y1] = this.e.aigua[t].r, dins = dx ? cy > y0 && cy < y1 : cx > x0 && cx < x1; if (dins && x1 > x0 && y1 > y0) { const al = dx ? ((dx > 0 ? x0 : x1) - cx) * dx : ((dy > 0 ? y0 : y1) - cy) * dy, surt = dx ? ((dx > 0 ? x1 : x0) - cx) * dx : ((dy > 0 ? y1 : y0) - cy) * dy; if (surt > 0 && al < fi) fi = Math.max(0.5, al); } }          // (l'aigua apaga el raig: s'atura on la troba)
      return { t, x0: cx + dx * 0.5, y0: cy + dy * 0.5, x1: cx + dx * fi, y1: cy + dy * fi, d: q.d, apagat: false };
    });
  }
  /** Un raig la toca? (amb una mica de marge: rasant, no) */
  private tocaRaig(): boolean {
    const j = this.e.jo, [hx, hy] = this.mides(max0(this.g)), m = 0.06;
    return this.raigs(this.e.t).some((r) => { if (r.apagat) return false; const xa = Math.min(r.x0, r.x1), xb = Math.max(r.x0, r.x1), ya = Math.min(r.y0, r.y1), yb = Math.max(r.y0, r.y1); return j.x + hx - m > xa && j.x - hx + m < xb && j.y + hy - m > ya && j.y - hy + m < yb; });
  }

  /** La caixa de fusible que té a mà (només la Vet, i si hi ha res a fer: treure'n el que hi ha o posar-hi el que porta). */
  endollAMa(): number {
    const j = this.e.jo; if (j.qui !== 'vet' || j.manera === 'enfila' || j.manera === 'escala' || j.manera === 'fora' || (j.manera === 'aire' && this.g >= 0)) return -1;
    return this.endolls.findIndex((q, k) => q.t === this.e.t && Math.abs(q.x + 0.5 - j.x) < 0.75 && Math.abs(q.y + 0.5 - j.y) < 0.95 && this.e.fusibles[k] !== j.fus);
  }
  /** La palanca que té a mà. */
  aMa(): Palanca | null { const j = this.e.jo; return j.manera === 'enfila' || j.manera === 'escala' || j.manera === 'fora' ? null : this.trams[this.e.t].palanques.find((p) => Math.abs(p.x - j.x) < 0.75 && Math.abs(p.y - j.y) < 0.95) ?? null; }
  /** La palanca que té a mà, si ara la pot fer servir (a l'aire només si no hi ha gravetat). */
  potUsar(): Palanca | null { return this.e.jo.manera === 'aire' && this.g >= 0 ? null : this.aMa(); }
  private usa(): void {
    if (this.rodaAMa()) { const j = this.e.jo, R = this.trams[this.e.t].roda!, al = this.e.altra?.roda; if (j.roda !== undefined) j.roda = undefined; else { j.roda = al !== undefined ? (al ? 0 : 1) : j.x > R[0] ? 1 : 0; j.vt = j.vn = 0; this.fets.push({ que: 'roda', x: R[0], y: R[1], f: 0 }); } return; }
    const k = this.endollAMa(); if (k >= 0) { const q = this.endolls[k]; this.e.fusibles[k] = !this.e.fusibles[k]; this.e.jo.fus = !this.e.jo.fus; this.fets.push({ que: 'fusible', x: q.x + 0.5, y: q.y + 0.5, f: this.e.fusibles[k] ? 1 : 0 }); return; }
    const p = this.potUsar(); if (!p) return;
    const abans = this.g, nova = abans === p.entre[0] ? p.entre[1] : p.entre[0];
    if (this.trams[this.e.t].dues) { this.e.jo.g = nova; this.fets.push({ que: 'palanca', x: p.x, y: p.y, f: 1 }); this.gira(nova, 0, 0, abans); return; }          // (una gravetat per a cada una: només la seva)
    this.e.g[this.e.t] = nova; this.fets.push({ que: 'palanca', x: p.x, y: p.y, f: 1 });
    for (const b of this.e.blocs) if (b.t === this.e.t) b.v = 0;
    this.gira(nova, 0, 0, abans); const a = this.e.altra, j = this.e.jo; if (a && !a.amb) { this.e.jo = a; this.e.altra = j; this.gira(nova, 0, 0, abans); this.e.jo = j; this.e.altra = a; }
  }
  /** Ella passa a una altra gravetat: es posa dreta d'una altra manera, i si no hi cap, s'aparta una mica de la paret. */
  private gira(g: G, vx: number, vy: number, abans: G): void {
    const j = this.e.jo; j.enf = null; j.empeny = false; j.duu = -1; j.aire = 1; if (j.barra) { j.barra = null; j.solta = 0.3; if (j.manera === 'penja') j.manera = 'aire'; } j.trepitja = g === abans ? j.trepitja : this.deixaTot(j.trepitja);
    if (g < 0) { j.manera = 'flota'; j.vt = vx; j.vn = vy; return; }
    j.vt = vx * COSTAT[g][0] + vy * COSTAT[g][1]; j.vn = -(vx * AVALL[g][0] + vy * AVALL[g][1]); if (g !== abans) j.manera = 'aire';
    const [hx, hy] = this.mides(g);
    for (let r = 0; r < 0.5 && this.caixes(j.x, j.y, hx, hy).length; r += 0.02) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (!this.caixes(j.x + a, j.y + b, hx, hy).length) { j.x += a; j.y += b; r = 1; break; }
  }

  // --- L'aigua i els blocs ---
  private mouAigua(dt: number): void {
    this.trams.forEach((T, i) => { if (!T.tanc) return; const a = this.e.aigua[i], meta = this.metaAigua(i, this.e.g[i], a.r), falta = Math.max(...meta.map((m, k) => Math.abs(m - a.r[k])));
      if (falta < 0.002) { a.r = meta; a.v = 0; return; }
      a.v += 17 * dt; const p = a.v * dt; a.r = a.r.map((v, k) => v + Math.sign(meta[k] - v) * Math.min(Math.abs(meta[k] - v), p)) as [number, number, number, number];          // (cada vora hi va a la mateixa velocitat: cau com un bloc i, de costat, s'escampa)
      if (p >= falta) { if (a.v > 2) { const g = max0(this.e.g[i]), [dx, dy] = AVALL[g]; this.fets.push({ que: 'aigua', x: dx > 0 ? meta[0] : dx < 0 ? meta[1] : (meta[0] + meta[1]) / 2, y: dy > 0 ? meta[2] : dy < 0 ? meta[3] : (meta[2] + meta[3]) / 2, f: a.v }); } a.r = meta; a.v = 0; } });
  }
  private mouBlocs(dt: number): void {
    const e = this.e, [hx, hy] = this.mides(this.g), cs = this.cossos();
    const pos = (b: Bloc) => { const [dx, dy] = AVALL[max0(e.g[b.t])]; return -(b.c[0] * dx + b.c[1] * dy); };
    for (const b of [...e.blocs].sort((p, q) => pos(p) - pos(q))) {
      const g = e.g[b.t], mx = b.c[0] + 0.5, my = b.c[1] + 0.5, dx = mx - b.x, dy = my - b.y, d = Math.abs(dx) + Math.abs(dy);
      if (b.emp) { b.vp = Math.min(EMPENTA, b.vp + ARRENCA * dt); const p = b.vp * dt; if (d <= p) { b.x = mx; b.y = my; b.emp = 0; } else { b.x += Math.sign(dx) * p; b.y += Math.sign(dy) * p; } continue; }
      if (e.jo.duu !== b.id) b.vp = 0;
      const tb = b.eix === undefined && d < 0.05 ? this.trams[b.t].tubs.find((q) => q.de[0] === b.c[0] && q.de[1] === b.c[1] && !e.blocs.some((r) => r.c[0] === q.a[0] && r.c[1] === q.a[1])) : undefined;
      // (surt una casella enfora de la boca; si allà hi ha algú o alguna cosa, s'espera a l'entrada)
      if (tb) { const [bx, by] = this.boca(...tb.a), fx = tb.a[0] + bx, fy = tb.a[1] + by, lliure = !this.tapat(fx, fy) && !e.blocs.some((r) => r.c[0] === fx && r.c[1] === fy) && !cs.some((q) => Math.abs(q.x - fx - 0.5) < 0.9 && Math.abs(q.y - fy - 0.5) < 0.9); if (lliure) { b.c = [fx, fy]; b.x = fx + 0.5; b.y = fy + 0.5; b.v = 0; this.fets.push({ que: 'tub', x: b.x, y: b.y, f: 1 }); } continue; }
      if (g < 0) continue;
      const sura = b.eix === undefined && this.mullada(b.t, b.c[0], b.c[1]);          // (una caixa sura: si l'aigua l'agafa, puja fins a la superfície; i no hi entra)
      const [ax, ay] = AVALL[g], gx = (b.eix === 1 ? 0 : ax) * (sura ? -1 : 1), gy = (b.eix === 0 ? 0 : ay) * (sura ? -1 : 1); if (!gx && !gy) { b.v = 0; continue; }          // (la plataforma de carril, si la gravetat no va pel carril, no es mou)
      const queda = dx * gx + dy * gy, nx = b.c[0] + gx, ny = b.c[1] + gy;
      const buit = !this.tapat(nx, ny) && (b.eix === undefined || '-|mp'.includes(this.lletra(nx, ny))) && (sura || b.eix !== undefined || !this.mullada(b.t, nx, ny)) && !e.blocs.some((q) => q !== b && q.c[0] === nx && q.c[1] === ny), j = cs.find((q) => Math.abs(nx + 0.5 - q.x) < 0.5 + hx - 0.08 && Math.abs(ny + 0.5 - q.y) < 0.5 + hy - 0.03)          /* (de costat, si només la frega, no l'aixafa) */, ella = !!j, lliure = buit && !ella;
      if (queda < 0.02 + b.v * dt && buit && j && j.manera !== 'fora') { j.manera = 'fora'; this.aixafada = true; this.aixafa = { b: b.id, fet: 0 }; this.fets.push({ que: 'caixa', x: j.x, y: j.y, f: 1 }); }          // (com a la 90: una caixa que cau i la troba a sota li cau al cap, i torna a començar)
      if (queda < 0.02 + b.v * dt && lliure) { b.c = [nx, ny]; }
      else if (queda <= E) { b.v = d > 1e-3 ? 1e-3 : 0; if (d > 1e-3) { const p = Math.min(d, 3 * dt); b.x += Math.sign(dx) * Math.min(Math.abs(dx), p); b.y += Math.sign(dy) * Math.min(Math.abs(dy), p); } continue; }          // (si ha sortit una mica de la casella, hi torna: una caixa que surava i ja no sura)
      const pes = this.trams[b.t].pes; b.v = Math.min(MAX_V * (pes < 1 ? 0.4 : 1), b.v + GRAV * pes * dt); const p = b.v * dt, falta = (b.c[0] + 0.5 - b.x) * gx + (b.c[1] + 0.5 - b.y) * gy;
      if (p >= falta) { b.x = b.c[0] + 0.5; b.y = b.c[1] + 0.5; const f = b.v; if (f > 1.5) this.fets.push({ que: 'cop', x: b.x, y: b.y, f }); b.v = 0; } else { b.x += gx * p; b.y += gy * p; }
    }
    e.blocs = e.blocs.filter((b) => { const T = this.trams[b.t]; return b.y > T.oy - 7 && b.y < T.oy + T.H + 7 && b.x > T.ox - 9 && b.x < T.ox + T.W + 9; });
  }
  /** La caixa que l'ha aixafada cau fins al cap d'ella (que s'ajup): mitja casella, i un cop. */
  private cauAlCap(dt: number): void {
    const q = this.aixafa, b = q && this.e.blocs.find((c) => c.id === q.b); if (!q || !b || q.fet >= 0.45) return; const [gx, gy] = AVALL[max0(this.e.g[b.t])];
    b.v = Math.min(MAX_V, b.v + GRAV * dt); const p = Math.min(b.v * dt, 0.45 - q.fet); q.fet += p; b.x += gx * p; b.y += gy * p; if (q.fet >= 0.45) { this.fets.push({ que: 'cop', x: b.x, y: b.y, f: Math.max(4, b.v) }); b.v = 0; }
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
    const T = this.trams[this.e.t]; if (!T.d.fora) return;
    // (a fora no hi ha parets: si s'allunya massa, la corda de servei la fa tornar; i si l'altra és agafada a la roda, la seva)
    const x0 = T.ox + 1.5, x1 = T.ox + T.W - 2, y1 = T.oy + T.H - 1.5; j.vt += ((j.x < x0 ? x0 - j.x : j.x > x1 ? x1 - j.x : 0) * 12) * dt; if (j.y > y1) j.vn += (y1 - j.y) * 12 * dt;
    const a = this.e.altra, R = T.roda; if (a?.roda !== undefined && R) { const dx = R[0] - j.x, dy = R[1] - j.y, d = Math.hypot(dx, dy); if (d > 3.6) { j.vt += (dx / d) * (d - 3.6) * 14 * dt; j.vn += (dy / d) * (d - 3.6) * 14 * dt; } }
  }
  /** A fora, l'altra va darrere de la que es mou, lligada amb la corda i pel mateix camí: així no s'encalla enlloc. */
  private estira(dt: number, a: Jo): void {
    const e = this.e, j = e.jo, c = (e.corda ??= []); a.manera = 'flota'; if (a.roda !== undefined) { this.alaRoda(dt, a); c.length = 0; return; } if (j.roda !== undefined) { a.vt *= 1 - dt; a.vn *= 1 - dt; a.vt = a.vn = 0; return; }
    const u = c[c.length - 1] ?? [a.x, a.y]; if (Math.hypot(u[0] - j.x, u[1] - j.y) > 0.25) c.push([j.x, j.y]);
    let llarg = 0, x = a.x, y = a.y; for (const [px, py] of [...c, [j.x, j.y]]) { llarg += Math.hypot(px - x, py - y); x = px; y = py; }
    let pas = Math.max(0, llarg - CORDA) * (1 - Math.exp(-dt * 2.2)); const ax = a.x, ay = a.y;
    while (pas > 1e-6) { const p = c[0] ?? [j.x, j.y], d = Math.hypot(p[0] - a.x, p[1] - a.y); if (d <= pas) { a.x = p[0]; a.y = p[1]; pas -= d; if (!c.length) break; c.shift(); } else { a.x += ((p[0] - a.x) / d) * pas; a.y += ((p[1] - a.y) / d) * pas; pas = 0; } }
    a.vt = (a.x - ax) / dt; a.vn = (a.y - ay) / dt; if (Math.abs(a.vt) > 0.2) a.cara = a.vt > 0 ? 1 : -1;
  }
  /** Quant ha girat la roda, en radiants (arrenca i s'atura a poc a poc). */
  angleRoda(): number { const k = this.e.roda ?? 0; return k * k * (3 - 2 * k) * RODA.gira; }
  /** Agafada a la roda: va cap al seu lloc i hi volta. */
  private alaRoda(dt: number, j: Jo): void {
    const R = this.trams[this.e.t].roda!, q = this.angleRoda() + (j.roda ? 0 : Math.PI), k = this.e.roda ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 5), [x, y] = [R[0] + Math.cos(q) * RODA.cos, R[1] + Math.sin(q) * RODA.cos];
    j.manera = 'flota'; j.vt = j.vn = 0; j.x += (x - j.x) * k; j.y += (y - j.y) * k; j.cara = j.roda ? -1 : 1;
  }
  /** Té la roda a l'abast (o ja hi és agafada i encara no gira)? */
  rodaAMa(): boolean { const j = this.e.jo, R = this.trams[this.e.t].roda; return !!R && !this.e.roda && (j.roda !== undefined || Math.hypot(j.x - R[0], j.y - R[1]) < 2.7); }
  /** Amb totes dues agafades, la roda cedeix i gira; quan ha donat la volta, s'ha acabat. */
  private giraRoda(dt: number): void {
    const e = this.e, j = e.jo, a = e.altra, R = this.trams[e.t].roda; if (!R || j.roda === undefined || a?.roda === undefined || (e.roda ?? 0) >= 1) return;
    if (!e.roda && this.cossos().some((q) => Math.hypot(q.x - R[0] - (q.roda ? 1 : -1) * RODA.cos, q.y - R[1]) > 0.12)) return;
    if (!e.roda) this.fets.push({ que: 'roda', x: R[0], y: R[1], f: 1 }); e.roda = Math.min(1, (e.roda ?? 0) + dt / RODA.dura); if (e.roda >= 1) this.fets.push({ que: 'fi', x: R[0], y: R[1], f: 1 });
  }
  /** Fins on arriba l'aigua per sobre dels seus peus (negatiu, si no la toca). I a quina velocitat es mou. */
  private aigua(g: G): { fons: number; v: number } | null {
    const T = this.trams[this.e.t], q = T.tanc, j = this.e.jo; if (!q || g < 0) return null;
    const [x0, x1, y0, y1] = this.e.aigua[this.e.t].r, U = [-AVALL[g][0], -AVALL[g][1]], R = COSTAT[g], de = (x: number, y: number, v: readonly number[]) => x * v[0] + y * v[1];
    const cs = [de(x0, y0, R), de(x1, y1, R)], on = de(j.x, j.y, R); if (on < Math.min(...cs) - 0.05 || on > Math.max(...cs) + 0.05) return null;
    const m = this.metaAigua(this.e.t, g, this.e.aigua[this.e.t].r), hs = [de(x0, y0, U), de(x1, y1, U)], baix = Math.min(...hs), peus = de(j.x, j.y, U) - RY;
    const dalt = Math.min(Math.max(...hs), Math.max(de(m[0], m[2], U), de(m[1], m[3], U)));          // (mentre l'aigua corre, la superfície és la d'on anirà a parar: qui neda cau amb l'aigua, no se l'emporta a l'altra punta)
    return peus + 2 * RY < baix || peus > dalt ? null : { fons: dalt - peus, v: 0 };
  }
  /** La barra que l'Iri té a l'abast de les mans (o null). Les mans, a MANS dels peus; la barra, al mig de la casella. */
  private barraAMa(g: 0 | 1 | 2 | 3, x = this.e.jo.x, y = this.e.jo.y, marge = 0.22, ample = 0.42): [number, number] | null {
    const U = [-AVALL[g][0], -AVALL[g][1]], k = MANS - RY, hx = x + U[0] * k, hy = y + U[1] * k, bx = Math.floor(hx), by = Math.floor(hy);
    if (this.lletra(bx, by) !== '=') return null; const al = (hx - bx - 0.5) * U[0] + (hy - by - 0.5) * U[1], de = Math.abs((hx - bx - 0.5) * U[1]) + Math.abs((hy - by - 0.5) * U[0]);
    return Math.abs(al) < marge && de <= ample ? [bx, by] : null;
  }
  /** S'agafa a una barra (l'Iri): les mans, a la barra. */
  private agafa(b: [number, number], g: 0 | 1 | 2 | 3): void {
    const j = this.e.jo, U = [-AVALL[g][0], -AVALL[g][1]], k = MANS - RY, cx = b[0] + 0.5 - U[0] * k, cy = b[1] + 0.5 - U[1] * k;
    if (U[0]) j.x = cx; else j.y = cy; j.barra = b; j.manera = 'penja'; j.vt = j.vn = 0; j.empeny = false; j.duu = -1; j.trepitja = this.deixaTot(j.trepitja); this.fets.push({ que: 'penja', x: j.x, y: j.y, f: 1 });
  }
  /** Penjada (l'Iri): avança amb les mans per les barres del costat; avall o Espai, es deixa anar; Espai amb una fletxa, salta. */
  private penjant(dt: number, ent: Entrada, g: 0 | 1 | 2 | 3): void {
    const j = this.e.jo, R = COSTAT[g], D = AVALL[g], [hx, hy] = this.mides(g), d = Math.max(-1, Math.min(1, ent.dx * R[0] + ent.dy * R[1])), u = -(ent.dx * D[0] + ent.dy * D[1]);
    const deixa = (salt: boolean) => { j.barra = null; j.manera = 'aire'; j.solta = salt ? 0.2 : 0.35; j.vn = salt ? SALT_PENJA : 0; j.vt = salt ? d * VEL : 0; if (salt) this.fets.push({ que: 'salt', x: j.x, y: j.y, f: 0 });          /* (f: 0, des d'una barra: no hi ha terra que faci pols) */ };
    if (u < -0.5 || (ent.salta && Math.abs(d) < 0.1)) { deixa(false); return; }
    if (ent.salta) { deixa(true); return; }
    if (Math.abs(d) > 0.1) j.cara = d > 0 ? 1 : -1;
    j.vt = d * VEL_PENJA; const p = j.vt * dt, nx = j.x + R[0] * p, ny = j.y + R[1] * p, b = this.barraAMa(g, nx + R[0] * Math.sign(p) * 0.15, ny + R[1] * Math.sign(p) * 0.15, 0.05, 0.5);
    if (p && b && !this.caixes(nx, ny, hx, hy).length) { j.x = nx; j.y = ny; j.barra = b; } else j.vt = 0;
    if (!this.barraAMa(g, j.x, j.y, 0.05, 0.5)) deixa(false);
  }
  private camina(dt: number, ent: Entrada, g: 0 | 1 | 2 | 3): void {
    const e = this.e, j = e.jo, R = COSTAT[g], D = AVALL[g], [hx, hy] = this.mides(g), d = Math.max(-1, Math.min(1, ent.dx * R[0] + ent.dy * R[1]));
    const w = this.aigua(g), neda = !!w && w.fons > DINS - 0.08; j.empeny = false;
    if (ent.salta) j.demanat = ABANS; j.demanat = Math.max(0, j.demanat - dt);
    if (Math.abs(d) > 0.1) j.cara = d > 0 ? 1 : -1; else j.entra = false;
    const u = -(ent.dx * D[0] + ent.dy * D[1]);
    if (j.qui === 'iri' && !j.solta && (j.manera === 'aire' || ((j.manera === 'terra' || j.manera === 'neda') && u > 0.5))) { const b = this.barraAMa(g, j.x, j.y, j.manera === 'aire' ? 0.22 : 0.6);          /* (des de terra o nedant, amb la fletxa amunt) */ if (b) { this.agafa(b, g); return; } }
    if (!neda && (u > 0.5 || (u < -0.5 && j.manera === 'aire')) && this.escala(j.x, j.y)) { j.manera = 'escala'; j.vt = j.vn = 0; j.empeny = false; j.duu = -1; j.trepitja = this.deixaTot(j.trepitja); return; }
    if (neda && j.manera !== 'neda') { if (j.manera === 'aire') this.fets.push({ que: 'xap', x: j.x, y: j.y, f: Math.abs(j.vn) }); j.manera = 'neda'; } else if (!neda && j.manera === 'neda') j.manera = 'aire';
    const cap = Math.abs(d) > 0.1 ? d : j.manera === 'aire' && Math.abs(j.vt) > 0.8 ? Math.sign(j.vt) : 0;          // (a l'aire, si ha deixat anar la fletxa però encara hi va, també s'hi agafa)
    if (cap && (j.demanat > 0 || neda || (j.manera === 'aire' && j.vn < 4)) && this.provaEnfilar(cap > 0 ? 1 : -1, g, neda)) return;
    const vel = neda ? 1.8 : VEL; if (j.manera !== 'aire' || Math.abs(d) > 0.1) j.vt += (d * vel - j.vt) * Math.min(1, dt * (neda ? 5 : j.manera === 'terra' ? ACC : ACC_AIRE));          // (a l'aire, sense fletxa, no es frena: el salt fa el que havia de fer)
    j.aire = j.manera === 'terra' ? 0 : j.aire + dt;
    if (j.demanat > 0 && j.aire < COIOT && !neda) { j.vn = SALT; j.manera = 'aire'; j.aire = COIOT; j.demanat = 0; this.fets.push({ que: 'salt', x: j.x, y: j.y, f: 1 }); }
    if (neda) { const falta = w!.fons - DINS; j.vn += (Math.min(1, falta) * 30 - (j.vn - w!.v * 0.6) * 6) * dt; j.vn = Math.max(-7, Math.min(5, j.vn)); } else { const pes = this.trams[this.e.t].pes; j.vn = Math.max(-MAX_V * (pes < 1 ? 0.4 : 1), j.vn - GRAV * pes * dt); }
    // de costat: topar i empènyer
    const ja = new Set(this.caixes(j.x, j.y, hx, hy).flatMap((c) => (c[4] ? [c[4]] : [])));          // (un bloc que ja té a sobre no la tanca)
    const pt = j.vt * dt, tx = j.duu >= 0 && this.segueix(d, g, hx, hy, ja, dt) ? [] : this.caixes(j.x + R[0] * pt, j.y + R[1] * pt, hx, hy, ja);
    if (j.duu < 0) {
      const peus = j.x * D[0] + j.y * D[1] + RY, esglao = tx.length ? peus - Math.min(...tx.map((c) => cara(c, D))) : 0;          // (un graonet de no res, com el d'una caixa al seu forat: hi passa per sobre)
      if (tx.length && esglao > 0 && esglao < 0.06 && !this.caixes(j.x + R[0] * pt - D[0] * esglao, j.y + R[1] * pt - D[1] * esglao, hx, hy, ja).length) { j.x += R[0] * pt - D[0] * esglao; j.y += R[1] * pt - D[1] * esglao; j.forca = 0; }
      else if (!tx.length) { j.x += R[0] * pt; j.y += R[1] * pt; j.forca = 0; }
      else {
        const b = tx.length === 1 ? tx[0][4] : undefined, s = pt > 0 ? 1 : -1;
        if (b && j.manera === 'terra' && d * s > 0.5 && !j.entra) { j.empeny = true; j.forca += dt; j.vt = 0; if (j.forca > ESPERA && !b.emp && !b.v && this.potAnar(b, s, g)) { j.duu = b.id; this.arrenca(b, s, g); this.segueix(d, g, hx, hy, ja, dt); } }
        else { j.vt = 0; j.forca = 0; }
      }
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
  /** Una caixa pot anar a la casella del costat: no hi ha res, ni cap altra caixa a sobre seu. */
  private potAnar(b: Bloc, s: number, g: 0 | 1 | 2 | 3): boolean {
    const R = COSTAT[g], D = AVALL[g], n = [b.c[0] + R[0] * s, b.c[1] + R[1] * s], sobre = [b.c[0] - D[0], b.c[1] - D[1]], sota = [b.c[0] + D[0], b.c[1] + D[1]];
    const aguanta = this.tapat(sota[0], sota[1]) || this.e.blocs.some((q) => q !== b && q.c[0] === sota[0] && q.c[1] === sota[1]);          // (a l'aire no s'empeny: primer ha de caure)
    const altra = this.e.altra, hiEs = altra && !altra.amb && Math.floor(altra.x) === n[0] && Math.floor(altra.y) === n[1];
    return b.eix === undefined && !b.v && aguanta && !hiEs && !this.tapat(n[0], n[1]) && !this.e.blocs.some((q) => (q.c[0] === n[0] && q.c[1] === n[1]) || (q.c[0] === sobre[0] && q.c[1] === sobre[1]));
  }
  private arrenca(b: Bloc, s: number, g: 0 | 1 | 2 | 3): void { const R = COSTAT[g]; b.c = [b.c[0] + R[0] * s, b.c[1] + R[1] * s]; b.emp = s; this.fets.push({ que: 'empeny', x: b.x, y: b.y, f: s }); }
  /** Empenyent (com a Cota 90): hi va enganxada fins al final de la casella; si encara empeny i la caixa hi cap, una altra. Torna fals si la deixa. */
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
