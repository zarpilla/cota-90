/**
 * Les regles del joc, sense cap dibuix: es poden fer córrer al navegador o en un programa (eines/comprova.ts).
 * Unitats: una casella = 1. X cap a la dreta, Y amunt, (0,0) a baix a l'esquerra. La x d'un bloc és la del seu costat
 * esquerre; la de la jugadora, la del mig; les y, sempre la de sota.
 * Gravetat: les y de l'estat són «cap on cau tot»: si la gravetat és girada (e.girat), la y = 0 és el sostre. Per saber on
 * és una cosa a la pantalla, `mon(y, alt)`. Les caselles del mapa i les peces fixes sempre són en coordenades de pantalla.
 * Moure's és com fer-ho de debò: agafa velocitat i s'atura a poc a poc, salta baix, i per pujar s'agafa a la vora i s'enfila.
 * Una caixa s'empeny tota una casella, i qui l'empeny hi va enganxada; com més pesa, més a poc a poc.
 * Poden ser dues a la mateixa sala: `e` és la que porta qui juga i `e.altra`, la que s'espera (també pesa, cau i la veuen).
 * Què hi ha a cada sala i què fa cada peça és a sales/*.json; els materials dels blocs, a dades/materials.json.
 */
import materials from '../dades/materials.json' with { type: 'json' };

export const W = 20, H = 11, DT = 1 / 60;
export const AMPLE = 0.5, ALT = 0.9;
const CAMINA = 3.1, G = 22;
const AGAFA = 20, FRENA = 26, GIRA_AIRE = 5;       // acceleració en arrencar, en aturar-se i a l'aire
const G_JO = 18, SALT = 5.3, SALT_PARADA = 2.3, PREPARA = 0.1;   // salta 0,78 amunt; parada, primer s'ajup
const ABAST_TERRA = 1.3, ABAST_AIRE = 0.5;       // fins on arriba amb les mans per enfilar-se, des dels peus
const ABAST_AJUDA = 2.25, A_PROP = 1.35;         // amb l'altra agenollada: fins on arriba, i de com de lluny la pot fer servir
const ESGLAO = 0.42;                             // a quina alçada li posa el peu, a l'esquena
export const AJUPIDA = 0.45;                     // quant fa d'alt, agenollada: només per a les càmeres
const BAIXA = 1.3;                                 // qui surt caminant d'una vora no es llança: es deixa caure
const ATERRA = 0.2;                                // si cau de més d'una casella, aquest temps no es mou
const GRAO = 0.4;                // una caixa que sura es pot pujar a la vora, si només li falta això
const EMPENTA = 2.1, ARRENCA = 5, ESPERA = 0.2;     // empènyer: velocitat (si pesa 1), com arrenca, i quant ha de fer força abans
const VEL_AIGUA = 0.9, VEL_PLAT = 1.3, VEL_PLATAFORMA = 1.8, VEL_CARRO = 3.6;      // (el carro va una mica més de pressa que qui camina: ha d'acabar cada pas abans del següent)
const VEL_PENJA = 1.5, SALT_PENJA = 4;             // penjada: com avança amb les mans, i com en surt llançada
export const BARRA = 0.72, MANS = 0.98;            // a quina alçada de la casella és la barra, i fins on arriben les mans des dels peus
const FONDARIA = 0.75;           // amb més aigua que això, no fa peu
const CAIGUDA = 2.6;             // des de més amunt, es fa mal (si no és amb la gravetat girada, o perquè acaba de girar: vegeu `gir`)
const PES_JO = 1;
const FERMA = 0.16;              // en caure d'un salt es rellisca una mica: fins al cap d'aquesta estona, el tauler no torna a copiar
const EPS = 1e-4;

export type Material = keyof typeof materials;
export const MATERIALS: Record<Material, { sura: boolean; pes: number; calat?: number; condueix?: boolean; reflecteix?: string; color: string }> = materials;
type Cap = 'dreta' | 'esquerra' | 'amunt' | 'avall';
// (gabia, a qualsevol dels que es mouen: a sobre hi ha una gàbia d'una casella. Qui hi és no en pot sortir, però arriba als
// comandaments del costat; per als altres és massissa, i s'hi pot caminar per sobre)
export type Peca =
  | { tipus: 'volant'; mou: string[] }                        // el d'una comporta: mentre algú l'aguanta, aquestes basses van al segon nivell; si el deixa anar, tornen al primer
  | { tipus: 'comporta'; buida: string[] }                    // s'obre un sol cop: aquestes basses van a l'últim nivell i ja no en tornen
  | { tipus: 'juana' }                                        // d'on surt la Juana: no la porta ningú, ve quan la criden (vegeu `crida`)
  | { tipus: 'roda'; mou: string[]; vidre?: boolean; tap?: boolean }           // (tap: no fa el tomb; quan és a l'últim nivell, ja no en queda) cada cop que gira, aquestes basses passen al nivell següent
  | { tipus: 'clau'; uneix: [string, string] }                // clau de pas entre dues basses: oberta, l'aigua s'hi reparteix fins que queda igualada; tancada, cadascuna es queda la que té
  | { tipus: 'palanca'; gravetat?: boolean; commuta?: string[]; mou?: string[] }   // gira la gravetat, engega i apaga raigs, o mou plataformes
  | { tipus: 'plataforma'; recorregut: [number, number]; sola?: number; gabia?: boolean }   // va (caselles a la dreta, caselles amunt) amb el que porti a sobre; sola: va i torna sense palanca, i a cada punta s'atura aquests segons
  | { tipus: 'tauler' }                                       // el tauler d'un pantògraf (massís): copia els passos que s'hi fan, i els salts no
  | { tipus: 'carro'; copia: Record<string, [number, number]>; gabia?: boolean }   // el que copia: de cada tauler, cap on va (dreta, amunt) quan algú hi fa un pas a la dreta; si topa, aquell pas es perd
  | { tipus: 'barra' }                                        // l'Iri s'hi penja (la Vet, no)
  | { tipus: 'fusible'; ple: boolean; obre?: string[]; buida?: string[] }                        // caixa de fusible: hi passa el corrent si n'hi ha un; la Vet el treu i el posa
  | { tipus: 'placa'; obre: string[] }                        // mentre hi ha pes a sobre
  | { tipus: 'receptor'; obre: string[] }                     // mentre hi toca la llum (massís)
  | { tipus: 'motor'; obre: string[]; mou?: string[]; buida?: string[] }        // mentre li arriba el corrent (massís); buida: el primer cop que n'hi arriba, obre una comporta; mou: plataformes soles, que sense corrent no surten
  | { tipus: 'font' }                                         // d'on surt el corrent (massís)
  | { tipus: 'raig'; mena: 'llum' | 'camera'; cap: Cap; corrent?: boolean; finestra?: boolean; apagat?: boolean }   // (apagat: al principi no fa llum) massís; la càmera atrapa qui hi passa
  | { tipus: 'plat'; parella: string; puja: number; gabia?: boolean }          // contrapès: quan la parella pesa més, aquest puja (o baixa, si és negatiu)
  | { tipus: 'reixa'; cal?: 'una' | 'tot' }                   // s'obre amb una de les coses que l'obren, o les demana totes
  | { tipus: 'bloc'; material: Material };
export type Qui = 'iri' | 'vet' | 'juana';
/** Notes d'1 a 5, per comparar sales (què vol dir cada una, al README). `confirmades`: les que ha dit algú que l'ha jugada; la resta són estimacions. */
export const NOTES = ['dificultat', 'originalitat', 'sorpresa', 'claredat', 'imatge', 'relat'] as const;
export type Valoracio = Record<(typeof NOTES)[number], number> & { confirmades?: (typeof NOTES)[number][] };
/** Una silueta de primer pla. Els punts són els de la pantalla, en caselles, amb qui juga al lloc de sortida; `z`, com de prop és (3 a 7). */
export type Silueta =
  | { que: 'biga' | 'tub'; de: [number, number]; a: [number, number]; gruix: number; z: number }
  | { que: 'cable'; de: [number, number]; a: [number, number]; cau: number; gruix: number; z: number }      // penja entre dos punts
  | { que: 'arc'; de: [number, number]; radi: number; gruix: number; cap: -1 | 1; z: number }              // un arc de pedra trencat: `de`, el centre; `cap`, de quin costat s'aguanta
  | { que: 'engranatge'; de: [number, number]; radi: number; z: number }                                 // `de`, el centre; gira a poc a poc
  | { que: 'barana'; de: [number, number]; a: [number, number]; alt: number; z: number }                 // `de` i `a`, on toca a terra
  | { que: 'fanal'; de: [number, number]; llarg: number; cap: -1 | 1; z: number }                        // surt d'una paret cap a la dreta (1) o cap a l'esquerra (-1); encès
  | { que: 'roba'; de: [number, number]; a: [number, number]; cau: number; z: number }                   // una corda amb roba estesa, entre dos punts
  | { que: 'joncs'; de: [number, number]; alt: number; ample: number; z: number }                        // pugen des de baix: `de`, on neixen
  | { que: 'llum'; de: [number, number]; llarg: number; z: number }                                      // un llum de taller que penja, encès
  | { que: 'cadena' | 'arrel' | 'alga'; de: [number, number]; llarg: number; z: number };                // pengen; la cadena, amb un ganxo a la punta
export interface Sala {
  nom: string;
  qui: Qui | 'iri+vet' | 'vet+iri';   // qui hi juga; si són dues, la primera surt a S i l'altra a s
  ambient: string;               // com és la sala: dades/ambients.json
  mapa: string[];                // # massís, % reixeta i | vidre (massissos, però hi passa la llum), - cable dins del massís, = cable a
                                 // l'aire, . buit, S entrada, X sortida (n'hi pot haver més d'una); la resta de lletres, a `peces`
  peces: Record<string, Peca>;
  basses: { id: string; x0: number; x1: number; fons?: number; nivells: number[] }[];   // comença al primer nivell; fons: cal si n'hi ha una a sobre de l'altra
  vida: string[];                // el que s'hi mou sol: els noms són a src/vida.ts
  pistes: string[];
  ensenya?: 'ajup';             // sala que ensenya una acció: si no la fas en una estona, surt sola la primera pista
  frases?: { qui: Qui; diu: string }[];   // el que es diuen en entrar-hi
  casa?: { x0: number; x1: number; y: number };   // una casa on viu algú: de x0 a x1 (sense incloure-la), amb el terra a y. Només és dibuix
  trobada?: { y?: number; frases: { qui: Qui | 'juana'; diu: string }[] };   // el que es diuen quan qui juga baixa fins aquí; sense y, quan ja són totes dues a la sortida
  camera?: [number, number];     // quant se separa la càmera del mig (dreta, amunt). Si no hi és, la tria src/camera.ts
  davant?: Silueta[];            // el que hi ha entre la càmera i la sala, fosc i desenfocat. Només és dibuix (src/davant.ts)
  juntes?: boolean;              // ↓: s'agenollen. L'una fa d'escala o dona la mà a l'altra, i les càmeres de mitja alçada no la veuen (capítol 7)
  valoracio?: Valoracio;
  sense_solucio_si_falta: string[];   // peces imprescindibles: ho comprova eines/comprova.ts
}
export interface Entrada { dir: -1 | 0 | 1; salta: boolean; usa: boolean; canvia?: boolean; ajup?: boolean; /** Cap on va l'altra tota sola (`vaSola`). */ altra?: -1 | 0 | 1 }
export interface Bloc { material: Material; x: number; y: number; vx: number; vy: number; desti: number | null }
/** Enfilar-se a una vora: d'on surt, on va (si és un bloc, respecte del bloc) i quina part n'ha fet. */
export interface Puja { x0: number; y0: number; x1: number; y1: number; bloc: number; k: number; temps: number; xm?: number; ajuda?: boolean }   // xm: on és la que li fa d'escala; primer hi posa el peu; ajuda: l'altra l'ajuda (i en acabar s'aixeca)
export interface Cos {
  qui: Qui; x: number; y: number; vx: number; vy: number; cara: -1 | 1; terra: boolean; sobre: number;   // sobre: el bloc que trepitja, o -1
  coiot: number; cim: number; empeny: number;
  gir: boolean;                    // ha girat la gravetat i encara no ha tocat de peus a terra: aquesta caiguda és a poc a poc i no fa mal (si girar no la mou, la perd: no se la guarda per a després)
  alerta: -1 | 0 | 1;              // ha empès cap aquí i encara no ha deixat anar: no camina més enllà de la vora
  prepara: number; pausa: number; puja: Puja | null; duu: number; penja: boolean; solta: number; fusible: boolean; tauler: number; ferma: number; ajupida: boolean; aguanta: boolean;   // s'ajup per saltar; es refà d'una caiguda; s'enfila; el bloc que empeny, o -1
                                   // penja: és en una barra; solta: s'acaba de deixar anar; fusible: en porta un; tauler: la columna del tauler que trepitja, o -1; ferma: quanta estona fa que toca a terra (fins a FERMA)
}
export interface Estat extends Cos {
  altra: Cos | null; blocs: Bloc[]; nivells: number[]; fases: number[]; obertes: string[];
  mogudes: string[]; avanc: number[];   // plataformes: les lletres que són (o van) a l'altra punta, i quantes caselles ha fet cadascuna
  rellotge: number[]; fusibles: boolean[];   // quanta estona fa que cada plataforma sola és a la punta; quines caixes de fusible són plenes
  carros: number[];                // fins on ha d'anar cada carro, en caselles des d'on era al principi: x i y del primer, del segon...
  girat: boolean; apagats: string[]; plats: number[];          // plats: quant s'ha desplaçat cada parella de contrapesos
  juana: (Cos & { meta: number | null }) | null;      // la Juana, i a quina columna va (x)
  buidades: string[];              // les basses amb la comporta oberta per sempre
  claus: string[]; fites: number[];   // claus de pas obertes, i fins on ha d'arribar l'aigua de cada bassa
  mal: '' | 'aigua' | 'caiguda' | 'vista'; fet: boolean;
}
export interface Tram { x0: number; y0: number; x1: number; y1: number }
export interface Raig { mena: 'llum' | 'camera'; trams: Tram[]; toca: [number, number] | null }
export type So = 'salt' | 'roda' | 'palanca' | 'empeny' | 'porta' | 'enfila' | 'terra' | 'cop' | 'canvi' | 'penja' | 'fusible' | 'copia' | 'topa' | 'ajup' | 'volant' | 'comporta' | 'crida';
const COS: (keyof Cos)[] = ['qui', 'x', 'y', 'vx', 'vy', 'cara', 'terra', 'sobre', 'coiot', 'cim', 'gir', 'empeny', 'alerta', 'prepara', 'pausa', 'puja', 'duu', 'penja', 'solta', 'fusible', 'tauler', 'ferma', 'ajupida', 'aguanta'];
const SENSE = new Set<number>();
interface Fixa { x: number; y: number; lletra: string }
const VEC: Record<Cap, [number, number]> = { dreta: [1, 0], esquerra: [-1, 0], amunt: [0, 1], avall: [0, -1] };

export class Mon {
  tiles: string[][] = [];          // [y][x], de pantalla: el caràcter si és massís, '' si no
  cables: boolean[][] = [];
  fixes: Fixa[] = [];              // totes les peces que no es mouen
  comandaments: Fixa[] = [];       // rodes i palanques
  reixes: Fixa[] = [];
  /** Les reixes que s'haurien de tancar i no poden, perquè hi ha algú o alguna cosa a sota (per dibuixar-les a mig baixar). */
  encallades = new Set<string>();
  barres: Fixa[] = [];             // on es pot penjar l'Iri, casella a casella
  caixes: Fixa[] = [];             // les de fusible
  parelles: { a: number; b: number; y: number; yb: number; puja: number }[] = [];
  plataformes: { i: number; lletra: string; x: number; y: number; dx: number; dy: number; llarg: number; sola?: number; motors: Fixa[] }[] = [];
  carros: { lletra: string; copia: Record<string, [number, number]>; parts: { i: number; x: number; y: number }[] }[] = [];
  gabies: number[] = [];           // els blocs que porten una gàbia a sobre
  sortides: [number, number][] = [];
  private volants: string[][] = [];            // de cada bassa, els volants que la mouen
  private ambComporta = new Set<string>();     // les basses que buida una comporta: l'últim nivell és només seu, i les rodes no hi arriben
  e: Estat;
  sala: Sala;
  succeeix: (s: So, quant?: number, bloc?: number) => void = () => {};
  private lletres: string[] = [];
  private fonts: Fixa[] = [];      // d'on surt el corrent, i d'on surten els raigs
  focus: Fixa[] = [];
  private conegut: string | null = null; private passa = SENSE;
  private obridors = new Map<string, Fixa[]>();

  constructor(sala: Sala) {
    this.sala = sala;
    const blocs: Bloc[] = []; let s: [number, number] = [1, 4], s2: [number, number] | null = null, j0: [number, number] | null = null;
    const plats = new Map<string, number>();
    const falla = (t: string): never => { throw new Error(`${sala.nom}: ${t}`); };
    if (sala.mapa.length !== H || sala.mapa.some((f) => f.length !== W)) falla(`el mapa ha de fer ${W}×${H}`);
    for (let y = 0; y < H; y++) {
      this.tiles[y] = []; this.cables[y] = [];
      for (let x = 0; x < W; x++) {
        const c = sala.mapa[H - 1 - y][x];
        this.tiles[y][x] = '#%-|'.includes(c) ? c : '';
        this.cables[y][x] = c === '-' || c === '=';
        if (c === 'S') s = [x, y];
        else if (c === 's') s2 = [x, y];
        else if (c === 'X') this.sortides.push([x, y]);
        else if (!'#%-|=.'.includes(c)) {
          const p = sala.peces[c] ?? falla(`la lletra «${c}» del mapa no és a «peces»`);
          const f = { x, y, lletra: c };
          if ('gabia' in p && p.gabia) this.gabies.push(blocs.length);
          if (p.tipus === 'bloc') blocs.push({ material: p.material, x, y, vx: 0, vy: 0, desti: null });
          else if (p.tipus === 'juana') j0 = [x, y];
          else if (p.tipus === 'plataforma') {
            const [dx, dy] = p.recorregut, llarg = Math.abs(dx) + Math.abs(dy);
            if (dx && dy) falla(`la plataforma «${c}» només pot anar en línia recta`);
            this.plataformes.push({ i: blocs.length, lletra: c, x, y, dx: Math.sign(dx), dy: Math.sign(dy), llarg, sola: p.sola, motors: [] });
            blocs.push({ material: 'plat', x, y, vx: 0, vy: 0, desti: null });
          } else if (p.tipus === 'carro') {
            let g = this.carros.find((q) => q.lletra === c); if (!g) this.carros.push(g = { lletra: c, copia: p.copia, parts: [] });
            g.parts.push({ i: blocs.length, x, y }); blocs.push({ material: 'plat', x, y, vx: 0, vy: 0, desti: null });
          } else if (p.tipus === 'plat') { plats.set(c, blocs.length); blocs.push({ material: 'plat', x, y, vx: 0, vy: 0, desti: null }); }
          else {
            this.fixes.push(f);
            if (p.tipus === 'roda' || p.tipus === 'palanca' || p.tipus === 'clau' || p.tipus === 'volant' || p.tipus === 'comporta') this.comandaments.push(f);
            else if (p.tipus === 'fusible') { this.comandaments.push(f); this.caixes.push(f); }
            else if (p.tipus === 'barra') this.barres.push(f);
            else if (p.tipus === 'reixa') this.reixes.push(f);
            else if (p.tipus !== 'placa') this.tiles[y][x] = c;
            if (p.tipus === 'font') this.fonts.push(f); else if (p.tipus === 'raig') this.focus.push(f);
          }
        }
      }
    }
    for (const [l, p] of Object.entries(sala.peces)) {
      if (p.tipus === 'roda') for (const id of p.mou) if (!sala.basses.some((b) => b.id === id)) falla(`cap bassa es diu «${id}»`);
      if (p.tipus === 'volant' || p.tipus === 'comporta') for (const id of p.tipus === 'volant' ? p.mou : p.buida) {
        const b = sala.basses.find((q) => q.id === id) ?? falla(`cap bassa es diu «${id}»`); if (b.nivells.length < 2) falla(`a la bassa «${id}» li falta el segon nivell`);
        if (p.tipus === 'volant' && Object.values(sala.peces).some((q) => q.tipus === 'roda' && q.mou.includes(id))) falla(`la bassa «${id}» no pot anar amb volant i amb roda`);
      }
      if (p.tipus === 'clau') for (const id of p.uneix) {
        const b = sala.basses.find((q) => q.id === id) ?? falla(`cap bassa es diu «${id}»`);
        if (b.nivells.length > 1) falla(`la bassa «${id}» va amb clau de pas: només pot tenir el nivell del principi`);
      }
      if ('obre' in p && p.obre) for (const r of p.obre) {
        if (sala.peces[r]?.tipus !== 'reixa') falla(`«${r}» no és cap reixa`);
        this.obridors.set(r, [...(this.obridors.get(r) ?? []), ...this.fixes.filter((f) => f.lletra === l)]);
      }
      if (p.tipus === 'plat' && p.puja > 0) {
        const a = plats.get(l), b = plats.get(p.parella);
        if (a !== undefined && b !== undefined) this.parelles.push({ a, b, y: blocs[a].y, yb: blocs[b].y, puja: p.puja });
      }
      if (p.tipus === 'motor') for (const pl of this.plataformes) if (p.mou?.includes(pl.lletra)) { if (!pl.sola) falla(`«${pl.lletra}» no va sola: no pot portar motor`); pl.motors.push(...this.fixes.filter((f) => f.lletra === l)); }
      if (p.tipus === 'palanca' && p.gravetat && this.barres.length) falla('gravetat i barres no poden anar juntes');
      if (p.tipus === 'palanca' && p.gravetat && sala.basses.length) falla('gravetat i aigua no poden anar juntes');
      if (p.tipus === 'palanca' && p.gravetat && this.plataformes.length) falla('gravetat i plataformes no poden anar juntes');
      if (p.tipus === 'palanca' && p.gravetat && this.carros.length) falla('gravetat i pantògrafs no poden anar junts');
      if (p.tipus === 'carro') for (const t of Object.keys(p.copia)) if (sala.peces[t]?.tipus !== 'tauler') falla(`«${t}» no és cap tauler`);
      if (p.tipus === 'palanca') for (const m of p.mou ?? []) if (sala.peces[m]?.tipus !== 'plataforma') falla(`«${m}» no és cap plataforma`);
    }
    this.ambComporta = new Set(Object.values(sala.peces).flatMap((p) => ('buida' in p && p.buida) || []));
    this.volants = sala.basses.map((b) => Object.entries(sala.peces).flatMap(([l, p]) => (p.tipus === 'volant' && p.mou.includes(b.id) ? [l] : [])));
    this.lletres = [...new Set(this.reixes.map((r) => r.lletra))];
    const noms = sala.qui.split('+') as Qui[];
    if ((noms.length > 1) !== (s2 !== null)) falla('si hi juguen totes dues, al mapa hi ha d\'haver una S i una s');
    const cos = (qui: Qui, [x, y]: [number, number]): Cos => ({ qui, gir: false, x: x + 0.5, y, vx: 0, vy: 0, cara: 1, terra: true, sobre: blocs.findIndex((b) => b.x === x && b.y === y - 1), coiot: 0, cim: y, empeny: 0, alerta: 0, prepara: 0, pausa: 0, puja: null, duu: -1, penja: false, solta: 0, fusible: false, tauler: -1, ferma: FERMA, ajupida: false, aguanta: false });
    this.e = {
      ...cos(noms[0], s), altra: s2 ? cos(noms[1], s2) : null, blocs,
      nivells: sala.basses.map((b) => b.nivells[0]), fases: sala.basses.map(() => 0), juana: j0 && { ...cos('juana', j0), meta: null }, obertes: [], girat: false, buidades: [], apagats: Object.entries(sala.peces).flatMap(([l, p]) => (p.tipus === 'raig' && p.apagat ? [l] : [])), claus: [], fites: sala.basses.map((b) => b.nivells[0]),
      mogudes: [], avanc: this.plataformes.map(() => 0), rellotge: this.plataformes.map(() => 0), fusibles: this.caixes.map((c) => (sala.peces[c.lletra] as { ple: boolean }).ple), carros: this.carros.flatMap(() => [0, 0]), plats: this.parelles.map(() => 0), mal: '', fet: false,
    };
  }

  copia(): Estat { const e = this.e; return { ...e, altra: e.altra && { ...e.altra }, juana: e.juana && { ...e.juana }, nivells: [...e.nivells], fases: [...e.fases], obertes: [...e.obertes], claus: [...e.claus], buidades: [...e.buidades], fites: [...e.fites], apagats: [...e.apagats], plats: [...e.plats], carros: [...e.carros], mogudes: [...e.mogudes], avanc: [...e.avanc], rellotge: [...e.rellotge], fusibles: [...e.fusibles], blocs: e.blocs.map((b) => ({ ...b })) }; }

  /** Totes les que hi ha a la sala: primer la que porta qui juga. */
  cossos(): Cos[] { const { e } = this, r: Cos[] = [e]; if (e.altra) r.push(e.altra); if (e.juana) r.push(e.juana); return r; }
  /** Les dues canvien de lloc dins de l'estat: ara `e` és l'altra. */
  private canvia(amb: Cos | null = this.e.altra): void { const e = this.e as unknown as Record<string, unknown>, o = amb as unknown as Record<string, unknown>; if (o) for (const k of COS) { const v = e[k]; e[k] = o[k]; o[k] = v; } }

  /** D'una y de l'estat a la de pantalla, per a una cosa d'aquesta alçada (o al revés: és el mateix). */
  mon(y: number, alt: number): number { return this.e.girat ? H - y - alt : y; }

  private tancada(cx: number, cy: number): boolean { return this.reixes.some((r) => r.x === cx && r.y === cy && !this.e.obertes.includes(r.lletra)); }
  massis(cx: number, cy: number): boolean {
    if (cx < 0 || cx >= W || cy < 0 || cy >= H) return true;
    const y = this.mon(cy, 1);
    return this.tiles[y][cx] !== '' || this.tancada(cx, y);
  }

  /** El nivell de l'aigua de la bassa que hi ha a la x, a aquesta alçada o per sota; null si no n'hi ha cap. */
  aigua(x: number, y: number): number | null {
    let i = -1; this.sala.basses.forEach((b, k) => { if (x >= b.x0 && x < b.x1 && y > (b.fons ?? 0) - 0.5 && (i < 0 || (b.fons ?? 0) > (this.sala.basses[i].fons ?? 0))) i = k; });
    return i < 0 ? null : this.e.nivells[i];
  }
  aiguaQuieta(): boolean { return this.sala.basses.every((_, i) => Math.abs(this.e.nivells[i] - this.e.fites[i]) < EPS); }
  /** Quanta aigua hi cap fins a aquest nivell, comptant el massís que hi hagi a dins (els blocs, no). */
  private volum(i: number, nivell: number): number {
    const b = this.sala.basses[i]; let v = 0;
    for (let y = b.fons ?? 0; y < nivell && y < H; y++) for (let x = b.x0; x < b.x1; x++) if (this.tiles[y][x] === '') v += Math.min(1, nivell - y);
    return v;
  }
  /** Les basses unides per claus obertes queden totes al mateix nivell, sense que se'n perdi ni una gota. */
  private reparteix(): void {
    const e = this.e, grup = this.sala.basses.map((_, i) => i), de = (id: string) => this.sala.basses.findIndex((b) => b.id === id);
    for (const l of e.claus) { const [a, b] = (this.sala.peces[l] as { uneix: [string, string] }).uneix.map((id) => grup[de(id)]); grup.forEach((g, i) => { if (g === b) grup[i] = a; }); }
    for (const g of new Set(grup)) {
      const qui = grup.flatMap((q, i) => (q === g ? [i] : [])); if (qui.length < 2) continue;
      const tota = qui.reduce((t, i) => t + this.volum(i, e.fites[i]), 0); let a = 0, b: number = H;
      for (let k = 0; k < 40; k++) { const n = (a + b) / 2; if (qui.reduce((t, i) => t + this.volum(i, n), 0) < tota) a = n; else b = n; }
      for (const i of qui) e.fites[i] = Math.max(Math.round(b * 1000) / 1000, this.terraDe(i));
    }
  }
  /** El terra més baix d'una bassa: buida, l'aigua és aquí. */
  terraDe(i: number): number { const b = this.sala.basses[i]; let y = b.fons ?? 0; while (y < H && !this.tiles[y].slice(b.x0, b.x1).includes('')) y++; return y; }
  /** On és ara un carro, en caselles des d'on era al principi. */
  private on(g: Mon['carros'][0]): [number, number] { const q = g.parts[0], b = this.e.blocs[q.i]; return [b.x - q.x, b.y - q.y]; }
  carroQuiet(k: number): boolean { const [x, y] = this.on(this.carros[k]); return x === this.e.carros[2 * k] && y === this.e.carros[2 * k + 1]; }
  private carrosQuiets(): boolean { return this.carros.every((_, k) => this.carroQuiet(k)); }
  quiet(): boolean { return this.aiguaQuieta() && this.carrosQuiets() && this.plataformes.every((_, k) => this.e.avanc[k] === this.meta(k)) && (!this.e.juana || (this.e.juana.meta === null && this.e.juana.terra)) && this.e.blocs.every((b) => b.desti === null && Math.abs(b.vy) < EPS); }

  /** Es pot fer anar ara? Les rodes i palanques, quan tot és quiet (les plataformes que van soles no compten: no paren mai).
   *  Els fusibles, sempre: es poden treure mentre el que alimenten es mou. */
  llesta(f: Fixa): boolean {
    return this.sala.peces[f.lletra].tipus === 'fusible' || (this.aiguaQuieta() && this.carrosQuiets() && this.plataformes.every((p, k) => p.sola || this.e.avanc[k] === this.meta(k)) && this.e.blocs.every((b) => b.desti === null && Math.abs(b.vy) < EPS));
  }

  private meta(k: number): number { const p = this.plataformes[k]; return this.e.mogudes.includes(p.lletra) ? p.llarg : 0; }

  /** Quina barra té a les mans, o hi tindria si fos a aquesta altura (o null). */
  barra(o: Cos = this.e): Fixa | null { return this.barres.find((b) => b.x === Math.floor(o.x) && Math.abs(b.y + BARRA - MANS - o.y) < 0.02) ?? null; }

  /** La roda o la palanca que té a l'abast (o null). Només des de terra, o dreta damunt d'una caixa. */
  aMa(): Fixa | null {
    const e = this.e;
    if (!e.terra) return null;
    const abast = this.gabies.length && this.engabiada(e) ? 1.1 : 1;      // (des de dins d'una gàbia, estira el braç entre els barrots)
    return this.comandaments.find(({ x, y }) => Math.abs(x + 0.5 - e.x) < abast && Math.abs(this.mon(y, 1) - e.y) < 0.5 && this.pot(x, y)) ?? null;
  }

  /** Les caixes de fusible són cosa de la Vet, i si hi ha res a fer: treure'n el que hi ha o posar-hi el que porta. */
  private pot(x: number, y: number): boolean { const c = this.comandaments.find((q) => q.x === x && q.y === y), p = c && this.sala.peces[c.lletra], cy = this.mon(y, 1);
    if (this.e.blocs.some((b) => b.material !== 'plat' && Math.abs(b.x - x) < 0.5 && Math.abs(b.y - cy) < 0.5)) return false;      // (si una caixa la tapa, no s'hi arriba: primer s'ha d'apartar)
    if (p?.tipus === 'comporta') return p.buida.some((id) => !this.e.buidades.includes(id));
    if (p?.tipus === 'roda' && p.mou.every((id) => this.e.buidades.includes(id) || (p.tap && this.sala.basses.some((b, i) => b.id === id && this.e.fases[i] === b.nivells.length - 1)))) return false;
    const i = this.caixes.findIndex((c) => c.x === x && c.y === y); return i < 0 || (this.e.qui === 'vet' && this.e.fusibles[i] !== this.e.fusible); }

  /** Les caselles (de pantalla) on arriba el corrent: cables, caixes de metall i aigua que es toquen. */
  corrent(): Set<number> {
    if (!this.fonts.length) return SENSE;
    // (a cada pas es torna a demanar: si no s'ha mogut res del que condueix, és el mateix d'abans)
    let ara = this.e.girat ? 'g' : '';
    for (const f of this.e.fusibles) ara += f ? 1 : 0;
    for (const n of this.e.nivells) ara += `,${Math.ceil(n - 0.6)}`;
    for (const b of this.e.blocs) if (MATERIALS[b.material].condueix) { const x = Math.round(b.x), y = Math.round(b.y); ara += b.desti === null && Math.abs(b.x - x) < 0.1 && Math.abs(b.y - y) < 0.2 ? `|${x},${y}` : '|'; }
    if (ara !== this.conegut) { this.conegut = ara; this.passa = this.escampa(); }
    return this.passa;
  }
  private escampa(): Set<number> {
    const out = new Set<number>(), cua: [number, number][] = [];
    for (const f of this.fonts) { cua.push([f.x, f.y]); out.add(f.y * W + f.x); }
    const condueix = (x: number, y: number): boolean => {
      if (x < 0 || x >= W || y < 0 || y >= H) return false;
      if (this.cables[y][x]) return true;
      if (this.fixes.some((f) => { const t = this.sala.peces[f.lletra]; return f.x === x && f.y === y && (t.tipus === 'motor' || (t.tipus === 'raig' && t.corrent)); })) return true;
      if (this.caixes.some((c, i) => c.x === x && c.y === y && this.e.fusibles[i])) return true;
      if (this.e.blocs.some((b) => b.desti === null && MATERIALS[b.material].condueix && Math.abs(b.x - x) < 0.1 && Math.abs(this.mon(b.y, 1) - y) < 0.2)) return true;
      const n = this.aigua(x + 0.5, y);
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
    if (!this.focus.length) return out;
    const blocs = this.e.blocs.map((b) => ({ x: b.x, y: this.mon(b.y, 1), m: MATERIALS[b.material] }));
    for (const f of this.focus) {
      const p = this.sala.peces[f.lletra];
      if (p.tipus !== 'raig' || this.e.apagats.includes(f.lletra) || (p.corrent && !corrent.has(f.y * W + f.x))) continue;
      let [dx, dy] = VEC[p.cap], x = f.x + 0.5 + dx * 0.5, y = f.y + 0.5 + dy * 0.5, ultim = -1;
      const r: Raig = { mena: p.mena, trams: [], toca: null };
      for (let volta = 0; volta < 12; volta++) {
        // el primer massís, casella a casella
        let cx = Math.floor(x + dx * 0.01), cy = Math.floor(y + dy * 0.01);
        while (cx >= 0 && cx < W && cy >= 0 && cy < H && (this.tiles[cy][cx] === '' || '%|'.includes(this.tiles[cy][cx])) && !this.tancada(cx, cy)) { cx += dx; cy += dy; }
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
    for (const g of this.gabies) {
      const b = this.e.blocs[g], dins = x > b.x && x < b.x + 1 && y > b.y + 0.7 && y < b.y + 2;
      if (dins ? x0 < b.x || x1 > b.x + 1 || y1 > b.y + 2 : x1 > b.x && x0 < b.x + 1 && y1 > b.y + 1 && y0 < b.y + 2) return 'mur';
    }
    const i = this.e.blocs.findIndex((b) => x1 > b.x && x0 < b.x + 1 && y1 > b.y && y0 < b.y + 1);
    return i < 0 ? null : i;
  }

  /** És dins d'una gàbia? */
  engabiada(o: Cos): boolean { return this.gabies.some((g) => { const b = this.e.blocs[g]; return o.x > b.x && o.x < b.x + 1 && o.y > b.y + 0.7 && o.y < b.y + 2; }); }
  /** Aquest bloc, posat aquí, toparia amb una gàbia? */
  private aGabia(x: number, y: number, menys = new Set<number>()): boolean { return this.gabies.some((g) => { const b = this.e.blocs[g]; return !menys.has(g) && Math.abs(b.x - x) < 0.98 && Math.abs(b.y + 1 - y) < 0.98; }); }

  private terraSota(x: number, y: number): boolean {
    return this.massis(Math.floor(x), Math.floor(y - 0.5)) || this.gabies.some((g) => { const b = this.e.blocs[g]; return x >= b.x && x <= b.x + 1 && Math.abs(b.y + 2 - y) < 0.2; }) || this.e.blocs.some((b) => b.desti === null && x >= b.x && x <= b.x + 1 && Math.abs(b.y + 1 - y) < 0.2);
  }

  private potAnar(i: number, dir: number): boolean {
    const e0 = this.e, b = e0.blocs[i], tx = b.x + dir;
    if (b.material === 'plat' || b.desti !== null || Math.abs(b.vy) > EPS) return false;
    if (this.e.blocs.some((c, j) => j !== i && Math.abs(c.x - b.x) < 1 - EPS && c.y >= b.y + 0.5 && c.y < b.y + 1.05)) return false;   // en té un a sobre
    if (this.plataformes.some((p, k) => p.sola && e0.avanc[k] !== this.meta(k) && tx > Math.min(p.x, p.x + p.dx * p.llarg) - 1 && tx < Math.max(p.x, p.x + p.dx * p.llarg) + 1)) return false;   // no, si hi ha una plataforma sola en marxa
    if (this.carros.some((g, k) => !this.carroQuiet(k) && g.parts.some((q) => { const c = e0.blocs[q.i]; return Math.abs(c.x - tx) < 2 && Math.abs(c.y - b.y) < 2; }))) return false;   // ni si hi ha un carro que encara es mou
    const cy = Math.floor(b.y + EPS), amunt = Math.ceil(b.y - EPS);
    let y = b.y;
    if (this.massis(tx, cy)) { if (amunt - b.y > GRAO || amunt === cy || this.massis(tx, amunt)) return false; y = amunt; }
    else if (this.massis(tx, Math.floor(y + 1 - EPS))) return false;
    if (this.e.blocs.some((c, j) => j !== i && Math.abs(c.x - tx) < 1 - EPS && c.y < y + 1 - EPS && c.y + 1 > y + EPS)) return false;
    if (this.gabies.length && this.aGabia(tx, y)) return false;
    if (this.cossos().some((o) => o !== this.e && o.sobre !== i && Math.abs(o.x - tx - 0.5) < 0.5 + AMPLE / 2 && o.y < y + 0.95 && o.y + ALT > y + 0.05)) return false;   // l'altra hi és al mig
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
    // Les que van soles: quan fa prou estona que són a la punta (i tenen corrent, si en necessiten), cap a l'altra
    const soles = new Set(this.plataformes.filter((p) => p.sola).map((p) => p.lletra));
    if (soles.size) {
      const corrent = this.plataformes.some((p) => p.motors.length) ? this.corrent() : null;
      for (const l of soles) {
        const ks = this.plataformes.map((_, k) => k).filter((k) => this.plataformes[k].lletra === l), p = this.plataformes[ks[0]];
        if (ks.some((k) => e.avanc[k] !== this.meta(k))) continue;
        if (e.rellotge[ks[0]] + DT >= p.sola! && (e.blocs.some((b) => b.material !== 'plat' && (b.desti !== null || Math.abs(b.vy) > EPS)) || this.cossos().some((o) => o.duu >= 0))) continue;      // (si algú hi empeny una caixa, o encara cau, s'espera)
        const va = !p.motors.length || p.motors.some((f) => corrent!.has(f.y * W + f.x));
        for (const k of ks) e.rellotge[k] = va ? e.rellotge[k] + DT : 0;
        if (e.rellotge[ks[0]] >= p.sola!) { for (const k of ks) e.rellotge[k] = 0; e.mogudes = e.mogudes.includes(l) ? e.mogudes.filter((o) => o !== l) : [...e.mogudes, l]; }
      }
    }
    // Les de més d'una casella van d'una peça: si una part no pot passar, s'esperen totes
    for (const l of new Set(this.plataformes.map((p) => p.lletra))) {
      const ks = this.plataformes.map((_, k) => k).filter((k) => this.plataformes[k].lletra === l), p = this.plataformes[ks[0]];
      const meta = this.meta(ks[0]), d = meta - e.avanc[ks[0]];
      if (!d) continue;
      const pas = Math.sign(d) * Math.min(Math.abs(d), VEL_PLATAFORMA * DT), mx = p.dx * pas, my = p.dy * pas;
      const ara = Math.abs(d) <= Math.abs(pas) + EPS ? meta : e.avanc[ks[0]] + pas;
      if (!this.mouGrup(ks.map((k) => { const q = this.plataformes[k]; return { i: q.i, x: q.x + q.dx * ara, y: q.y + q.dy * ara }; }), mx, my)) continue;
      for (const k of ks) e.avanc[k] = ara;
    }
  }
  /** Mou d'una peça uns quants blocs (a on diu cadascun) i tot el que porten a sobre. Si alguna cosa els barra el pas, no es mou res i torna fals. */
  private mouGrup(parts: { i: number; x: number; y: number }[], mx: number, my: number, parets = false): boolean {
    const e = this.e, van = parts.map((q) => this.carrega(q.i)), bases = new Set(parts.map((q) => q.i)), grup = new Set([...bases, ...van.flatMap((v) => [...v])]);
    // Si alguna cosa li barra el pas, s'espera
    const toca = (x: number, y: number) => e.blocs.some((c, j) => !grup.has(j) && c.x < x + 0.98 && c.x + 1 > x + 0.02 && c.y < y + 0.98 && c.y + 1 > y + 0.02);
    const mur = (x: number, y: number, w: number, h: number) => [x + 0.02, x + w - 0.02].some((cx) => [y + 0.02, y + h - 0.02].some((cy) => this.massis(Math.floor(cx), Math.floor(cy))));
    const cossos = this.cossos(), porta = (o: Cos) => grup.has(o.sobre);
    if ([...grup].some((j) => { const c = e.blocs[j]; return toca(c.x + mx, c.y + my) || ((parets || !bases.has(j)) && mur(c.x + mx, c.y + my, 1, 1)); })) return false;
    const gabies = this.gabies.filter((i) => grup.has(i)).map((i) => e.blocs[i]);      // (la gàbia també ocupa lloc)
    if (gabies.some((c) => toca(c.x + mx, c.y + 1 + my) || mur(c.x + mx, c.y + 1 + my, 1, 1))) return false;
    if (gabies.some((c) => cossos.some((o) => !porta(o) && Math.abs(o.x - c.x - mx - 0.5) < 0.48 + AMPLE / 2 && o.y < c.y + my + 1.98 && o.y + ALT > c.y + my + 1.02))) return false;
    if (this.gabies.length && [...grup].some((j) => this.aGabia(e.blocs[j].x + mx, e.blocs[j].y + my, grup))) return false;
    if (cossos.some((o) => o.puja && grup.has(o.puja.bloc))) return false;      // (algú s'hi està enfilant)
    const xafa = (x: number, y: number, q = 0.02) => [...grup].some((j) => { const c = e.blocs[j]; return x - AMPLE / 2 < c.x + mx + 1 - q && x + AMPLE / 2 > c.x + mx + q && y < c.y + my + 1 - q && y + ALT > c.y + my + q; });
    // (qui hi va a sobre també pot topar amb una caixa de fora; si ja s'hi tocaven, només compta quan s'hi acosta)
    const topa = (o: Cos) => e.blocs.some((c, j) => !grup.has(j) && Math.abs(o.x + mx - c.x - 0.5) < 0.5 + AMPLE / 2 - 0.02 && o.y + my < c.y + 0.98 && o.y + my + ALT > c.y + 0.02 && (mx * (c.x + 0.5 - o.x) > 0 || my * (c.y - o.y) > 0));
    if (cossos.some((o) => (porta(o) ? mur(o.x + mx - AMPLE / 2, o.y + my, AMPLE, ALT) || topa(o) : xafa(o.x, o.y) || (o.puja && o.puja.bloc < 0 && xafa(o.puja.x1, o.puja.y1, -0.02))))) return false;      // (ni a qui s'enfila, ni el lloc on va)
    const portades = cossos.filter(porta);
    parts.forEach((q, n) => {
      const b = e.blocs[q.i]; b.x = q.x; b.y = q.y;
      for (const j of van[n]) {
        const c = e.blocs[j], x = c.x + mx, tort = b.x - x;      // (si hi ha caigut torta, s'hi posa bé a poc a poc i sense aixafar ningú)
        c.y += my; c.x = Math.abs(tort) < 0.02 ? b.x : x;
        if (Math.abs(tort) >= 0.02) { const nx = x + Math.sign(tort) * DT; if (!cossos.some((o) => o.sobre !== j && Math.abs(o.x + (portades.includes(o) ? mx : 0) - nx - 0.5) < 0.5 + AMPLE / 2 && o.y < c.y + 1 && o.y + ALT > c.y)) c.x = nx; }
      }
    });
    for (const o of portades) { o.x += mx; o.y += my; o.cim = o.y; }
    return true;
  }

  // ---------- El pantògraf ----------
  /** Hi cap, si fa una casella més cap aquí? Mira tota la casella on ha d'anar, i no només el que s'ha mogut de moment. */
  private potCopiar(k: number, dx: number, dy: number): boolean {
    const e = this.e, g = this.carros[k], [ax, ay] = this.on(g), mx = e.carros[2 * k] + dx - ax, my = e.carros[2 * k + 1] + dy - ay;
    const bases = new Set(g.parts.map((q) => q.i)), grup = new Set([...bases, ...g.parts.flatMap((q) => [...this.carrega(q.i)])]);
    const xoquen = (x: number, y: number, c: Bloc, cx: number) => cx < x + 0.98 && cx + 1 > x + 0.02 && c.y < y + 0.98 && c.y + 1 > y + 0.02;
    for (const i of this.gabies) {
      if (!grup.has(i)) continue;
      const x = e.blocs[i].x + mx, y = e.blocs[i].y + 1 + my;
      for (const cx of [x + 0.02, x + 0.98]) for (const cy of [y + 0.02, y + 0.98]) if (this.massis(Math.floor(cx), Math.floor(cy))) return false;
      if (e.blocs.some((c, j) => !grup.has(j) && (xoquen(x, y, c, c.x) || (c.desti !== null && xoquen(x, y, c, c.desti))))) return false;
      if (this.cossos().some((o) => !grup.has(o.sobre) && Math.abs(o.x - x - 0.5) < 0.48 + AMPLE / 2 && o.y < y + 0.98 && o.y + ALT > y + 0.02)) return false;
    }
    if (this.gabies.length && [...grup].some((j) => this.aGabia(e.blocs[j].x + mx, e.blocs[j].y + my, grup))) return false;
    for (const j of grup) {
      const b = e.blocs[j], x = b.x + mx, y = b.y + my;
      for (const cx of [x + 0.02, x + 0.98]) for (const cy of [y + 0.02, y + 0.98]) if (this.massis(Math.floor(cx), Math.floor(cy))) return false;
      if (e.blocs.some((c, i) => !grup.has(i) && (xoquen(x, y, c, c.x) || (c.desti !== null && (xoquen(x, y, c, c.desti) || (bases.has(j) && Math.abs(c.y - b.y - 1) < 0.1 && (Math.abs(c.x - b.x) < 1 || Math.abs(c.desti - b.x) < 1))))))) return false;      // (ni si hi estan posant o traient una caixa)
    }
    for (const o of this.cossos()) {
      const duta = grup.has(o.sobre), x = o.x + (duta ? mx : 0), y = o.y + (duta ? my : 0);
      if (duta) { for (const cx of [x - AMPLE / 2 + 0.02, x + AMPLE / 2 - 0.02]) for (const cy of [y + 0.02, y + ALT - 0.02]) if (this.massis(Math.floor(cx), Math.floor(cy))) return false; }
      else if ([...grup].some((j) => { const b = e.blocs[j]; return Math.abs(b.x + mx + 0.5 - x) < 0.5 + AMPLE / 2 - 0.02 && y < b.y + my + 0.98 && y + ALT > b.y + my + 0.02; })) return false;
    }
    return true;
  }
  /** Qui camina pel tauler mou el carro: una casella per casella. A l'aire no es copia res, i si el carro no hi cap, aquell pas es perd. */
  private copien(): void {
    const e = this.e;
    for (const o of this.cossos()) {
      const c = Math.floor(o.x), y = Math.floor(o.y + EPS) - 1, arran = o.terra || (o.y - y - 1 < 0.2 && this.massis(c, y)); o.ferma = arran ? Math.min(FERMA, o.ferma + DT) : 0;
      const l = arran && o.ferma >= FERMA && !o.puja && o.sobre < 0 ? this.tiles[y]?.[c] ?? '' : '', abans = o.tauler;      // (un saltiró sota un sostre baix no és cap salt)
      o.tauler = l && this.sala.peces[l]?.tipus === 'tauler' ? c : -1;
      if (abans < 0 || o.tauler < 0 || Math.abs(c - abans) !== 1 || this.tiles[y][abans] !== l) continue;
      this.carros.forEach((g, k) => {
        const v = g.copia[l]; if (!v) return;
        const dx = v[0] * (c - abans), dy = v[1] * (c - abans);
        if (this.potCopiar(k, dx, dy)) { e.carros[2 * k] += dx; e.carros[2 * k + 1] += dy; this.succeeix('copia', k); } else this.succeeix('topa', k);
      });
    }
  }
  private mouCarros(): void {
    const e = this.e;
    this.carros.forEach((g, k) => {
      const [ax, ay] = this.on(g), dx = e.carros[2 * k] - ax, dy = e.carros[2 * k + 1] - ay; if (!dx && !dy) return;
      const pas = VEL_CARRO * DT, mx = Math.sign(dx) * Math.min(Math.abs(dx), pas), my = dx ? 0 : Math.sign(dy) * Math.min(Math.abs(dy), pas);
      const x = Math.abs(dx) <= pas ? e.carros[2 * k] : ax + mx, y = !dx && Math.abs(dy) <= pas ? e.carros[2 * k + 1] : ay + my;
      if (this.mouGrup(g.parts.map((q) => ({ i: q.i, x: q.x + x, y: q.y + y })), mx, my, true)) return;
      // (s'hi ha posat alguna cosa al mig: torna d'on venia)
      const torna = (v: number, d: number) => (d > 0 ? Math.floor(v + EPS) : Math.ceil(v - EPS));
      if (dx) e.carros[2 * k] = torna(ax, dx); else e.carros[2 * k + 1] = torna(ay, dy);
    });
  }

  private mouBlocs(): void {
    const e = this.e;
    this.mouPlataformes();
    if (this.carros.length) this.mouCarros();
    // Els contrapesos: baixa el que pesa més. Una caixa compta fins que n'ha sortit del tot
    // Una caixa que l'aigua aguanta pesa entre res i tot: si entremig hi ha el pes de l'altre plat, s'equilibren
    const sura = (c: Bloc) => { const n = MATERIALS[c.material].sura ? this.aigua(c.x + 0.5, c.y) : null; return n !== null && c.y <= n - (MATERIALS[c.material].calat ?? 0.3) + 0.06 && c.y + 1 > n - 1; };
    const pes = (i: number): [number, number] => {
      let a = 0, b = 0;
      e.blocs.forEach((c, j) => { if (j === i || Math.abs(c.x - e.blocs[i].x) >= 1 - EPS || Math.abs(c.y - e.blocs[i].y - 1) >= 0.1) return; const [x, y] = pes(j), m = MATERIALS[c.material].pes; a += sura(c) ? 0 : m + x; b += m + y; });
      const n = this.cossos().filter((o) => o.sobre === i || (!o.terra && !o.puja && Math.abs(o.x - e.blocs[i].x - 0.5) < 0.5 && o.y > e.blocs[i].y + 1 && o.y < e.blocs[i].y + 1.9)).length * PES_JO;   // (saltant-hi a sobre, pesa igual)
      return [a + n, b + n];
    };
    // (en equilibri a un dit d'una punta, s'hi acaba de posar: si no, quedaria un graó que no es veu)
    this.parelles.forEach((p, k) => {
      const [a0, a1] = pes(p.a), [b0, b1] = pes(p.b), k0 = e.plats[k], dif = b0 > a1 ? 1 : b1 < a0 ? -1 : k0 < 0.05 ? -1 : k0 > p.puja - 0.05 ? 1 : 0, d = Math.min(p.puja, Math.max(0, e.plats[k] + Math.sign(dif) * VEL_PLAT * DT)), v = (d - e.plats[k]) / DT;
      e.plats[k] = d;
      const a = e.blocs[p.a], b = e.blocs[p.b];
      a.y = p.y + d; b.y = p.yb - d; a.vy = v; b.vy = -v;
    });
    e.blocs.map((_, i) => i).sort((i, j) => e.blocs[i].y - e.blocs[j].y).forEach((i) => {
      const b = e.blocs[i];
      if (b.material === 'plat') return;
      if (b.desti !== null) {
        const abans = b.x, d = b.desti - b.x, s = Math.sign(d);
        b.vx = s * Math.min(Math.abs(b.vx) + ARRENCA * DT, EMPENTA / MATERIALS[b.material].pes ** 0.6);
        if (Math.abs(d) <= Math.abs(b.vx) * DT) { b.x = b.desti; b.desti = null; b.vy = -0.01; }   // (-0.01: abans de tornar-la a empènyer, que caigui si ha de caure)
        else b.x += b.vx * DT;
        // (si algú hi ha caigut al davant, la caixa l'aparta; si no hi ha lloc, torna enrere)
        for (const o of this.cossos()) if (o.sobre !== i && !o.puja && s * (o.x - b.x - 0.5) > 0 && Math.abs(o.x - b.x - 0.5) < 0.5 + AMPLE / 2 - EPS && o.y < b.y + 0.95 && o.y + ALT > b.y + 0.05) {
          const x = b.x + 0.5 + s * (0.5 + AMPLE / 2);
          if (this.xoca(x, o.y + 0.01) === null) o.x = x; else { b.x = abans; b.vx = 0; b.desti = s > 0 ? Math.floor(abans) : Math.ceil(abans); break; }
        }
        for (const o of this.cossos()) if (o.sobre === i && !o.puja && this.xoca(o.x + b.x - abans, o.y + 0.01) === null) o.x += b.x - abans;             // (qui hi va a sobre)
        return;
      }
      b.vx = Math.abs(b.vx) < 0.2 ? 0 : b.vx * 0.8;
      let terra = 0, carregat = false;
      for (let y = Math.floor(b.y + EPS) - 1; y >= 0; y--) if (this.massis(b.x, y)) { terra = y + 1; break; }
      e.blocs.forEach((c, j) => {
        if (j === i || Math.abs(c.x - b.x) >= 1 - EPS) return;
        if (c.y < b.y) terra = Math.max(terra, c.y + (this.gabies.includes(j) ? 2 : 1)); else if (c.y < b.y + 1.05) carregat = true;
      });
      const n = this.aigua(b.x + 0.5, b.y), m = MATERIALS[b.material], sura = m.sura && !carregat && n !== null ? n - (m.calat ?? 0.3) : -Infinity;
      const repos = Math.max(terra, sura);
      if (b.y > repos + EPS) {
        // (si és l'aigua o un contrapès que baixa, el segueix; si cau, accelera)
        if (b.y - repos < 0.05 && b.vy > -2) { b.y = repos; b.vy = 0; }
        else { b.vy -= G * DT; b.y += b.vy * DT; if (b.y <= repos) { if (b.vy < -1.5) this.succeeix('cop', -b.vy, i); b.y = repos; b.vy = 0; } }
      } else {
        // (l'aigua l'empeny amunt, però no a través del sostre, ni d'una caixa de més amunt, ni de qui va a sobre i ja toca el sostre amb el cap)
        let sostre = H;
        for (let y = Math.floor(b.y + EPS) + 1; y < H && sostre === H; y++) if (this.massis(Math.floor(b.x + EPS), y) || this.massis(Math.ceil(b.x - EPS), y)) sostre = y;
        e.blocs.forEach((c, j) => { if (j !== i && Math.abs(c.x - b.x) < 1 - EPS && c.y >= b.y + 1.05) sostre = Math.min(sostre, c.y); });
        let y = Math.max(b.y, Math.min(repos, b.y + 2 * DT, sostre - 1));
        if (y > b.y && this.cossos().some((o) => Math.abs(o.x - b.x - 0.5) < 0.5 + AMPLE / 2 && o.y > b.y + 0.75 && o.y < b.y + 1.3 && this.xoca(o.x, o.y + y - b.y) !== null)) y = b.y;
        b.y = y; b.vy = 0;
      }
    });
  }

  private activa(f: Fixa, corrent: Set<number>, raigs: Raig[]): boolean {
    const e = this.e, t = this.sala.peces[f.lletra].tipus;
    if (t === 'motor') return corrent.has(f.y * W + f.x);
    if (t === 'fusible') return e.fusibles[this.caixes.indexOf(f)];
    if (t === 'receptor') return raigs.some((r) => r.mena === 'llum' && r.toca?.[0] === f.x && r.toca[1] === f.y);
    const y = this.mon(f.y, 1);
    return e.blocs.some((b) => Math.abs(b.x - f.x) < 0.5 && Math.abs(b.y - y) < 0.1) || this.cossos().some((o) => Math.abs(o.x - f.x - 0.5) < 0.6 && Math.abs(o.y - y) < 0.1);
  }
  /** Quines peces que obren reixes estan activades (per dibuixar-les). */
  actives(corrent = this.corrent(), raigs = this.raigs(corrent)): Set<Fixa> {
    return new Set(this.fixes.filter((f) => 'obre' in this.sala.peces[f.lletra] && this.activa(f, corrent, raigs)));
  }

  pas(t: Entrada): void {
    const e = this.e;
    if (e.mal || e.fet) return;
    if (t.canvia && e.altra && !e.puja && e.duu < 0 && !e.prepara) { this.canvia(); this.succeeix('canvi'); t = { dir: 0, salta: false, usa: false }; }
    // 1 · Rodes, palanques i aigua
    const deixaAnar = e.aguanta && (t.dir !== 0 || t.salta || t.usa || t.ajup); if (deixaAnar) { e.aguanta = false; this.succeeix('volant'); }
    if (t.ajup && this.sala.juntes && !e.puja && !e.penja && e.duu < 0 && !e.prepara) {
      if (e.ajupida) e.ajupida = false; else if (e.terra && Math.abs(e.vx) < 0.5) {
        // (es gira cap a on farà servei: la paret, o el buit)
        const c = Math.floor(e.x), y = Math.floor(e.y + EPS), cap = (d: number) => this.massis(c + d, y) || !this.terraSota(c + d + 0.5, e.y);
        if (!cap(e.cara) && cap(-e.cara)) e.cara = -e.cara as 1 | -1;
        e.ajupida = true; e.vx = 0; this.succeeix('ajup');
      }
    } else if (e.ajupida && (t.dir || t.salta || (t.usa && this.aMa()))) e.ajupida = false;      // (qualsevol altra cosa, i es posa dreta)
    const ma = t.usa && !deixaAnar ? this.aMa() : null;
    if (t.usa && !ma && !deixaAnar && e.juana && e.terra && !e.juana.puja) { e.juana.meta = Math.floor(e.x) + 0.5; this.succeeix('crida'); }
    if (ma && this.llesta(ma)) {
      const p = this.sala.peces[ma.lletra];
      if (p.tipus === 'roda') this.sala.basses.forEach((b, i) => { if (p.mou.includes(b.id) && !e.buidades.includes(b.id) && !(p.tap && e.fases[i] === b.nivells.length - 1)) { e.fases[i] = (e.fases[i] + 1) % (b.nivells.length - (this.ambComporta.has(b.id) ? 1 : 0)); e.fites[i] = b.nivells[e.fases[i]]; } });
      if (p.tipus === 'volant') { e.aguanta = true; e.vx = 0; }
      if (p.tipus === 'comporta') this.obreComporta(p.buida);
      if (p.tipus === 'clau') { e.claus = e.claus.includes(ma.lletra) ? e.claus.filter((l) => l !== ma.lletra) : [...e.claus, ma.lletra]; this.reparteix(); }
      if (p.tipus === 'fusible') { const i = this.caixes.indexOf(ma); e.fusibles[i] = !e.fusibles[i]; e.fusible = !e.fusible; }
      if (p.tipus === 'palanca') {
        for (const l of p.commuta ?? []) e.apagats = e.apagats.includes(l) ? e.apagats.filter((o) => o !== l) : [...e.apagats, l];
        for (const l of p.mou ?? []) e.mogudes = e.mogudes.includes(l) ? e.mogudes.filter((o) => o !== l) : [...e.mogudes, l];
        if (p.gravetat) {
          for (const o of this.cossos()) { o.y = H - o.y - ALT; o.terra = false; o.sobre = -1; o.vy = 0; o.cim = o.y; o.gir = true; o.puja = null; }
          for (const b of e.blocs) { b.y = H - b.y - 1; b.vy = -0.01; }
          e.girat = !e.girat;
        }
      }
      if (p.tipus !== 'comporta') this.succeeix(p.tipus === 'clau' ? 'roda' : p.tipus as 'roda' | 'palanca' | 'fusible' | 'volant');
    }
    for (const o of this.cossos()) if (o.aguanta && !this.volant(o)) o.aguanta = false;
    this.volants.forEach((ls, i) => { const id = this.sala.basses[i].id, n = this.sala.basses[i].nivells; if (ls.length) e.fites[i] = e.buidades.includes(id) ? n[n.length - 1] : n[this.cossos().some((o) => o.aguanta && ls.includes(this.volant(o)!.lletra)) ? 1 : 0]; });
    const puja = VEL_AIGUA * DT, falta = Math.max(0, ...e.fites.map((f, i) => Math.abs(f - e.nivells[i])));
    e.fites.forEach((f, i) => {
      const d = f - e.nivells[i];
      if (e.claus.length) e.nivells[i] = falta <= puja ? f : e.nivells[i] + (d * puja) / falta;      // (el que baixa d'un costat puja de l'altre, i acaben alhora)
      else e.nivells[i] = Math.abs(d) <= puja ? f : e.nivells[i] + Math.sign(d) * puja;
    });
    // 2 · Els blocs (i qui hi va a sobre)
    this.mouBlocs();
    for (const o of this.cossos()) if (o.sobre >= 0) { const b = e.blocs[o.sobre]; if (Math.abs(b.x + 0.5 - o.x) < 0.5 + AMPLE / 2) { if (b.y + 1 < o.y && this.xoca(o.x, b.y + 1) === 'mur') o.sobre = -1; else o.y = o.cim = b.y + 1; } }      // (si baixa i té un peu en una vora, s'hi queda. I no ha caigut: l'altra, que s'espera, no ha de fer mal quan hi canviem)
    for (const o of this.cossos()) if (o.ajupida && (!o.terra || (this.aigua(o.x, o.y) ?? -1) - o.y > 0.3)) o.ajupida = false;      // (si cau, o si l'aigua li arriba a la cara, s'aixeca)
    for (const o of this.cossos()) if (!o.puja) e.blocs.forEach((b, i) => {
      if (o.sobre === i || o.x + AMPLE / 2 <= b.x + 0.02 || o.x - AMPLE / 2 >= b.x + 0.98) return;
      const puja = b.y + 1 - o.y;
      if (o.terra && puja > 0.01 && puja < 0.25) { o.y = o.cim = b.y + 1; o.sobre = i; }                                    // (un plat o una caixa que puja, i hi té un peu a sobre: l'aixeca)
      else if (b.vy < -2 && b.y > o.y && b.y < o.y + ALT - 0.1) e.mal = 'caiguda';                                   // (li ha caigut una caixa al cap)
    });
    // 3 · El que obre les reixes (que no es tanquen mentre hi hagi algú a sota)
    const corrent = this.corrent();
    let raigs = this.raigs(corrent);
    for (const l of this.lletres) {
      const p = this.sala.peces[l], qui = this.obridors.get(l) ?? [];
      const oberta = e.obertes.includes(l), si = (f: Fixa) => this.activa(f, corrent, raigs);
      const obre = qui.length > 0 && (p.tipus === 'reixa' && p.cal === 'tot' ? qui.every(si) : qui.some(si));
      const ocupada = this.reixes.some((r) => { const y = this.mon(r.y, 1); return r.lletra === l && (this.cossos().some((o) => Math.abs(o.x - r.x - 0.5) < 0.5 + AMPLE / 2 && o.y < y + 1 && o.y + ALT > y)
        || e.blocs.some((b) => Math.abs(b.x - r.x) < 1 && Math.abs(b.y - y) < 1)); });
      if (!obre && oberta && ocupada) this.encallades.add(l); else this.encallades.delete(l);
      if (obre === oberta || (!obre && ocupada)) continue;
      e.obertes = obre ? [...e.obertes, l] : e.obertes.filter((o) => o !== l);
      raigs = this.raigs(corrent);
      this.succeeix('porta');
    }
    for (const f of this.fixes) { const p = this.sala.peces[f.lletra]; if ((p.tipus === 'motor' || p.tipus === 'fusible') && p.buida && this.activa(f, corrent, raigs)) this.obreComporta(p.buida); }
    // 4 · Cadascuna
    this.mouCos(t, raigs);
    const va = t.altra ?? 0; if (va && e.altra) { e.altra.ajupida = false; if (e.altra.aguanta) { e.altra.aguanta = false; this.succeeix('volant'); } }
    if (e.altra && (va || !this.reposa(e.altra, raigs))) { this.canvia(); this.mouCos({ dir: va, salta: false, usa: false }, raigs); this.canvia(); }
    if (e.juana && (e.juana.meta !== null || !this.reposa(e.juana, raigs))) { const dir = this.camiJuana(e.juana); this.canvia(e.juana); this.mouCos({ dir, salta: false, usa: false }, raigs); this.canvia(e.juana); }
    if (this.carros.length) this.copien();
    e.fet = !e.mal && this.cossos().every((o) => this.aLaSortida(o));
  }

  /** La Juana va cap a on l'han cridada, sempre per pla: no salta, no puja ni baixa cap graó, no empeny res i no es mulla els peus. On no pot més, s'hi queda. */
  private camiJuana(j: NonNullable<Estat['juana']>): -1 | 0 | 1 {
    if (j.meta === null || !j.terra) return 0;
    const d = j.meta - j.x, dir = Math.sign(d) as -1 | 0 | 1, mig = Math.floor(j.x) + 0.5;
    if (Math.abs(d) < 0.03 + j.vx ** 2 / (2 * FRENA)) { if (!j.vx) j.meta = null; return 0; }
    if (Math.floor(j.meta) === Math.floor(j.x)) return dir;
    const c = mig + dir, n = this.aigua(c, j.y), pot = this.xoca(c, j.y + 0.02) === null && this.terraPla(c, j.y) && (n === null || n < j.y + 0.35);
    if (!pot && (mig - j.x) * dir < 0.5) j.meta = mig;       // (fins al mig de la casella on és)
    return Math.sign(j.meta - j.x) as -1 | 0 | 1;
  }
  private terraPla(x: number, y: number): boolean { return this.massis(Math.floor(x), Math.round(y) - 1) && Math.abs(y - Math.round(y)) < 0.05 || this.e.blocs.some((b) => b.desti === null && Math.abs(b.vy) < EPS && x > b.x && x < b.x + 1 && Math.abs(b.y + 1 - y) < 0.05); }
  private obreComporta(ids: string[]): void {
    const e = this.e, noves = ids.filter((id) => !e.buidades.includes(id)); if (!noves.length) return;
    e.buidades = [...e.buidades, ...noves]; this.sala.basses.forEach((b, i) => { if (noves.includes(b.id)) e.fites[i] = b.nivells[b.nivells.length - 1]; }); this.succeeix('comporta');
  }
  /** El volant que té a l'abast, dreta a terra. */
  volant(o: Cos): Fixa | null { return o.terra ? this.comandaments.find(({ x, y, lletra }) => this.sala.peces[lletra].tipus === 'volant' && Math.abs(x + 0.5 - o.x) < 1 && Math.abs(this.mon(y, 1) - o.y) < 0.5) ?? null : null; }
  aguantat(lletra: string): boolean { return this.cossos().some((o) => o.aguanta && this.volant(o)?.lletra === lletra); }
  /** La que s'espera no fa res ni li passa res: no cal calcular-la. */
  private reposa(o: Cos, raigs: Raig[]): boolean {
    if (this.esVeu(o, raigs)) return false;
    if (o.penja && !o.vx) return (this.aigua(o.x, o.y) ?? -1) < o.y;
    return o.terra && !o.vx && !o.vy && !o.puja && o.duu < 0 && !o.pausa && !o.prepara && !o.empeny && !o.alerta && this.aiguaQuieta() && (this.aigua(o.x, o.y) ?? -1) < o.y && this.xoca(o.x, o.y - 0.005) !== null;
  }
  /** La toca algun raig de càmera? */
  private esVeu(o: Cos, raigs: Raig[]): boolean {
    const y0 = this.mon(o.y, ALT) + 0.05, y1 = y0 + (o.ajupida ? AJUPIDA : ALT) - 0.1, x0 = o.x - AMPLE / 2 + 0.05, x1 = o.x + AMPLE / 2 - 0.05;
    return raigs.some((r) => r.mena === 'camera' && r.trams.some((s) => Math.min(s.x0, s.x1) < x1 && Math.max(s.x0, s.x1) > x0 && Math.min(s.y0, s.y1) < y1 && Math.max(s.y0, s.y1) > y0));
  }
  aLaSortida(o: Cos): boolean { return o.terra && (!this.gabies.includes(o.sobre) || this.carrosQuiets()) && this.sortides.some(([x, y]) => Math.abs(o.x - x - 0.5) < 0.3 && Math.abs(o.y - this.mon(y, 1)) < 0.1); }

  /** L'altra va sola cap a la sortida, on ja l'esperen: cap on ha de caminar en aquest pas, o null si no pot (no és al mateix pla, o ja hi és). */
  vaSola(): -1 | 0 | 1 | null {
    const e = this.e, o = e.altra; if (!o || !o.terra || o.puja || o.penja || e.mal || e.fet || !this.aLaSortida(e)) return null;
    const ds = this.sortides.filter(([, y]) => Math.abs(o.y - this.mon(y, 1)) < 0.1).map(([x]) => x + 0.5 - o.x).sort((a, b) => Math.abs(a) - Math.abs(b)); if (!ds.length) return null;
    return Math.abs(ds[0]) < 0.1 ? 0 : (Math.sign(ds[0]) as -1 | 1);
  }
  /** Hi arribaria i s'acabaria la sala, sortint de com està tot ara? Ho prova amb les regles de debò, sense deixar-ne rastre: caminant recte, sense empènyer res ni moure cap carro. */
  potAnarSola(): boolean {
    if (!this.vaSola()) return false;
    const abans = this.e, sona = this.succeeix; let be = false, toca = false, parada = 0;
    this.e = this.copia(); this.succeeix = (s) => { if (s === 'empeny' || s === 'copia' || s === 'topa') toca = true; };
    for (let k = 0; k < 900 && parada < 20; k++) {
      const altra = this.vaSola(); if (altra === null) break;
      const { x } = this.e.altra!; this.pas({ dir: 0, salta: false, usa: false, altra });
      if (this.e.fet) { be = !toca; break; }
      if (toca || this.e.mal) break;
      parada = Math.abs(this.e.altra!.x - x) > 0.005 || (this.e.juana && this.e.juana.meta !== null && this.aLaSortida(this.e.altra!)) ? 0 : parada + 1;      // (si ja hi és i la Juana encara ve, s'espera)
    }
    this.e = abans; this.succeeix = sona; return be;
  }

  /** La vora on es pot agafar, cap aquí i no més amunt que això: on posarà els peus, i de quin bloc és (o -1). */
  private vora(dir: number, abast: number): { x: number; y: number; bloc: number } | null {
    const e = this.e, px = e.x + dir * (AMPLE / 2 + 0.12), cx = Math.floor(px);
    const tries: { x: number; y: number; bloc: number }[] = []; if (this.engabiada(e)) return null;
    for (let k = Math.floor(e.y + EPS) + 1; k <= Math.floor(e.y + EPS) + 2; k++) if (this.massis(cx, k - 1) && !this.tancada(cx, this.mon(k - 1, 1)) && !this.massis(cx, k)) tries.push({ x: dir > 0 ? cx : cx + 1, y: k, bloc: -1 });
    e.blocs.forEach((b, i) => { if (b.desti === null && px > b.x && px < b.x + 1 && !this.gabies.includes(i)) tries.push({ x: dir > 0 ? b.x : b.x + 1, y: b.y + 1, bloc: i }); });
    for (const v of tries.sort((a, b) => a.y - b.y)) {
      if (v.y - e.y < 0.12 || v.y - e.y > abast) continue;
      const x = v.x + dir * (AMPLE / 2 + 0.04);
      if (this.xoca(x, v.y + EPS) === null && this.xoca(e.x, v.y + EPS) === null) return { x, y: v.y, bloc: v.bloc };
    }
    return null;
  }
  /** Amb l'altra agenollada, arriba a una vora de dues caselles: si és a baix, li fa d'escala; si és a dalt, a la vora, li dona la mà. (També damunt d'una mateixa caixa: l'una s'hi ajup i l'altra s'hi enfila.) */
  voraAmbAjuda(dir: number): { x: number; y: number; bloc: number; xm?: number; ajuda?: boolean } | null {
    const e = this.e, o = e.altra; if (!o?.ajupida || !o.terra || this.engabiada(e) || this.engabiada(o)) return null;
    const baix = Math.abs(o.y - e.y) < 0.12 && Math.abs(o.x - e.x) < A_PROP && (o.x - e.x) * dir > -0.3;
    const des = baix ? Math.max(e.x * dir, o.x * dir) * dir : e.x, cx = Math.floor(des) + dir, px = cx + 0.5, tries: { x: number; y: number; bloc: number }[] = [];
    for (let k = Math.ceil(e.y + ABAST_TERRA - EPS); k <= e.y + ABAST_AJUDA; k++) if (this.massis(cx, k - 1) && !this.tancada(cx, this.mon(k - 1, 1)) && !this.massis(cx, k)) tries.push({ x: dir > 0 ? cx : cx + 1, y: k, bloc: -1 });
    e.blocs.forEach((b, i) => { if (b.desti === null && Math.abs(b.vy) < EPS && px > b.x && px < b.x + 1 && b.y + 1 > e.y + ABAST_TERRA && b.y + 1 < e.y + ABAST_AJUDA && !this.gabies.includes(i)) tries.push({ x: dir > 0 ? b.x : b.x + 1, y: b.y + 1, bloc: i }); });
    for (const v of tries) {                                       // (i que no hi hagi cap sostre entremig)
      const x = v.x + dir * (AMPLE / 2 + 0.04), dalt = Math.abs(o.y - v.y) < 0.12 && (o.x - v.x) * dir > 0 && (o.x - v.x) * dir < 1;
      if ((baix || dalt) && [x, des, e.x].every((q) => this.xoca(q, v.y + EPS) === null) && [des, e.x].every((q) => [0.5, 1, 1.5].every((d) => this.xoca(q, e.y + d) === null))) return { ...v, x, xm: baix ? o.x : undefined, ajuda: true };
    }
    return null;
  }
  private enfila(v: { x: number; y: number; bloc: number; xm?: number; ajuda?: boolean }, dir: number): void {
    const e = this.e, b = e.blocs[v.bloc];
    e.puja = { x0: e.x, y0: e.y, x1: v.x - (b?.x ?? 0), y1: v.y - (b?.y ?? 0), bloc: v.bloc, k: 0, temps: 0.3 + 0.38 * (v.y - e.y) + (v.xm === undefined ? 0 : 0.25), xm: v.xm, ajuda: v.ajuda };
    e.vx = e.vy = 0; e.terra = false; e.sobre = -1; e.prepara = 0; e.empeny = 0; e.coiot = 0; if (dir) e.cara = dir as 1 | -1;
    this.succeeix('enfila');
  }

  /** Un pas d'una de les dues (la que ara és a `e`): caminar, empènyer, saltar, enfilar-se, caure i el que li pot passar. */
  private mouCos(t: Entrada, raigs: Raig[]): void {
    const e = this.e;
    let { dir } = t;
    if (e.pausa > 0) { e.pausa = Math.max(0, e.pausa - DT); dir = 0; }
    e.solta = Math.max(0, e.solta - DT);
    if (e.puja) this.passaPuja();
    else if (e.penja && this.penjada(dir, t)) { /* a la barra */ }
    else if (e.duu >= 0 && this.segueix(dir)) { /* va enganxada a la caixa */ }
    else {
      // Salt: si té una vora a tocar, s'hi enfila; si va llançada, surt de seguida; si està parada, primer s'ajup
      e.coiot = e.terra ? 0.08 : e.coiot > 0 ? Math.max(0, e.coiot - DT) : e.coiot;       // (-1: ha saltat)
      const salta = () => { e.vy = SALT; if (dir) { e.vx = dir * Math.max(SALT_PARADA, e.vx * dir); e.cara = dir; } e.terra = false; e.sobre = -1; e.coiot = -1; e.prepara = 0; e.cim = e.y; this.succeeix('salt'); };
      if (e.prepara > 0) { e.prepara -= DT; if (e.prepara <= 0) salta(); else dir = 0; }
      else if (t.salta && e.coiot > 0 && !e.pausa) {
        const v = this.vora(dir || e.cara, ABAST_TERRA) ?? this.voraAmbAjuda(dir || e.cara);
        if (v) { this.enfila(v, dir || e.cara); return; }
        if (e.vx * dir > 1.5 || !e.terra) salta(); else { e.prepara = PREPARA; dir = 0; }
      }
      // De costat
      const cau = !e.terra && e.coiot === 0, meta = cau ? dir * Math.min(BAIXA, Math.abs(e.vx) + 0.3) : dir * CAMINA, ac = cau ? 30 : e.terra ? (dir && e.vx * dir >= 0 ? AGAFA : FRENA) : dir ? GIRA_AIRE : 0.6;
      e.vx += Math.sign(meta - e.vx) * Math.min(Math.abs(meta - e.vx), ac * DT);
      if (dir) e.cara = dir;
      if (dir !== e.alerta) e.alerta = 0;
      // (ningú no rellisca al buit: si deixa anar, o si empenyia una caixa que ha caigut, s'atura a la vora)
      if ((!dir || e.alerta) && e.terra && !this.terraSota(e.x + e.vx * DT, e.y)) e.vx = 0;
      if (e.vx) {
        const s = Math.sign(e.vx), nx = e.x + e.vx * DT, q = this.xoca(nx, e.y);
        if (q === null) { e.x = nx; e.empeny = Math.max(0, e.empeny - DT); }
        else {
          const vora = q === 'mur' ? (s > 0 ? Math.floor(nx + AMPLE / 2) : Math.ceil(nx - AMPLE / 2)) : (s > 0 ? e.blocs[q].x : e.blocs[q].x + 1);
          const x = vora - s * AMPLE / 2;
          if ((x - e.x) * s >= 0 && this.xoca(x, e.y) === null) e.x = x;
          e.vx = 0;
          if (q !== 'mur' && e.terra && dir === s) {
            const b = e.blocs[q];
            e.empeny += DT;
            if (b.desti === null && e.sobre !== q && b.y + 1 - e.y > 0.45 && e.empeny > ESPERA && this.potAnar(q, s)) { e.alerta = dir; e.duu = q; this.succeeix('empeny'); }
          } else e.empeny = 0;
          if (!e.terra && dir === s && e.vy > -8) { const v = this.vora(s, ABAST_AIRE); if (v) { this.enfila(v, s); return; } }
        }
      } else e.empeny = 0;
      // Amunt i avall
      if (!e.terra && e.qui === 'iri' && !e.solta && e.vy < 2.2 && this.agafa()) return;
      e.vy = Math.max(e.vy - G_JO * DT, this.e.girat || e.gir ? -7 : -30);
      const ny = e.y + e.vy * DT, q = this.xoca(e.x, ny), abans = e.terra;
      if (q === null) { e.y = ny; e.terra = false; e.sobre = -1; if (abans) e.cim = e.y; e.cim = Math.max(e.cim, e.y); }
      else if (q !== 'mur' && e.blocs[q].y > e.y + 0.3) {               // (hi ha tocat amb el cap: si baixa, l'empeny avall)
        const y = Math.min(e.y, e.blocs[q].y - ALT); if (this.xoca(e.x, y) === null) e.y = y;
        e.vy = Math.min(e.vy, -VEL_PLATAFORMA); e.terra = false; e.sobre = -1;
      } else if (e.vy <= 0) {
        e.y = q === 'mur' ? Math.floor(ny + EPS) + 1 : e.blocs[q].y + 1;
        const alt = e.cim - e.y;
        if (!abans && alt > 0.15) { this.succeeix('terra', alt); if (alt > 1.15) { e.pausa = ATERRA; e.vx = 0; } else if (alt > 0.5) e.vx *= 0.7; }
        e.vy = 0; e.terra = true; e.sobre = q === 'mur' ? -1 : q;
        if (alt > CAIGUDA && !this.e.girat && !e.gir) e.mal = 'caiguda';
        e.gir = false;                                                    // (la caiguda suau és només la del gir: si ja toca de peus a terra, la perd)
        e.cim = e.y;
      } else e.vy = 0;
    }
    // L'aigua i les càmeres
    const n = this.aigua(e.x, e.y);
    if (n !== null && n - e.y > FONDARIA) e.mal = 'aigua';
    if (this.esVeu(e, raigs)) e.mal = 'vista';
  }

  /** Si té una barra a l'abast de les mans, s'hi agafa. */
  private agafa(): boolean {
    const e = this.e, b = this.barres.find((q) => q.x === Math.floor(e.x) && q.y + BARRA - MANS - e.y < 0.15 && q.y + BARRA - MANS - e.y > -0.22); if (!b) return false;
    const y = b.y + BARRA - MANS; if (this.xoca(e.x, y) !== null) return false;
    e.y = e.cim = y; e.gir = false; e.penja = true; e.vx = e.vy = 0; e.sobre = -1; e.coiot = -1; e.empeny = 0; e.prepara = 0; this.succeeix('penja'); return true;
  }
  /** Penjada: avança amb les mans, s'enfila si arriba a una vora, se'n va d'un salt o es deixa caure. Fals: ja no hi és. */
  private penjada(dir: number, t: Entrada): boolean {
    const e = this.e, b = this.barra();
    if (!b || t.usa) { e.penja = false; e.solta = 0.35; e.vx = 0; e.vy = 0; e.cim = e.y; return false; }
    if (dir) e.cara = dir as 1 | -1;
    if (t.salta && dir) { e.penja = false; e.solta = 0.16; e.vx = dir * CAMINA; e.vy = SALT_PENJA; e.cim = e.y; this.succeeix('salt'); return false; }
    e.vx = dir * VEL_PENJA; e.vy = 0;
    const nx = e.x + e.vx * DT, hiHa = this.barres.some((q) => q.y === b.y && q.x === Math.floor(nx + dir * 0.15));
    if (dir && this.xoca(nx, e.y) !== null) { e.vx = 0; const v = this.vora(dir, ABAST_AIRE); if (v) { e.penja = false; this.enfila(v, dir); } }
    else if (dir && hiHa) e.x = nx; else e.vx = 0;
    return true;
  }

  private passaPuja(): void {
    const e = this.e, p = e.puja!, b = e.blocs[p.bloc], k = Math.min(1, p.k + DT / p.temps), suau = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };
    const x1 = p.x1 + (b?.x ?? 0), y1 = p.y1 + (b?.y ?? 0);
    e.puja = { ...p, k };
    if (p.xm === undefined) { e.x = p.x0 + (x1 - p.x0) * suau((k - 0.45) / 0.5); e.y = p.y0 + (y1 - p.y0) * suau(k / 0.72); }
    else { const a = suau(k / 0.38), b = suau((k - 0.4) / 0.4); e.x = p.x0 + (p.xm - p.x0) * a + (x1 - p.xm) * suau((k - 0.62) / 0.36); e.y = p.y0 + ESGLAO * a + (y1 - p.y0 - ESGLAO) * b; }
    if (k < 1) return;
    e.puja = null; e.gir = false; e.cim = e.y;
    if (this.xoca(e.x, e.y + EPS) !== null) { e.x = p.x0; if (this.xoca(e.x, e.y + EPS) !== null) e.y = e.cim = p.y0; e.terra = false; return; }   // (mentre pujava, s'hi ha posat alguna cosa)
    e.terra = true; e.sobre = p.bloc;
    if (p.ajuda && e.altra?.ajupida) e.altra.ajupida = false;      // (la que l'ha ajudada, ja hi és: s'aixeca)
  }

  /** Empenyent: fins al final de la casella. Torna fals quan deixa anar la caixa. */
  private segueix(dir: number): boolean {
    const e = this.e, b = e.blocs[e.duu], s = e.cara;
    if (b.desti === null) {
      if (dir === s && b.vy && b.y > e.y - 0.3) { e.vx = 0; return true; }              // (cau, o s'acaba d'aturar: ho mira un instant)
      if (dir !== s || !this.potAnar(e.duu, s)) { e.duu = -1; e.vx = 0; if (dir !== s) e.empeny = 0; return false; }
      this.succeeix('empeny');
    }
    const x = (s > 0 ? b.x : b.x + 1) - s * AMPLE / 2;
    if (Math.abs(b.y - e.y) > 0.6 || !this.terraSota(x, e.y) || this.xoca(x - s * EPS, e.y) !== null) { e.duu = -1; e.vx = 0; return false; }
    e.x = x; e.vx = b.vx; e.vy = 0; e.empeny = 1;
    return true;
  }

  /** Un moment on es pot tornar sense por de tornar a caure al mateix lloc. */
  segur(): boolean { return !this.e.mal && this.quiet() && this.cossos().every((o) => (o.terra || o.penja) && (this.aigua(o.x, o.y) ?? -1) < o.y); }
}
