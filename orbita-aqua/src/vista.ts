/**
 * El dibuix: l'estació tallada, com les sales de Cota 90, i a fora l'espai. Es construeix sola a partir dels trams, cadascun
 * al lloc on és de debò.
 *
 * - La càmera no gira mai quan gira la gravetat: es gira ella. Només es desplaça una mica cap a la banda que per a ella és
 *   amunt, i així sempre es veu la cara que trepitja.
 * - Cap on cau tot es veu en cinc llocs: la fletxa de les palanques, els llums que pengen, la pols, la ratlla de llum de les
 *   cares que fan de terra i l'aigua.
 * - `mapa` (tecla V) allunya la càmera fins que hi cap l'estació sencera. No és un dibuix a part: és la mateixa escena.
 * - `portada`: com la de Cota 90, la mateixa escena: l'estació tallada a la dreta, amb la Vet a l'entrada, i a l'esquerra l'espai i
 *   Aqua, on va el títol. La càmera va i ve a poc a poc i segueix una mica el ratolí.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Persona, tactil, animaActivador, animaMarca, encenMarca, fesActivador, fesMarca, moviment, type Activador, type Gest, type Marca } from '@resclosa/comu.ts';
import { GRAONS, type Grao } from '@resclosa/qualitat.ts';
import { AVALL, COSTAT, MANS, Mon, RX, RY, es_emissor, type Fet, type G, type Jo, type Manera, type Palanca, type Qui } from './mon.ts';
import { Aixeta } from './aixeta.ts';
import type { Pla } from './estacio/pla.ts';
import { T as TX } from './text.ts';
import { Trossos, ajunta } from './trossos.ts';
import { Vida, type SoVida } from './vida.ts';
import { encalla, raigDins, type Encallada } from '../../src/encallada.ts';

const { sin, cos, min, max, abs, PI } = Math;
/** A quina velocitat se'n va l'Iri per la resclosa d'aire. */ const MARXA = 3; /** La sala on arriba l'Iri: d'allà en endavant, si una en té una altra, és que hi van separades. */ const IRI_ARRIBA = 31;
const FONS = -2.6, DAVANT = 0.55, ANGLE = 26;
/** A quina fondària són les caixes de fusible (en un braç, com les palanques, perquè s'hi arribi amb la mà). */
const ENDOLL = -0.8;
/** El gest de la palanca: fins quan hi té la mà, i quan el cos ja torna a ser on és de debò (segons). */
const MA_FINS = 0.15, MA_FI = 0.32;
/** Passar per un tub: quan ja és tota a dins, quan comença a sortir i quan ja és on és de debò (segons). */
const TUB_DINS = 0.12, TUB_FORA = 0.18, TUB_FI = 0.36;
/** On són, de davant a darrere, els tres raigs de cada emissor (una cortina: no s'hi passa per cap banda). */
const RAIG_Z = [-1.7, -0.7, 0.25];
/** A la portada, on va Aqua: es desplaça el cel sencer. */
const PORT_CEL = [-58, -47];
const atzar = (l: number) => () => { l = (l * 1664525 + 1013904223) % 4294967296; return l / 4294967296; };
type Std = THREE.MeshStandardMaterial;

/** Punts que volen i cauen cap on toca: gotes, pols i espurnes. */
class Gotes {
  punts: THREE.Points; private p: Float32Array; private m: Float32Array; private g: ({ vx: number; vy: number; t: number; dura: number; mida: number; ax: number; ay: number } | null)[]; private i = 0;
  constructor(n: number, color: string, mapa: THREE.Texture, suma = false) {
    this.p = new Float32Array(n * 3); this.m = new Float32Array(n); this.g = Array(n).fill(null);
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); b.setAttribute('mida', new THREE.BufferAttribute(this.m, 1));
    this.punts = new THREE.Points(b, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) }, m: { value: mapa }, h: { value: 900 } }, transparent: true, depthWrite: false, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute float mida; uniform float h; varying float k; void main(){ k = mida > 0. ? 1. : 0.; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = mida * h / -q.z; }',
      fragmentShader: 'uniform vec3 c; uniform sampler2D m; varying float k; void main(){ if (k < .5) discard; gl_FragColor = vec4(c, texture2D(m, gl_PointCoord).a); }' })); this.punts.frustumCulled = false; this.punts.renderOrder = 8;
  }
  tira(x: number, y: number, z: number, vx: number, vy: number, dura: number, mida: number, g: G, pes = 9): void { const i = (this.i = (this.i + 1) % this.g.length), D = g < 0 ? [0, 0] : AVALL[g]; this.g[i] = { vx, vy, t: 0, dura, mida, ax: D[0] * pes, ay: D[1] * pes }; this.p.set([x, y, z], i * 3); }
  pinta(dt: number, h: number): void {
    (this.punts.material as THREE.ShaderMaterial).uniforms.h.value = h;
    this.g.forEach((q, i) => { if (!q) return; q.t += dt; if (q.t > q.dura) { this.g[i] = null; this.m[i] = 0; return; } q.vx += q.ax * dt; q.vy += q.ay * dt; this.p[i * 3] += q.vx * dt; this.p[i * 3 + 1] += q.vy * dt; this.m[i] = q.mida * min(1, (1 - q.t / q.dura) * 2); });
    this.punts.geometry.attributes.position.needsUpdate = this.punts.geometry.attributes.mida.needsUpdate = true;
  }
}

export class Vista {
  renderer = new THREE.WebGLRenderer({ antialias: true }); escena = new THREE.Scene(); cam = new THREE.PerspectiveCamera(ANGLE, 1, 1, 3000);
  /** Veure-ho tot: l'estació sencera, amb el camí fet. */ mapa = false;
  /** Veure la sala sencera (tecla V), i quanta estona s'ensenya sencera en entrar-hi (si no hi cap). */ salaFixa = false; sala = 0;
  /** La portada: la càmera emmarca l'entrada i Aqua. */ portada = false;
  /** Al pròxim frame, la càmera hi va de cop, sense lliscar (en obrir el joc). */ deCop = false;
  private portK = 0; private ratoli = [0, 0]; private gir = [0, 0]; private port = { x: 0, y: 0 };
  trepitja: (k: number) => void = () => {};
  /** L'última cosa que ha caigut: cap on, amb quina força i quant fa. */ private empenta = { x: 0, y: -1, k: 0, t: 1 };
  private m!: Mon; private cossos = {} as Record<Qui, { p: Persona; suport: THREE.Group; s: number; ant: { x: number; y: number }; man: Manera; z: number; sep: number; /** Entrant a una sala: el que li falta per ser on ja és. */ resta?: [number, number] | null; inclina: number; baixa: number; /** Saltant d'una barra: l'alçada d'on penjava, i si encara en té una a sobre. */ barra?: { g: number; alt: number } | null; gronxa?: boolean; /** A fora: com està de tombada. */ gir?: number }>; private angle = 0; private t = 0; private mapaK = 0; private tremola = 0;
  /** El gest d'estirar una palanca o d'agafar un fusible: qui el fa, què toca, on era (dibuixada) i com estava. Les regles no l'esperen: només
   *  el dibuix, que s'hi queda un moment i després l'atrapa. */
  private toc: { qui: Qui; x: number; y: number; z: number; de: [number, number]; manera: Manera; t: number; fus: number; /** Cap a quin costat tenia el terra en tocar-la: en acabar el gest, la gravetat ja gira. */ r: readonly [number, number] } | null = null;
  /** Cap a una sala on van separades: l'Iri se'n va per la resclosa d'aire del fons, a tocar de la porta. Les regles ja la tenen a l'altra
   *  banda; el dibuix hi va (`de`, `a`) i, quan és fora, la fa sortir per la resclosa d'allà. */
  private marxa: { i: number; de: [number, number, number]; a: number; t: number; ultim: number } | null = null; private sortidesIri = new Map<number, THREE.Group>();
  /** A quina banda té la paret amb la resclosa d'aire per on entra l'Iri. */
  private paretIri(T: { iri?: readonly number[] | null }): 1 | -1 { return this.m.lletra(T.iri![0] + 1, T.iri![1]) === '#' ? 1 : -1; }
  /** L'ha tocada un raig: salta enrere i es desploma (on cau el terra, a `terra`). */
  private tocada: { qui: Qui; t: number; cap: number; enrere: number; terra: number } | null = null;
  /** Qui (o quina caixa) passa per un tub ara: el dibuix l'encongeix cap a la boca que xucla, una claror corre pel tub i surt creixent per l'altra. */
  private passen: { qui?: Qui; bloc?: number; de: [number, number]; a: [number, number]; on: [number, number]; t: number; i: number; k: number }[] = [];
  private tubsV: { i: number; k: number; punts: [number, number][]; llum: THREE.Sprite }[] = []; /** La càmera corre (acaba de sortir per l'altra punta d'un tub). */ private corre = 0;
  /** Quant se separa l'altra (de costat i cap al fons) si són al mateix lloc, i qui era. */
  private sep = 0; private sepZ = 0; /** Cap on es comptava `sep` al fotograma d'abans. */ private sepR: readonly number[] = COSTAT[0];
  /** S'espera a la porta amb la gravetat cap enfora: es dibuixa dreta damunt de la comporta tancada (quant hi és, 0..1). */
  private dreta = 0; private dretaDe: Qui = 'vet'; private aLaPorta: Jo[] = [];
  /** Cap on anava la càmera al fotograma d'abans. */ private fita = [0, 0]; private vora = [Infinity, Infinity];
  private ull = { x: 0, y: 0, alt: 10, ix: -0.16, iy: 0.16 }; private cel = new THREE.Group();
  private u = { uU: { value: new THREE.Vector2(0, 1) }, uRect: { value: new THREE.Vector4() }, uK: { value: 1 }, t: { value: 0 } };
  private pal: (Activador & { i: number; p: Palanca; /** Encesa: les de les altres sales són apagades. */ act: number; marques: THREE.Object3D[] })[] = []; private llums: { o: THREE.Group; i: number; a: number; v: number; x: number; y: number; bomba: Std; halo: THREE.SpriteMaterial; /** Quanta llum fa ara (0..1), i quant l'empeny l'aire: els que fallen (vida.ts). */ e: number; aire: number }[] = []; private focus: THREE.PointLight[] = []; private sol!: THREE.DirectionalLight;
  private fragils = new Map<number, THREE.Object3D>(); private blocs = new Map<number, THREE.Object3D>(); private portes: { o: THREE.Object3D; i: number; r?: [number, number]; /** El llum del motor. */ llum?: THREE.Mesh; /** S'havia de tancar i hi ha algú a sota. */ enc?: Encallada | null }[] = []; private plaques: { m: Std; i: number; tapa: THREE.Object3D | null; x: number; y: number; fil: Std; halos: THREE.Sprite[]; pols: THREE.Sprite[]; xa: number; xb: number; k: number }[] = []; private aigues: { i: number; peces: THREE.Mesh[]; u: { t: { value: number }; r: { value: THREE.Vector4 }; ll: { value: THREE.Vector4 }; mou: { value: number } } }[] = [];
  private etiquetes: { o: THREE.Mesh; i: number }[] = []; private cami!: THREE.InstancedMesh; private gotes!: Gotes; private pols!: Gotes; private espurnes!: Gotes; private vida!: Vida; private bufs: { o: THREE.Sprite; vx: number; vy: number; k: number; dura: number; mida: number; op: number }[] = []; private motes!: THREE.Points; private motesTram = -1;
  private mats!: Record<'ferro' | 'caixa' | 'fragil' | 'viu' | 'ferroC' | 'porta' | 'llumP', Std>;
  private ascs: { i: number; o: THREE.Group; cables: THREE.Mesh[]; dalt: number; hor: number }[] = []; private portesT: { o: THREE.Object3D; l: THREE.Mesh; i: number; x: number; y: number; vert: boolean; k: number }[] = []; private fantasma: THREE.Object3D[] = []; private caixaN: () => THREE.Group = () => new THREE.Group(); private fragilN: () => THREE.Group = () => new THREE.Group(); private plataformaN: (eix: 0 | 1) => THREE.Group = () => new THREE.Group();

  constructor() {
    const r = this.renderer; r.setPixelRatio(this.punts()); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; document.body.prepend(r.domElement);
    this.escena.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; this.escena.environmentIntensity = 0.2; this.escena.background = new THREE.Color('#03050b');
    const mida = () => { r.setSize(innerWidth, innerHeight); this.cam.aspect = innerWidth / innerHeight; }; addEventListener('resize', mida); mida();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.ratoli = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]; });
  }

  private q: Grao = GRAONS[GRAONS.length - 1]; private nf = 0;
  /** Píxels per punt: amb el dit, com a Cota 90, 1,5 com a molt. */
  private punts(): number { return min(devicePixelRatio, tactil ? 1.5 : 2, this.q.pr); }
  /** Com de bé es pinta (els graons de qualitat.ts, comuns amb la 90): la resolució, i la mida de l'ombra i cada quants fotogrames es refà. */
  qualitat(q: Grao): void {
    this.q = q; this.nf = 0; const o = this.sol.shadow; if (o.mapSize.x !== q.ombra) { o.mapSize.set(q.ombra, q.ombra); o.map?.dispose(); o.map = null; }
    this.renderer.setPixelRatio(this.punts());
  }
  /** El que costa, per a `?fps`. */
  cost(): { mida: string; gpu: string; crides: number; triangles: number; llums: number } {
    const gl = this.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), c = this.renderer.domElement, { calls, triangles } = this.renderer.info.render; let llums = 0; this.escena.traverseVisible((o) => { if (o instanceof THREE.Light) llums++; });
    return { mida: `${c.width}×${c.height}`, gpu: String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), crides: calls, triangles, llums };
  }
  private trossos!: Trossos; /** El que es mou o s'amaga (i no es pot fondre amb la resta), i a quin tram és el que canvia de lloc. */ private vius = new Set<THREE.Object3D>(); private llocs = new Map<THREE.Object3D, readonly [number, number, number, number]>();

  /** `pla`: el plànol de l'estació sencera; el que encara no s'ha fet hi surt en fantasma, al mapa. */
  async carrega(m: Mon, pla: Pla | null = null): Promise<void> {
    this.m = m; const E = this.escena, r = atzar(7), tl = new THREE.TextureLoader();
    const tex = async (f: string, srgb = false) => { const t = await tl.loadAsync(`tex/${f}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const pbr = async (f: string, color: string, met = 0, n = 1): Promise<Std> => { const [map, normalMap, arm] = await Promise.all([tex(f + '-color', true), tex(f + '-normal'), tex(f + '-arm')]); return new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(n, n), roughnessMap: arm, metalnessMap: met ? arm : null, metalness: met, color }); };
    const [paret, tall, fons, ferro, caixa, fragil, persona] = await Promise.all([pbr('concrete_wall_006', '#b9cad8', 0.1), pbr('dirty_concrete', '#7f93a8'), pbr('concrete_wall_006', '#7f9cb4', 0.15), pbr('rusty_metal_04', '#a9a9a6', 1), pbr('blue_metal_plate', '#d4dde6', 0.4), pbr('rusty_metal_04', '#f0b27c', 0.5), Persona.carrega('vet')]), iri = await Persona.carrega('iri');
    const llis0 = (color: string, roughness = 0.7, metalness = 0.4) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.mats = { ferro, caixa, fragil, viu: llis0('#d9e3e8', 0.4, 0.6), ferroC: llis0('#8a969e', 0.45, 0.8), porta: llis0('#8a5a2c', 0.55, 0.6), llumP: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff8a3c', emissiveIntensity: 2 }) }; fragil.emissive = new THREE.Color('#6a3208'); fragil.emissiveIntensity = 0.35;
    const llis = (color: string, roughness = 0.7, metalness = 0.4) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), llum = (c: string, e: number) => new THREE.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: e }), fosc = llis('#1b2126');
    // (la ratlla de llum de les cares que ara fan de terra)
    paret.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = 'varying vec3 vP, vN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vP = (modelMatrix * vec4(transformed, 1.)).xyz; vN = objectNormal;');
      s.fragmentShader = 'varying vec3 vP, vN; uniform vec2 uU; uniform vec4 uRect; uniform float uK;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float dins = step(uRect.x, vP.x) * step(vP.x, uRect.y) * step(uRect.z, vP.y) * step(vP.y, uRect.w), f = step(.9, dot(vN.xy, uU)) * dins * uK;
          totalEmissiveRadiance += f * (vec3(.35, .8, 1.) * 1.7 * smoothstep(.06, .035, abs(vP.z - .42)) + vec3(.1, .28, .4) * .35 * smoothstep(-2.6, .5, vP.z)); }`); };
    // (la textura es repeteix cada poques caselles, i a les parets grans se'n veia la quadrícula: dues còpies, girades i a una altra mida, barrejades amb un soroll)
    for (const mt of [tall, fons]) mt.onBeforeCompile = (s) => { s.fragmentShader = 'float az(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float sor(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(az(i), az(i + vec2(1., 0.)), f.x), mix(az(i + vec2(0., 1.)), az(i + 1.), f.x), f.y); }\n' + s.fragmentShader.replace('#include <map_fragment>', `
        { vec2 q = vMapUv; float a = sor(q * 1.3 + 7.), b = sor(q * 1.1 + 31.), l = sor(q * .37 + 3.);
          vec4 c1 = texture2D(map, q), c2 = texture2D(map, mat2(.8, -.6, .6, .8) * q * .83 + vec2(.37, .61)), c3 = texture2D(map, mat2(-.28, .96, -.96, -.28) * q * 1.21 + vec2(.71, .13));
          vec4 c = mix(mix(c1, c2, smoothstep(.38, .62, a)), c3, smoothstep(.52, .72, b)); c.rgb *= .86 + .26 * l; diffuseColor *= c; }`); };
    const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffffffd0'); g.addColorStop(0.25, '#ffffff50'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const brilla = (c: string, mida: number, op: number) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); o.scale.setScalar(mida); return o; };
    const caixaA = (w: number, h: number, d: number, mt: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D = E) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pare.add(o); return o; };

    // --- Les parets: les cares que es veuen, i el tall ---
    const net = () => ({ paret: [[], [], []] as number[][], tall: [[], [], []] as number[][], fons: [[], [], []] as number[][] }); let cares = net();      // (una malla per tram: les que no es veuen no es pinten)
    const quad = (on: keyof typeof cares, v: number[][], n: number[], uv: (p: number[]) => [number, number]) => { const [P, N, U] = cares[on]; for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...v[k]); N.push(...n); U.push(...uv(v[k])); } };
    const buit = (c: string) => c !== '#' && !es_emissor(c);
    for (const T of m.trams) { cares = net(); for (let y = T.oy; y < T.oy + T.H; y++) for (let x = T.ox; x < T.ox + T.W; x++) {
      const c = m.lletra(x, y);
      if (!buit(c)) {
        quad('tall', [[x, y, DAVANT], [x + 1, y, DAVANT], [x + 1, y + 1, DAVANT], [x, y + 1, DAVANT]], [0, 0, 1], (p) => [p[0] * 0.2, p[1] * 0.2]); const a = FONS, b = DAVANT;
        if (buit(m.lletra(x + 1, y))) quad('paret', [[x + 1, y, b], [x + 1, y, a], [x + 1, y + 1, a], [x + 1, y + 1, b]], [1, 0, 0], (p) => [p[2] * 0.4, p[1] * 0.4]);
        if (buit(m.lletra(x - 1, y))) quad('paret', [[x, y, a], [x, y, b], [x, y + 1, b], [x, y + 1, a]], [-1, 0, 0], (p) => [p[2] * 0.4, p[1] * 0.4]);
        if (buit(m.lletra(x, y + 1))) quad('paret', [[x, y + 1, b], [x + 1, y + 1, b], [x + 1, y + 1, a], [x, y + 1, a]], [0, 1, 0], (p) => [p[0] * 0.4, p[2] * 0.4]);
        if (buit(m.lletra(x, y - 1))) quad('paret', [[x, y, a], [x + 1, y, a], [x + 1, y, b], [x, y, b]], [0, -1, 0], (p) => [p[0] * 0.4, p[2] * 0.4]);
      } else {
        const f = T.H - 1 - (y - T.oy), k = x - T.ox, trencat = c === '.' && (k === 0 || k === T.W - 1 || f === 0 || f === T.H - 1) && !['S', 'X'].includes(m.lletra(x, y - 1)) && !['S', 'X'].includes(m.lletra(x, y + 1)), finestra = T.finestres.some(([a, b, w, h]) => k >= a && k < a + w && f >= b && f < b + h);      // (trencat: sense paret al fons; al costat d'una porta, no, que hi ha la reixa)
        if (!trencat && !finestra && f >= (T.d.fora ?? 0)) quad('fons', [[x, y, FONS], [x + 1, y, FONS], [x + 1, y + 1, FONS], [x, y + 1, FONS]], [0, 0, 1], (p) => [p[0] * 0.25, p[1] * 0.25]);
      }
    }
    for (const [on, mt] of [['paret', paret], ['tall', tall], ['fons', fons]] as const) { const g = new THREE.BufferGeometry(), [P, N, U] = cares[on]; if (!P.length) continue; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const o = new THREE.Mesh(g, mt); o.castShadow = on !== 'fons'; o.receiveShadow = true; E.add(o); } }

    // --- El que porta cada tram ---
    // (la caixa: un contenidor de càrrega de l'estació, pintat, amb el bastiment de ferro i cantoneres; com les de Cota 90, més fondo que ample)
    const pintura = new THREE.MeshStandardMaterial({ color: '#e3a43c', map: tall.map, roughnessMap: fragil.roughnessMap, roughness: 0.9, metalness: 0.3, normalMap: caixa.normalMap, normalScale: new THREE.Vector2(0.6, 0.6) }), pinturaF = pintura.clone(); pinturaF.color.set('#b07a2a');
    const placaGroga = llis('#d9a52c', 0.55, 0.3), placa = llis('#d8d2c0', 0.8, 0.1), bastiment = llis('#2b3137', 0.5, 0.8);
    this.caixaN = () => { const g = new THREE.Group(), Z = 0.53, w = 0.445;
      caixaA(0.9, 0.9, 1.06, pintura, 0, 0, 0, g);
      for (const a of [-1, 1]) for (const z of [-Z, Z]) { caixaA(0.98, 0.09, 0.09, bastiment, 0, a * w, z, g); caixaA(0.09, 0.9, 0.09, bastiment, a * w, 0, z, g); }
      for (const a of [-1, 1]) for (const b of [-1, 1]) { caixaA(0.09, 0.09, 1.06, bastiment, a * w, b * w, 0, g); for (const z of [-Z, Z]) caixaA(0.112, 0.112, 0.15, this.mats.ferroC, a * 0.44, b * 0.44, z, g); }      // (les cantoneres gairebé no sobresurten, perquè hi recolza les mans; però una mica sí, o parpellegen amb el bastiment)
      for (const x of [-0.2, 0, 0.2]) caixaA(0.06, 0.8, 0.03, pinturaF, x, 0, Z + 0.005, g);
      for (const y of [-0.2, 0.2]) caixaA(0.98, 0.05, 0.95, pinturaF, 0, y, 0, g);
      caixaA(0.3, 0.16, 0.02, placa, 0, 0.2, Z + 0.03, g); for (const x of [-0.08, 0.04]) caixaA(x < 0 ? 0.08 : 0.12, 0.04, 0.01, fosc, x, 0.2, Z + 0.045, g);
      return g; };
    // (la plataforma de carril: una llosa d'acer amb franges grogues i negres a la cara, i el patí que llisca pel carril del fons)
    const groc = llis('#e0b23a', 0.6, 0.35), negre = llis('#1c1f22', 0.6, 0.4);
    this.plataformaN = (eix) => { const g = new THREE.Group(), Z = 0.5;
      caixaA(0.96, 0.96, 1.0, this.mats.ferroC, 0, 0, 0, g); caixaA(0.98, 0.98, 0.9, bastiment, 0, 0, -0.02, g);
      for (let k = 0; k < 6; k++) for (const q of [-1, 1]) caixaA(0.158, 0.12, 0.02, (k + (q > 0 ? 1 : 0)) % 2 ? negre : groc, -0.395 + k * 0.158, q * 0.41, Z + 0.012, g).castShadow = false;          // (vores de franges grogues i negres, dalt i baix)
      caixaA(0.74, 0.74, 0.04, this.mats.ferroC, 0, 0, Z + 0.035, g);
      for (const q of [-1, 1]) caixaA(eix ? 0.5 : 0.2, eix ? 0.2 : 0.5, 0.7, bastiment, eix ? 0 : q * 0.25, eix ? q * 0.25 : 0, -0.8, g);          // (el patí, enganxat al carril)
      return g; };
    // (la plataforma que cau: un mòdul de bastida vell, de ferro rovellat amb el bastiment taronja i creus; el llum fa pampallugues si ella hi és a sobre)
    this.fragilN = () => { const g = new THREE.Group(), Z = 0.5, w = 0.44, led = this.mats.llumP.clone(); led.emissive.set('#ffb13d'); led.emissiveIntensity = 0.5;
      caixaA(0.84, 0.84, 0.98, ferro, 0, 0, 0, g);
      for (const a of [-1, 1]) for (const z of [-Z, Z]) { caixaA(0.96, 0.08, 0.08, fragil, 0, a * w, z, g); caixaA(0.08, 0.96, 0.08, fragil, a * w, 0, z, g); }
      for (const a of [-1, 1]) for (const b of [-1, 1]) caixaA(0.088, 0.088, 1.08, fragil, a * w, b * w, 0, g);      // (un pèl més gruixudes que les de les cares: si no, parpellegen)
      for (const z of [-Z, Z]) for (const r of [PI / 4, -PI / 4]) caixaA(1.12, 0.05, 0.04, fragil, 0, 0, z + Math.sign(z) * 0.01, g).rotation.z = r;
      for (const a of [-1, 1]) for (const r of [PI / 4, -PI / 4]) { const o = caixaA(0.04, 1.12, 0.05, fragil, a * 0.43, 0, 0, g); o.rotation.x = r; }      // (creus també de dalt a baix: la gravetat gira)
      const l = caixaA(0.13, 0.13, 0.04, led, 0, 0, Z + 0.05, g); l.castShadow = false; g.userData.led = led; return g; };
    // (les portes: reixes com les de Cota 90, amb la franja de perill groga i negra)
    const ratlles = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d')!; x.fillStyle = '#d9a21b'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#17191b';
      for (let i = -64; i < 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 80, 64); x.lineTo(i + 64, 64); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
    const avis = (rx: number, ry: number) => { const t = ratlles.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.2 }); };
    /** Una casella de reixa, com les de Cota 90: barrots d'acer de davant a darrere, dos travessers, i de cara el muntant amb la franja
     *  de perill i un collaret a cada junta. A la punta (`punta`: cap avall, a la casella), les pues. S'amaga cap amunt (dins la paret). */
    const franja = avis(1, 3), cilindre = new THREE.CylinderGeometry(0.045, 0.045, 1, 10), pua = new THREE.ConeGeometry(0.062, 0.17, 8);
    const reixa = (punta: boolean) => { const g = new THREE.Group(), zf = DAVANT - 0.16;
      for (let z = FONS + 0.2; z < DAVANT - 0.2; z += 0.3) { const o = new THREE.Mesh(cilindre, this.mats.ferroC); o.castShadow = true; o.position.z = z; g.add(o); if (punta) { o.scale.y = 0.82; o.position.y = 0.09; const p = new THREE.Mesh(pua, this.mats.ferroC); p.position.set(0, -0.405, z); p.rotation.x = PI; g.add(p); } }
      for (const q of [-0.25, 0.25]) caixaA(0.15, 0.08, DAVANT - FONS - 0.35, bastiment, 0, q, (DAVANT + FONS) / 2 - 0.12, g);
      const peu = punta ? 0.1 : 0; for (const q of [-1, 1]) caixaA(0.055, 1 - peu, 0.2, ferro, q * 0.125, peu / 2, zf, g); caixaA(0.2, 1 - peu, 0.1, franja, 0, peu / 2, zf + 0.02, g);
      for (const q of punta ? [1] : [-1, 1]) { caixaA(0.33, 0.07, 0.23, bastiment, 0, q * 0.465, zf, g); for (const k of [-0.11, 0.11]) caixaA(0.035, 0.035, 0.03, this.mats.ferroC, k, q * 0.465, zf + 0.125, g); }
      return g; };
    /** Les comportes entre sales (s'obren soles quan s'hi acosta): una planxa d'acer pintat, partida pel mig, que s'obre cap amunt i cap
     *  avall; costelles al llarg, un cantell de cara i la franja de perill a la junta. Les reixes queden per a les portes que obre una placa. */
    const pintat = llis('#8fa6ad', 0.5, 0.45), pintatF = llis('#6f868d', 0.55, 0.45), z0 = FONS + 0.12, z1 = DAVANT - 0.12, zc = (z0 + z1) / 2, gruix = z1 - z0, junta = avis(1, 0.15);
    const comporta = (alt: number) => { const g = new THREE.Group(), h = alt / 2; g.userData.h = h;
      for (const s of [1, -1]) { const m = new THREE.Group(); m.position.y = -0.5 + h * (s > 0 ? 1.5 : 0.5); m.userData.y = m.position.y; m.userData.s = s; g.add(m);
        caixaA(0.13, h - 0.01, gruix, pintat, 0, 0, zc, m); for (let z = z0 + 0.3; z < z1 - 0.15; z += 0.55) caixaA(0.16, h - 0.12, 0.3, pintatF, 0, 0, z + 0.12, m);          // (plafons en relleu, no costelles fosques: que no sembli una reixa)
        caixaA(0.22, h - 0.01, 0.09, ferro, 0, 0, z1, m); caixaA(0.23, 0.07, 0.1, junta, 0, -s * (h / 2 - 0.04), z1, m); caixaA(0.15, 0.07, gruix - 0.02, junta, 0, -s * (h / 2 - 0.04), zc, m);
        for (const q of [-0.3, 0.3]) caixaA(0.035, 0.035, 0.03, this.mats.ferroC, 0.06 * Math.sign(q), q * h, z1 + 0.05, m); }
      return g; };
    /** La caixa del motor, a la paret de cara, amb el llum que diu si és oberta. */
    const motor = (x: number, y: number, rot: number) => { const g = new THREE.Group(); g.position.set(x, y, DAVANT + 0.04); g.rotation.z = rot; caixaA(0.56, 0.4, 0.14, ferro, 0, 0, 0, g); caixaA(0.4, 0.05, 0.03, fosc, 0, -0.12, 0.08, g); const l = caixaA(0.24, 0.07, 0.04, this.mats.llumP.clone(), 0, 0.06, 0.08, g); l.castShadow = false; for (const k of [-0.22, 0.22]) caixaA(0.035, 0.035, 0.03, this.mats.ferroC, k, 0.13, 0.08, g); E.add(g); return l; };
    const marc = new THREE.Group(); E.add(marc); const vidre = new THREE.MeshBasicMaterial({ color: '#5fa8d8', transparent: true, opacity: 0.07, depthWrite: false });
    m.trams.forEach((T, i) => {
      const lloc = [T.ox - 1, T.ox + T.W + 1, T.oy - 1, T.oy + T.H + 1] as const;      // (on pot ser el que va d'una banda a l'altra de la sala)
      const cx = T.ox + T.W / 2, cy = T.oy + T.H / 2, fila = (f: number) => T.oy + T.H - f;
      for (const [c, f, w, h] of T.finestres) { const x = T.ox + c + w / 2, y = fila(f) - h / 2; for (const s of [-1, 1]) { caixaA(w + 0.24, 0.12, 0.2, fosc, x, y + (s * h) / 2, FONS, marc); caixaA(0.12, h + 0.24, 0.2, fosc, x + (s * w) / 2, y, FONS, marc); } for (let k = 1; k < w; k++) if (k % 2 === 0) caixaA(0.06, h, 0.08, fosc, x - w / 2 + k, y, FONS, marc); const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h), vidre); v.position.set(x, y, FONS); v.renderOrder = 1; E.add(v); }
      for (const p of T.palanques) {
        const ac = fesActivador(p.entre.map((g) => max(0, g) * (PI / 2)), undefined, undefined, true), o = ac.o;      // (com a la 90: mòdul comú)
        const suport = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, -FONS - 0.62, 10), ferro); suport.rotation.x = PI / 2; suport.position.z = (FONS + 0.62) / 2; o.add(suport); o.position.set(p.x, p.y, -0.62); E.add(o); this.pal.push({ ...ac, i, p, act: 0, marques: o.children.filter((q) => (q as THREE.Mesh).geometry instanceof THREE.CircleGeometry) });
      }
      // (els raigs: un emissor encastat a la paret, amb tres lents de davant a darrere, i una cortina de tres raigs vermells)
      for (const q of T.emissors) { const o = new THREE.Group(), [dx, dy] = q.d; o.position.set(q.x + 0.5 + dx * 0.5, q.y + 0.5 + dy * 0.5, 0); o.rotation.z = Math.atan2(dy, dx); E.add(o);
        caixaA(0.1, 0.62, DAVANT - FONS - 0.1, bastiment, 0.0, 0, (DAVANT + FONS) / 2, o); for (const q2 of [-1, 1]) caixaA(0.08, 0.06, DAVANT - FONS - 0.1, this.mats.ferroC, 0.03, q2 * 0.3, (DAVANT + FONS) / 2, o);      // (fosc i gairebé tot dins la paret: que no sembli una placa)
        const nuclis: THREE.Mesh[] = [], halos: THREE.Mesh[] = [], lents: Std[] = [];
        for (const z of RAIG_Z) { const l = llum('#ff2a1a', 4); lents.push(l); caixaA(0.06, 0.2, 0.2, l, 0.06, 0, z, o).castShadow = false;
          const n = new THREE.Mesh(this.raigG, new THREE.MeshBasicMaterial({ color: '#ff3a24', toneMapped: false })), h = new THREE.Mesh(this.raigG, new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
          n.scale.set(0.022, 1, 0.022); h.scale.set(0.09, 1, 0.09); n.renderOrder = h.renderOrder = 7; E.add(n, h); nuclis.push(n); halos.push(h); }
        const punta = brilla('#ff6a3a', 0.9, 0.7); E.add(punta); for (const o of [punta, ...nuclis, ...halos]) { o.visible = false; this.vius.add(o); this.llocs.set(o, lloc); } this.raigsV.push({ i, k: T.emissors.indexOf(q), nuclis, halos, punta, lents }); }      // (amagats fins que s'hi és a prop i se'ls posa a lloc: si no, tots els de l'estació s'apilaven al punt (0, 0), a la porta d'entrada, i s'hi veia una bola de foc)
      // (les barres de l'Iri: un tub d'acer de casella a casella, a l'altura de les mans, amb un suport fins a la paret del fons)
      for (let f = 0; f < T.H; f++) for (let k = 0; k < T.W; k++) { if (T.mapa[f][k] !== '=') continue; const x = T.ox + k + 0.5, y = fila(f) - 0.5, hor = T.mapa[f][k - 1] === '=' || T.mapa[f][k + 1] === '=' || !(T.mapa[f - 1]?.[k] === '=' || T.mapa[f + 1]?.[k] === '=');
        const b = new THREE.Mesh(cilindre, this.mats.ferroC); b.scale.set(1.5, 1.02, 1.5); b.position.set(x, y, -0.12); if (hor) b.rotation.z = PI / 2; b.castShadow = true; marc.add(b);
        const su = caixaA(0.06, 0.06, -0.12 - FONS, bastiment, x, y, (FONS - 0.12) / 2, marc); su.castShadow = false; caixaA(0.2, 0.2, 0.05, bastiment, x, y, FONS + 0.03, marc).castShadow = false; }
      // (les caixes de fusible, a la paret del fons: la tapa oberta, el fusible blau si hi és, un llum i el cable fins als emissors que alimenta)
      m.endolls.forEach((q, k) => { if (q.t !== i) return; const x = q.x + 0.5, y = q.y + 0.5, o = new THREE.Group(); o.position.set(x, y, ENDOLL); E.add(o);
        const brac = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, ENDOLL - FONS, 10), ferro); brac.rotation.x = PI / 2; brac.position.z = (FONS - ENDOLL) / 2; o.add(brac);
        caixaA(0.56, 0.7, 0.16, bastiment, 0, 0, 0, o); caixaA(0.46, 0.6, 0.04, fosc, 0, 0, 0.09, o).castShadow = false;
        const fu = new THREE.Group(); const cos = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 14), llis('#3d6fd8', 0.35, 0.1)); fu.add(cos); for (const s2 of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 14), llis('#c8803c', 0.3, 0.9)); c.position.y = s2 * 0.19; fu.add(c); } fu.position.z = 0.16; o.add(fu); this.vius.add(fu);
        const led = llum('#ff5a3c', 2); caixaA(0.12, 0.06, 0.03, led, 0, 0.42, 0.06, o).castShadow = false;
        const T2 = m.trams[i]; for (const n of [...q.raigs, ...q.apaga]) { const em = T2.emissors[n]; if (!em) continue; const ex2 = em.x + 0.5, ey2 = em.y + 0.5, z = FONS + 0.03, fl = llis('#3b3128', 0.5, 0.3);
          // (de costat i amunt, sense passar per davant de cap vidre: la volta més curta, per una altra fila o una altra columna)
          const talla = (xa: number, ya: number, xb: number, yb: number) => T.finestres.some(([a, b, w, h]) => max(xa, xb) > T.ox + a - 0.15 && min(xa, xb) < T.ox + a + w + 0.15 && max(ya, yb) > fila(b + h) - 0.15 && min(ya, yb) < fila(b) + 0.15), rutes: [number, number][][] = [];
          for (let v = T.oy + 1.5; v < T.oy + T.H - 1; v += 1) rutes.push([[x, y], [x, v], [ex2, v], [ex2, ey2]]); for (let v = T.ox + 1.5; v < T.ox + T.W - 1; v += 1) rutes.push([[x, y], [v, y], [v, ey2], [ex2, ey2]]); const llarg = (q: [number, number][]) => q.slice(1).reduce((s, p, n) => s + abs(p[0] - q[n][0]) + abs(p[1] - q[n][1]), 0);
          const ruta = [[[x, y], [ex2, y], [ex2, ey2]] as [number, number][], ...rutes].filter((q) => q.slice(1).every((p, n) => !talla(...q[n], ...p))).sort((p, q) => llarg(p) - llarg(q))[0] ?? [[x, y], [ex2, y], [ex2, ey2]];
          for (let n = 1; n < ruta.length; n++) { const [p, q] = [ruta[n - 1], ruta[n]], w = abs(p[0] - q[0]), h = abs(p[1] - q[1]); if (w + h > 0.01) caixaA(w + 0.05, h + 0.05, 0.03, fl, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z, E).castShadow = false; } }
        this.endollsV.push({ k, fu, led }); });
      const rodona = (x: number, y: number, z: number, gir: number): THREE.Group => { const o = new THREE.Group(), tanca = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = gir; E.add(o); o.add(tanca); this.vius.add(tanca);      // (una resclosa d'aire: una tapa rodona a la paret)
        const anell = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 10, 32), this.mats.ferroC); anell.position.z = -0.02; o.add(anell); const tapa = new THREE.Mesh(new THREE.CircleGeometry(0.56, 32), llis('#8fa6ad', 0.5, 0.45)); tanca.add(tapa); for (let r2 = 0; r2 < 8; r2++) caixaA(0.06, 0.06, 0.05, this.mats.ferroC, Math.cos(r2 * PI / 4) * 0.62, Math.sin(r2 * PI / 4) * 0.62, 0.02, o).castShadow = false;
        const vol = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 20), this.mats.ferroC); vol.position.z = 0.06; tanca.add(vol); const lv = llum('#5dffa0', 3); caixaA(0.1, 0.1, 0.04, lv, 0, 0.8, 0, o).castShadow = false; return tanca; };
      if (T.iri) { const [ix, iy] = T.iri, sd = this.paretIri(T); rodona(ix + 0.5 + sd * 0.5, iy + 0.95, (DAVANT + FONS) / 2, (sd * PI) / 2); }      // (per on ha entrat l'Iri)
      // (i, si a la sala següent van separades, per on se'n va: al fons, a tocar de la sortida)
      if (i > 0 && m.trams[i + 1]?.iri && m.trams[i + 1].num > IRI_ARRIBA) { const x = T.sortida[0] + 0.5 - T.cap[0], y = T.sortida[1], fosca = new THREE.Mesh(new THREE.CircleGeometry(0.58, 32), new THREE.MeshBasicMaterial({ color: '#04070a' })); this.sortidesIri.set(i, rodona(x, y + 0.66, FONS + 0.04, 0)); fosca.position.set(x, y + 0.66, FONS + 0.02); E.add(fosca); }
      for (let y = T.oy; y < T.oy + T.H; y++) for (let x = T.ox; x < T.ox + T.W; x++) { const c = m.lletra(x, y); if (!'-|m'.includes(c) || c === ' ') continue; const hor = c === '-' || (c === 'm' && ('-m'.includes(m.lletra(x - 1, y)) || '-m'.includes(m.lletra(x + 1, y))));
        for (const q of [-0.32, 0.32]) caixaA(hor ? 1.002 : 0.1, hor ? 0.1 : 1.002, 0.16, this.mats.ferroC, x + 0.5 + (hor ? 0 : q), y + 0.5 + (hor ? q : 0), -1.2, E); }          // (el carril: dues guies al fons, per on llisca el patí)
      for (const [x, y] of T.fragils) { const o = this.fragilN(); o.position.set(x + 0.5, y + 0.5, -0.05); E.add(o); this.fragils.set(m.clau(x, y), o); }
      for (const [x, y] of T.rescloses) {          // (cada casella de resclosa del dipòsit: una planxa d'acer massissa, amb un ull de bou, que puja dins la paret quan s'obre)
        const o = new THREE.Group(), c = new THREE.Group(); o.position.set(x + 0.5, 0, 0); caixaA(0.34, 0.98, DAVANT - FONS - 0.1, this.mats.ferroC, 0, 0, (DAVANT + FONS) / 2, c); caixaA(0.38, 0.08, DAVANT - FONS - 0.05, bastiment, 0, 0.45, (DAVANT + FONS) / 2, c);
        const ull = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 8, 20), bastiment); ull.position.set(0, 0, DAVANT - 0.03); c.add(ull); const v = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20), llis('#3d6f7c', 0.15, 0.2)); v.position.set(0, 0, DAVANT - 0.035); c.add(v);
        c.position.y = y + 0.5; c.userData = { y: y + 0.5, d: 0.9 }; o.add(c); E.add(o); this.portes.push({ o, i, r: [x, y] }); }
      if (T.pes < 1) {          // (a dins del dipòsit, sota l'aigua: un vel blau pels buits de la sala (el formigó de davant el tapa, que si no s'hi veuria on s'acaba), i bombolles que pugen a poc a poc, cap on no mana la gravetat sinó l'aigua)
        const vel = new THREE.Mesh(new THREE.PlaneGeometry(T.W - 0.02, T.H - 0.02), new THREE.MeshBasicMaterial({ color: '#2b8fb0', transparent: true, opacity: 0.16, depthWrite: false })); vel.position.set(T.ox + T.W / 2, T.oy + T.H / 2, DAVANT - 0.03); vel.renderOrder = 5; E.add(vel);
        const bmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',          // (una bombolla: gairebé només se'n veu la vora, i un punt de llum a dalt)
          fragmentShader: 'varying vec3 n; void main(){ float v = pow(1. - abs(n.z), 2.2), l = smoothstep(.93, .99, dot(n, normalize(vec3(-.45, .6, .66)))); gl_FragColor = vec4(vec3(.62, .88, .96), v * .8 + l * .9 + .05); }' }), bg = new THREE.SphereGeometry(1, 20, 14);
        for (let k = 0; k < 44; k++) { const b = new THREE.Mesh(bg, bmat), x = T.ox + 1 + ((Math.floor(k / 4) * 0.618 + (k % 4) * 0.011) % 1) * (T.W - 2), r = 0.015 + ((k * 0.37) % 1) ** 2 * 0.055, z = FONS + 0.4 + ((k * 0.73) % 1) * (DAVANT - FONS - 0.8), v = 0.3 + r * 9, f = (Math.floor(k / 4) * 0.29 + (k % 4) * 0.023) % 1; b.scale.setScalar(r); E.add(b); this.vius.add(b); this.llocs.set(b, lloc);
          this.mous.push((t) => { const q = (f + t * v / T.H) % 1; b.position.set(x + sin(t * 1.3 + k) * 0.12, T.oy + 1 + q * (T.H - 2), z); }); }
      }
      T.tubs.forEach(({ de, a }, k) => {          // (els tubs pneumàtics: una boca d'acer a cada punta, la que xucla amb un ventilador i llum blava, la que treu amb llum taronja; i el tub pel fons)
        const zt = FONS + 0.22, tub = llis('#6f7b82', 0.4, 0.85);
        for (const [[x, y], xucla] of [[de, true], [a, false]] as [[number, number], boolean][]) {
          const [dx, dy] = m.boca(x, y), o = new THREE.Group(); o.position.set(x + 0.5, y + 0.5, 0); o.rotation.z = dy > 0 ? 0 : dy < 0 ? PI : dx > 0 ? -PI / 2 : PI / 2; E.add(o);
          const fondo = DAVANT - FONS, zm = (DAVANT + FONS) / 2, color = xucla ? '#4fd8ff' : '#ff9a3c';          // (una boca de conducte que fa tota la fondària: el fons, una reixa; al davant, un marc d'acer i la vora de llum)
          caixaA(0.96, 0.08, fondo, fosc, 0, -0.46, zm, o).castShadow = false; for (let r2 = -3; r2 <= 3; r2++) caixaA(0.04, 0.05, fondo - 0.1, this.mats.ferroC, r2 * 0.13, -0.4, zm, o).castShadow = false;
          for (const sx of [-1, 1]) caixaA(0.07, 0.96, fondo, tub, sx * 0.47, 0, zm, o).castShadow = false;
          caixaA(0.16, 1.0, 0.1, this.mats.ferroC, -0.47, 0, DAVANT, o); caixaA(0.16, 1.0, 0.1, this.mats.ferroC, 0.47, 0, DAVANT, o); caixaA(1.1, 0.07, 0.07, llum(color, 2.4), 0, 0.47, DAVANT + 0.02, o).castShadow = false;
          if (m.lletra(x - dx, y - dy) === ' ') { caixaA(0.98, 0.98, fondo + 0.04, tub, 0, -1.01, zm, o); for (const q of [-0.62, -1.4]) caixaA(1.04, 0.1, fondo + 0.1, this.mats.ferroC, 0, q, zm, o); }          // (la boca dona a fora: la caixa del ventilador, per la banda de l'espai)
          const fletxa = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 3), llum(color, 1.6)); fletxa.position.set(0, xucla ? 0.1 : -0.05, DAVANT + 0.02); fletxa.rotation.z = xucla ? PI : 0; o.add(fletxa); this.vius.add(fletxa);
          this.mous.push((t) => { fletxa.position.y = xucla ? 0.15 - ((t * 0.9) % 1) * 0.45 : -0.2 + ((t * 0.9) % 1) * 0.45; (fletxa.material as Std).emissiveIntensity = 1.6 * sin(((t * 0.9) % 1) * PI); });
          
        }
        const p0: [number, number] = [de[0] + 0.5 - m.boca(...de)[0] * 0.45, de[1] + 0.5 - m.boca(...de)[1] * 0.45], p1: [number, number] = [a[0] + 0.5 - m.boca(...a)[0] * 0.45, a[1] + 0.5 - m.boca(...a)[1] * 0.45], mig: [number, number] = [p1[0], p0[1]];
        for (const [q0, q1] of [[p0, mig], [mig, p1]]) { const l = abs(q1[0] - q0[0]) + abs(q1[1] - q0[1]); if (l < 0.01) continue; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, l + 0.4, 14), tub); c.position.set((q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2, zt); if (q1[1] === q0[1]) c.rotation.z = PI / 2; E.add(c); }
        const llumT = brilla('#9fe8ff', 2.6, 0); llumT.visible = false; E.add(llumT); this.llocs.set(llumT, lloc); this.tubsV.push({ i, k, punts: [p0, mig, p1], llum: llumT }); });
      if (this.ajaguda(T.portes)) {          // (una trapa: la mateixa porta, ajaguda; es plega cap a la dreta)
        const xs = T.portes.map((p) => p[0]), x0 = min(...xs), n = max(...xs) + 1 - x0, y = T.portes[0][1], o = new THREE.Group(); o.position.set(x0, y + 0.5, 0); o.rotation.z = -PI / 2;
        for (let k = 0; k < n; k++) { const c = reixa(k === 0); c.position.y = k + 0.5; c.userData = { y: k + 0.5, d: n - k }; o.add(c); } const llum = motor(x0 + n + 0.72, y + 0.5, -PI / 2); E.add(o); this.portes.push({ o, i, llum }); }
      else if (T.portes.length) { const ys = T.portes.map((p) => p[1]), y0 = min(...ys), y1 = max(...ys) + 1, x = T.portes[0][0]; const o = new THREE.Group(), avall = this.avall(T.portes); o.position.set(x + 0.5, 0, 0);      // (oberta, es plega com un telescopi dins la casella de paret de dalt; si a dalt no hi ha paret, dins el terra, i llavors hi ha una tapa d'una casella d'ample, que s'hi pot pujar)
        for (let y = y0; y < y1; y++) { const c = reixa(y === y0); c.position.y = y + 0.5; c.userData = { y: y + 0.5, d: avall ? y0 - 1.04 - y : y1 - y }; o.add(c);
          if (avall && y === y1 - 1) { const zt = (FONS + DAVANT - 0.1) / 2, ft = DAVANT - FONS - 0.1, tp = new THREE.Group(); c.add(tp); o.userData.tapa = tp; caixaA(0.98, 0.07, ft, bastiment, 0, 0.465, zt, tp); caixaA(0.98, 0.1, 0.05, franja, 0, 0.45, DAVANT - 0.07, tp); for (const q of [-1, 1]) caixaA(0.06, 0.06, ft, ferro, q * 0.3, 0.4, zt, tp); } }
        const llum = motor(x + 0.5, avall ? y0 - 0.72 : y1 + 0.72, 0); E.add(o); this.portes.push({ o, i, llum }); }
      for (const [x, y] of T.plaques) {
        // (com a la 90: una placa groga amb volum, sobre un marc fosc, que s'enfonsa quan hi ha pes; el llum del cantell diu si la porta és oberta)
        const pl = llum('#ff8a3c', 2); let tapa: THREE.Object3D | null = null;
        for (const [a, b] of AVALL) if (m.lletra(x + a, y + b) === '#') {
          const o = new THREE.Group(); o.position.set(x + 0.5, y + 0.5, -0.05); o.rotation.z = Math.atan2(a, -b); E.add(o);
          caixaA(0.96, 0.03, 0.98, bastiment, 0, -0.485, 0, o); const t = new THREE.Group(); t.position.y = -0.44; o.add(t); tapa = t; this.vius.add(t);
          caixaA(0.84, 0.06, 0.86, placaGroga, 0, 0, 0, t); for (const z of [-0.2, 0, 0.2]) caixaA(0.7, 0.012, 0.05, bastiment, 0, 0.032, z, t);
          caixaA(0.56, 0.026, 0.02, pl, 0, 0, 0.435, t).castShadow = false;
        }
        // (el cable fins a la porta, com a la 90: dins una canal fosca amb grapes, apagat quan no hi ha pes i encès, viu, quan n'hi ha; i polsos que hi corren cap a la porta)
        const [px] = T.portes[0], xa = x + 0.5, xb = px + 0.5, L = abs(xb - xa), xm = (xa + xb) / 2, yc = y + 0.5, zc = FONS + 0.1, sg = Math.sign(xb - xa);
        caixaA(L, 0.16, 0.05, fosc, xm, yc, FONS + 0.03, E).castShadow = false; for (const q of [-1, 1]) caixaA(L, 0.025, 0.07, bastiment, xm, yc + q * 0.085, FONS + 0.05, E).castShadow = false;
        const fil = new THREE.MeshStandardMaterial({ color: '#3b3128', roughness: 0.5, metalness: 0.3, emissive: '#ffb13d', emissiveIntensity: 0.08 });
        const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, L, 10), fil); cb.rotation.z = PI / 2; cb.position.set(xm, yc, zc); E.add(cb);
        for (let d = 0.45; d < L - 0.3; d += 0.9) { const gx = xa + sg * d; caixaA(0.07, 0.2, 0.1, this.mats.ferroC, gx, yc, FONS + 0.09, E).castShadow = false; caixaA(0.03, 0.03, 0.03, fosc, gx, yc + 0.07, FONS + 0.15, E).castShadow = false; }
        caixaA(0.3, 0.3, 0.14, bastiment, xa, yc, FONS + 0.08, E).castShadow = false; caixaA(0.16, 0.05, 0.02, pl, xa, yc + 0.07, FONS + 0.16, E).castShadow = false;      // (la caixa d'empalmar, sobre la placa, amb el seu llum)
        caixaA(0.26, 0.36, 0.14, bastiment, xb - sg * 0.32, yc, FONS + 0.08, E).castShadow = false; for (const q of [-0.1, 0.1]) caixaA(0.03, 0.03, 0.03, this.mats.ferroC, xb - sg * 0.32, yc + q, FONS + 0.16, E).castShadow = false;
        const halos: THREE.Sprite[] = []; for (let d = 0.25; d < L; d += 0.5) { const h = brilla('#ffb13d', 0.55, 0); h.position.set(xa + sg * d, yc, zc + 0.05); E.add(h); halos.push(h); }
        const pols = [0, 1, 2].map(() => { const h = brilla('#ffe2a8', 0.5, 0); h.position.set(xa, yc, zc + 0.06); E.add(h); this.llocs.set(h, lloc); return h; });
        this.plaques.push({ m: pl, i, tapa, x, y, fil, halos, pols, xa, xb, k: 0 });
      }
      // (escales verticals; l'ascensor)
      for (let f = 0; f < T.H; f++) for (let k = 0; k < T.W; k++) { const c = T.mapa[f][k], x = T.ox + k + 0.5, y = fila(f) - 0.5;
        if (c === 'H') { for (const s of [-0.21, 0.21]) caixaA(0.06, 1, 0.06, this.mats.ferroC, x + s, y, -0.42, marc); for (const v of [-0.375, -0.125, 0.125, 0.375]) caixaA(0.42, 0.035, 0.035, this.mats.ferroC, x, y + v, -0.42, marc); } }      // (l'escala vertical, estreta: hi cap just ella)
      if (T.ascensor?.hor) { const q = T.ascensor, h = q.hor!, w = h.w, o = new THREE.Group();      // (la plataforma de costat: una llosa amb baranes i un llum a sota, sense cables)
        caixaA(w - 0.06, 0.3, DAVANT - FONS - 0.1, this.mats.ferroC, 0, -0.15, (DAVANT + FONS) / 2, o); caixaA(w - 0.06, 0.05, DAVANT - FONS - 0.08, this.mats.viu, 0, 0.01, (DAVANT + FONS) / 2, o).castShadow = false;
        for (const z of [FONS + 0.25, DAVANT - 0.25]) { caixaA(w - 0.2, 0.05, 0.05, this.mats.ferroC, 0, 0.75, z, o); for (const s of [-1, 1]) caixaA(0.05, 0.75, 0.05, this.mats.ferroC, s * (w / 2 - 0.12), 0.38, z, o); }
        const l = brilla('#9fe8ff', 1.2, 0.6); l.position.set(0, -0.4, 0); o.add(l); o.position.set(q.ya + w / 2, h.y, 0); E.add(o); this.ascs.push({ i, o, cables: [], dalt: 0, hor: w }); }
      else if (T.ascensor) { const q = T.ascensor, w = q.x1 - q.x0, cx2 = (q.x0 + q.x1) / 2, o = new THREE.Group(), cables: THREE.Mesh[] = []; caixaA(w - 0.06, 0.3, DAVANT - FONS - 0.1, this.mats.ferroC, 0, -0.15, (DAVANT + FONS) / 2, o); caixaA(w - 0.06, 0.05, DAVANT - FONS - 0.08, this.mats.viu, 0, 0.01, (DAVANT + FONS) / 2, o).castShadow = false;
        for (const s of [-1, 1]) { caixaA(0.06, 1.1, 0.06, this.mats.ferroC, s * (w / 2 - 0.15), 0.55, 0.3, o); const c = caixaA(0.04, 1, 0.04, fosc, s * (w / 2 - 0.35), 0, FONS + 0.4, o); c.castShadow = false; cables.push(c); caixaA(0.08, q.yb - q.ya + 3, 0.08, fosc, cx2 + s * (w / 2 - 0.1), (q.ya + q.yb) / 2 + 1, FONS + 0.1, marc); }
        caixaA(w - 0.5, 0.06, 0.06, this.mats.ferroC, 0, 1.1, 0.3, o); const l = brilla('#ffcf8a', 1.4, 0.5); l.position.set(0, 0.25, -0.2); o.add(l); o.position.set(cx2, q.ya, 0); E.add(o); this.ascs.push({ i, o, cables, dalt: q.yb + 2, hor: 0 }); }
      // (les portes entre trams: s'obren quan s'hi acosta, i es tanquen darrere d'ella)
      { const porta = (x: number, y: number, vert: boolean, i2: number, alt = 1) => { const o = new THREE.Group();
          o.position.set(x, y, 0); if (!vert) o.rotation.z = -PI / 2; const c = comporta(alt); o.add(c); E.add(o);
          const l = motor(x + (vert ? 0 : alt - 0.28), y + (vert ? alt - 0.28 : 0), vert ? 0 : -PI / 2); this.portesT.push({ o, l, i: i2, x, y, vert, k: 0 }); };
        const [sx, sy] = T.sortida, [cx3, cy3] = T.cap; if (!T.d.fora) porta(sx + 0.5 + cx3 * 0.5, sy + 0.5 + cy3 * 0.5, !!cx3, i);
        if (i === 0 && pla) { const [ex, ey] = T.entrada; porta(ex + 0.5 - cx3 * 0.5 + 0.35, ey + 0.5, true, -1, 2);
          // (i un llum de servei a la paret del fons, al costat de la reixa: si no, aquell racó sota el sostre queda negre)
          const lx = ex + 0.5 - cx3 * 0.5 + 1.6, ly = ey + 1.72, lz = FONS + 0.06; caixaA(0.34, 0.2, 0.1, bastiment, lx, ly, lz, E); caixaA(0.26, 0.12, 0.04, llum('#ffd59a', 3), lx, ly, lz + 0.06, E).castShadow = false;
          for (const d of [-0.04, 0.04]) caixaA(0.3, 0.02, 0.03, bastiment, lx, ly + d, lz + 0.09, E);
          const b = brilla('#ffcf8a', 1.1, 0.5); b.position.set(lx, ly, lz + 0.15); E.add(b); const pl = new THREE.PointLight('#ffcf8a', 3, 3, 1.4); pl.position.set(lx, ly - 0.1, lz + 0.6); E.add(pl); } }      // (la de l'entrada: més alta, de dues caselles, i una mica endins perquè no sobresurti cap a l'espai)
      // (els llums que pengen)
      if (!T.d.fora) for (let k0 = 2; k0 < T.W - 2; k0 += 5) { let millor = -1, k = k0, nota = 0;      // (el suport, clavat al formigó i mai damunt d'un vidre: si cal, una columna o dues més enllà. Ben amunt, amb tres caselles o més d'aire a sota: a l'altura del cap fan nosa. Si no hi ha lloc, cap)
        const vidre = (c: number, f: number) => T.finestres.some(([a, b, w, h]) => c >= a && c < a + w && f >= b && f < b + h);
        // (ni davant d'un tub, que hi semblaria enganxat)
        const davantTub = (c: number, f: number) => T.tubs.some((tb) => { const { xa, xb, ya, yb } = this.ruta(tb), x = T.ox + c + 0.5, y = fila(f) - 0.5, toca = (x0: number, x1: number, y0: number, y1: number) => x > min(x0, x1) - 0.6 && x < max(x0, x1) + 0.6 && y > min(y0, y1) - 0.2 && y - 1.1 < max(y0, y1) + 0.2; return toca(xa, xb, ya, ya) || toca(xb, xb, ya, yb); });
        for (const dk of [0, 1, -1, 2, -2]) { const c = k0 + dk; if (millor >= 0 || c < 2 || c > T.W - 3 || this.llums.some((l) => l.i === i && abs(l.x - T.ox - c - 0.5) < 2.5)) continue; for (let f = 2; f < T.H - 2; f++) { const net = !vidre(c, f) && !davantTub(c, f) && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => T.mapa[f + b][c + a] === '.')); let sota = 0; while (f + sota + 1 < T.H && [-1, 0, 1].every((b) => T.mapa[f + sota + 1][c + b] !== '#')) sota++; if (net && !vidre(c, f + 1) && !vidre(c, f - 1) && sota >= 3 && min(sota, 5) > nota) { nota = min(sota, 5); millor = f; k = c; } } } if (millor < 0) continue;
        const o = new THREE.Group(), x = T.ox + k + 0.5, y = fila(millor) - 0.5; caixaA(0.025, 0.8, 0.025, fosc, 0, -0.4, 0, o).castShadow = false; const p = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.16, 18, 1, true), llis('#2b343b')); p.position.y = -0.82; const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), llum('#ffc98a', 5)); b.position.y = -0.9; const h = brilla('#ffb668', 1.3, 0.45); h.position.y = -0.9; o.add(p, b, h); caixaA(0.09, 0.09, -FONS - 1.6, fosc, 0, 0, (FONS + 1.6) / 2, o).castShadow = false; o.position.set(x, y, -1.6); E.add(o); this.llums.push({ o, i, a: 0, v: 0, x, y, bomba: b.material, halo: h.material, e: 1, aire: 0 }); }
      // (el número de la sala, pintat a la paret del fons com a Cota 90: on es llegeixi sencer, sense res al davant; si no hi cap, més petit)
      if (T.num && !T.d.fora) { const penjats = this.llums.filter((l) => l.i === i), lliure = (x0: number, x1: number, y0: number, y1: number, ml = 1.2) => {
          for (let y = Math.floor(y0 - 0.4); y < y1 + 0.4; y++) for (let x = Math.floor(x0 - 0.4); x < x1 + 0.4; x++) { if (x < T.ox + 1 || x > T.ox + T.W - 2 || y < T.oy + 1 || y > T.oy + T.H - 2 || m.lletra(x, y) !== '.') return false; }
          if (T.finestres.some(([a, b, w, h]) => x1 > T.ox + a - 0.3 && x0 < T.ox + a + w + 0.3 && y1 > fila(b + h) - 0.3 && y0 < fila(b) + 0.3)) return false;      // (ni sobre el marc d'una finestra)
          if (T.tanc && x1 > T.tanc.x0 - 0.3 && x0 < T.tanc.x1 + 0.3 && y1 > T.tanc.y0 - 0.3 && y0 < T.tanc.y1 + 0.3) return false;
          if (T.tubs.some((tb) => { const { xa, xb, ya, yb } = this.ruta(tb), toca = (p0: number, p1: number, q0: number, q1: number) => x1 > min(p0, p1) - 0.45 && x0 < max(p0, p1) + 0.45 && y1 > min(q0, q1) - 0.45 && y0 < max(q0, q1) + 0.45; return toca(xa, xb, ya, ya) || toca(xb, xb, ya, yb); })) return false;      // (ni darrere d'un tub)
          return !penjats.some((l) => l.x > x0 - ml && l.x < x1 + ml && l.y > y0 - ml && l.y < y1 + ml); };
        // (i, si pot ser, on es vegi sencer amb la càmera de començar la sala, lluny de la barra de dalt i de l'ajuda de baix)
        const as = this.cam.aspect, hv = max(8.8, 13.5 / as), wv = hv * as, gT = T.g, U = gT < 0 ? [0, 0.4] : [-AVALL[gT][0], -AVALL[gT][1]], ix = -0.1 * abs(U[1]) + U[0] * 0.17, iy = 0.04 * abs(U[0]) + U[1] * 0.17;
        const ex = T.entrada[0] + 0.5, ey = T.entrada[1] + 0.5, vx = ex + (cx - ex) * 0.35, vy = ey + (cy - ey) * 0.35, dv = hv / 2 / Math.tan((ANGLE * PI) / 360), ux = vx + ix * dv, uy = vy + iy * dv, f = dv / (dv - FONS);
        const fora = (x0: number, x1: number, y0: number, y1: number) => max(0, vx - wv / 2 + 0.3 - ux - (x0 - ux) * f) + max(0, ux + (x1 - ux) * f - vx - wv / 2 + 0.3) + max(0, vy - hv / 2 + 0.8 - uy - (y0 - uy) * f) + max(0, uy + (y1 - uy) * f - vy - hv / 2 + 1);      // (quant en queda fora)
        // (i sense res al davant, ni formigó ni comportes ni aigua, des de la càmera de començar i des de la de la sala sencera; i, si pot ser, també amb la gravetat girada)
        const dg = max(T.H * 1.18, (T.W * 1.08) / as) / 2 / Math.tan((ANGLE * PI) / 360), ulls = [[ux, uy, dv], ...(T.H + 0.6 > hv || T.W + 0.6 > wv ? [[cx + ix * dg, cy + iy * cy + iy * dg, dg]] : [])], girs = [...new Set(T.palanques.flatMap((p) => p.entre))].filter((g2) => g2 >= 0).flatMap((g2) => [T.entrada, T.sortida].map((p0) => { const V = [-AVALL[g2][0], -AVALL[g2][1]], gran = T.H + 0.6 > hv || T.W + 0.6 > wv, D2 = gran ? dg : dv; const c0 = p0[0] + 0.5 + (cx - p0[0] - 0.5) * 0.35, c1 = p0[1] + 0.5 + (cy - p0[1] - 0.5) * 0.35; return [(gran ? cx : c0) + (-0.1 * abs(V[1]) + V[0] * 0.17) * D2, (gran ? cy : c1) + (0.04 * abs(V[0]) + V[1] * 0.17) * D2, D2]; }));
        const tapat = (x0: number, x1: number, y0: number, y1: number, tot: boolean) => (tot ? [...ulls, ...girs] : ulls).some(([a, b, c]) => [x0, (x0 + x1) / 2, x1].some((x) => [y0, y1].some((y) => [0.15, 0.35, 0.55, 0.75, 0.9, 1].some((s) => { const q = (s * (DAVANT - FONS)) / (c - FONS), X = x + (a - x) * q, Y = y + (b - y) * q, l = m.lletra(Math.floor(X), Math.floor(Y)); return (s === 0.55 && T.palanques.some((p) => abs(p.x - X) < 0.5 && abs(p.y - Y) < 0.5)) || '#DRo '.includes(l) || es_emissor(l) || (!!T.tanc && X > T.tanc.x0 && X < T.tanc.x1 && Y > T.tanc.y0 && Y < T.tanc.y1); }))));
        const seu = T.d.numero; let on: [number, number, number] | null = seu ? [T.ox + (T.d.mirall ? T.W - seu[0] : seu[0]), fila(seu[1]), seu[2]] : null;
        for (const [nomesVist, ml, net] of [[true, 1.2, 2], [true, 0.7, 2], [true, 1.2, 1], [false, 1.2, 2], [false, 0.7, 2], [true, 0.7, 1], [false, 0.7, 1], [true, 0.7, 0], [false, 1.2, 0]] as const) for (const k of [1, 0.8, 0.62]) { if (on) break; const w = 2.5 * k, h = 1.25 * k; let millor = -Infinity;
          for (let y = T.oy + T.H - 1.5 - h / 2; y > T.oy + 1 + h / 2; y -= 0.25) for (let x = T.ox + 1.5 + w / 2; x < T.ox + T.W - 1.5 - w / 2; x += 0.25) {
            const fo = fora(x - w / 2, x + w / 2, y - h / 2, y + h / 2); if (!lliure(x - w / 2, x + w / 2, y - h / 2, y + h / 2, ml) || (nomesVist && fo > 0) || (net && tapat(x - w / 2 - 0.2 * net, x + w / 2 + 0.2 * net, y - h / 2, y + h / 2, net === 2))) continue; const nota = (y - T.oy) / T.H - abs(x - cx) / T.W * 0.6 - fo * 10;      // (amunt i cap al mig; i si no hi cap, tan endins de la vista com pugui)
            if (nota > millor) { millor = nota; on = [x, y, k]; } } }
        if (on) { const r = atzar(90 + i), [x, y, k] = on, cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const q = cv.getContext('2d')!; q.fillStyle = '#d9d3c4';
          q.font = '900 190px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; q.fillText(String(T.num).padStart(2, '0'), 10, 168); q.font = '700 34px "Arial Narrow", Arial, sans-serif'; q.fillText(`${TX.empresa} · ${TX.titol}`.toUpperCase(), 14, 222, 490);
          q.globalCompositeOperation = 'destination-out'; for (let n = 0; n < 900; n++) { q.globalAlpha = r() * 0.6; q.beginPath(); q.arc(r() * 512, r() * 256, r() * 5, 0, 7); q.fill(); }
          const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = new THREE.Mesh(new THREE.PlaneGeometry(2.5 * k, 1.25 * k), new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: 0.42, roughness: 1, depthWrite: false })); o.position.set(x, y, FONS + 0.012); o.receiveShadow = true; E.add(o); } }
      // (l'aigua)
      if (T.tanc) {          // (l'aigua: un rectangle que va cap on mana la gravetat; les vores que no toquen el tanc són la superfície, amb onades. `p0` és on seria sense onades: la ratlla clara de la vora segueix l'onada, i no el nivell pla)
        const u = { t: this.u.t, r: { value: new THREE.Vector4() }, ll: { value: new THREE.Vector4() }, mou: { value: 0 } }, peces: THREE.Mesh[] = [];
        const cap = `uniform float t, mou; uniform vec4 r, ll; varying vec3 p; varying vec2 p0; float ona(float x, float z, float s){ float g = .55 + .45 * sin(x * .61 + t * .7 * s + 1.7) * sin(x * .23 - t * .35); return (sin(x * 2.3 + t * 1.3 * s + z) * .03 + sin(x * 5.1 - t * 1.9 + z * 2.) * .016) * (1. + mou * 5. * g); }
          vec2 posa(vec2 uv, float z){ vec2 w = vec2(mix(r.x, r.y, uv.x), mix(r.z, r.w, uv.y)); w.y += ll.w * uv.y * ona(w.x, z, -1.) + ll.z * (1. - uv.y) * ona(w.x, z, 1.); w.x += ll.y * uv.x * ona(w.y, z, -1.) + ll.x * (1. - uv.x) * ona(w.y, z, 1.); return w; }
          float vora(vec2 p){ float d = 9.; if (ll.w > .5) d = min(d, r.w - p.y); if (ll.z > .5) d = min(d, p.y - r.z); if (ll.y > .5) d = min(d, r.y - p.x); if (ll.x > .5) d = min(d, p.x - r.x); return d; }`;
        const ca = 'float ca(vec2 q){ float a = abs(sin(q.x * 1.6 + sin(q.y * 1.3 + t * .5) * 1.4)), b = abs(sin(q.y * 1.9 + sin(q.x * 1.4 - t * .4) * 1.5)); return pow(1. - min(a, b), 9.); }';
        const davant = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 80, 80), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `${cap} void main(){ vec4 w = modelMatrix * vec4(position, 1.); w.xy = posa(uv, w.z); p = w.xyz; p0 = vec2(mix(r.x, r.y, uv.x), mix(r.z, r.w, uv.y)); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `${cap} ${ca} void main(){ float d = vora(p0); vec3 c = mix(vec3(.05, .33, .42), vec3(.02, .13, .24), clamp(d / 2., 0., 1.)); c += ca(p.xy * .9) * vec3(.1, .2, .2) * .5; float v = smoothstep(.07, 0., d); gl_FragColor = vec4(c + v * vec3(.25, .55, .6), .5 + v * .4); }` }));
        davant.position.set(0, 0, DAVANT - 0.01); davant.renderOrder = 6; peces.push(davant);
        // (la superfície, de cara amunt: una per cada vora del rectangle; només es veu la que és lliure)
        for (const k of [0, 1, 2, 3]) { const g = new THREE.PlaneGeometry(1, DAVANT - FONS, 80, 10); g.rotateX(-PI / 2); const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false,
          vertexShader: `${cap} void main(){ vec4 w = modelMatrix * vec4(position, 1.); float s = uv.x; vec2 q = ${['vec2(s, 1.)', 'vec2(s, 0.)', 'vec2(1., s)', 'vec2(0., s)'][k]}; w.xy = posa(q, w.z); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
          fragmentShader: `${cap} ${ca} void main(){ if (${['ll.w', 'll.z', 'll.y', 'll.x'][k]} < .5) discard; float r2 = sin(p.x * 3. + p.y * 3. + t + p.z * 4.) * sin(p.z * 7. - t * 1.3 + p.x + p.y); gl_FragColor = vec4(vec3(.06, .3, .4) + pow(max(0., r2), 5.) * .5 + ca(vec2(p.x + p.y, p.z)) * .12, .62); }` }));
          o.position.set(0, 0, (DAVANT + FONS) / 2); o.renderOrder = 5; peces.push(o); }
        for (const o of peces) { o.frustumCulled = false; E.add(o); } this.aigues.push({ i, peces, u }); }
      // (el número, pintat al tall)
      const cv = document.createElement('canvas'), ke = tactil ? 0.375 : 1; cv.width = 1024 * ke; cv.height = 512 * ke; const q = cv.getContext('2d')!; q.scale(ke, ke);      /* (n'hi ha una per tram: al mòbil, més petites, que si no són 300 MB) */ q.textAlign = 'center'; q.fillStyle = '#ffe2b8'; q.shadowColor = '#000'; q.shadowBlur = 24 * ke; if (T.num) { q.font = '280px "Saira Stencil One"'; q.fillText(String(T.num), 512, 280); } if (T.num) { q.font = '700 92px "Saira Condensed"'; q.fillText(T.d.nom, 512, 420, 1000); }
      const et = new THREE.CanvasTexture(cv); et.colorSpace = THREE.SRGBColorSpace; const k = min(T.W * 0.9, T.H * 1.6, 11), o = new THREE.Mesh(new THREE.PlaneGeometry(k, k / 2), new THREE.MeshBasicMaterial({ map: et, transparent: true, depthTest: false, toneMapped: false })); o.position.set(cx, cy, DAVANT + 0.3); o.renderOrder = 12; E.add(o); this.etiquetes.push({ o, i });
    });

    // --- A fora: la closca, plaques solars, l'antena i la nau que les espera ---
    const x0 = min(...m.trams.map((T) => T.ox)), x1 = max(...m.trams.map((T) => T.ox + T.W)), y0 = min(...m.trams.map((T) => T.oy)), y1 = max(...m.trams.map((T) => T.oy + T.H)), panell = llis('#1a2f5c', 0.3, 0.6); this.tot = { x0: x0 - 3, x1: x1 + 3, y0: y0 - 2, y1: y1 + 2 };
    const ala = (x: number, y: number, s: number) => { caixaA(5, 0.16, 0.16, ferro, x + s * 2.5, y, -3.4, marc); for (let k = 0; k < 3; k++) for (const v of [-1, 1]) { const px = x + s * (2.4 + k * 2.1), o = caixaA(1.9, 4.4, 0.06, panell, px, y + v * 2.6, -3.4, marc); o.rotation.y = -s * 0.25; for (let h = -2; h <= 2; h++) caixaA(1.9, 0.03, 0.08, fosc, px, y + v * 2.6 + h * 0.85, -3.36, marc).rotation.y = -s * 0.25; } };
    const ult = m.trams[0], T2 = m.trams[min(3, m.trams.length - 1)]; if (!pla) { ala(x1 - 0.5, T2.oy + 5, 1); ala(ult.ox + 1, ult.oy + 3, -1); }
    for (let i = 0; i < 26; i++) { const T = m.trams[Math.floor(r() * m.trams.length)], sd = r() < 0.5, w = 0.5 + r() * 1.6, y = r() < 0.5 ? T.oy - 0.15 : T.oy + T.H + 0.15; if (sd) { const px = T.ox + 1 + r() * (T.W - 2), py = y; if (m.lletra(Math.floor(px), Math.floor(py)) === ' ' && m.lletra(Math.floor(px + w / 2), Math.floor(py)) === ' ' && m.lletra(Math.floor(px - w / 2), Math.floor(py)) === ' ') caixaA(w, 0.3, 1 + r(), fosc, px, py, -0.9 - r(), marc); } }
    { const T = m.trams[m.trams.length - 1], dalt = T.oy + T.H; if (!pla) caixaA(0.12, 3.2, 0.12, ferro, T.ox + 4, dalt + 1.6, -1.5, marc); const p = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 10, 0, PI * 2, 0, 0.9), llis('#9aa6b0', 0.5, 0.6)); (p.material as Std).side = THREE.DoubleSide; p.position.set(T.ox + 4, dalt + 2.4, -1.5); p.rotation.set(2.6, 0, 0.6); if (!pla) marc.add(p); const v = brilla('#ff5436', pla ? 0.01 : 1.2, 0.8); v.position.set(T.ox + 4, dalt + 3.3, -1.4); E.add(v); this.mous.push((t) => { (v.material as THREE.SpriteMaterial).opacity = max(0, sin(t * 1.7)) ** 2; });
      const nau = new THREE.Group(), blanc = llis('#c9c2b2', 0.55, 0.3), tar = llis('#c8622a', 0.5, 0.3), cos1 = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 3.4, 8, 24), blanc); cos1.rotation.z = PI / 2; cos1.castShadow = true; nau.add(cos1); const franja = new THREE.Mesh(new THREE.CylinderGeometry(1.17, 1.17, 0.5, 28), tar); franja.rotation.z = PI / 2; franja.position.x = 0.9; nau.add(franja); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 1.6, 16), fosc); o.rotation.z = -PI / 2; o.position.set(2.6, s * 0.75, 0); nau.add(o); caixaA(1.3, 0.12, 1.4, tar, 1.9, s * 1.25, 0, nau); } const vi = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), llum('#ffc064', 1.4)); vi.position.set(-2.05, 0.25, 0.55); vi.scale.set(0.8, 0.6, 0.7); nau.add(vi);
      const [sx, sy] = pla ? m.trams[0].entrada : T.sortida, cx4 = pla ? -1 : T.cap[0]; nau.position.set(sx + 0.5 + cx4 * 6.2, sy + 0.5, -0.9); if (cx4 < 0) nau.rotation.y = PI; E.add(nau); this.nau = nau; this.mous.push((t) => { nau.visible = !this.portada && this.portK < 0.5;      /* (a la portada, mai: ni al primer fotograma, quan portK encara és 0) */ nau.position.y = sy + 0.5 + sin(t * 0.5) * 0.12; nau.rotation.x = sin(t * 0.37) * 0.04; }); }
    // --- El rètol, pintat al tall de sota l'entrada (com el «90» de la presa) ---
    { const T = m.trams[0], cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const q = cv.getContext('2d')!; q.fillStyle = '#e4dcc8'; q.textBaseline = 'middle'; q.font = '96px "Saira Stencil One"'; const nom = TX.titol.toUpperCase(); q.fillText(nom, 8, 70); const w0 = q.measureText(nom + ' ').width; q.font = '700 58px "Saira Condensed"'; q.fillText('· ' + TX.empresa.toUpperCase(), w0 + 10, 72);
      q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { q.globalAlpha = r() * 0.5; q.beginPath(); q.arc(r() * 1024, r() * 128, r() * 4, 0, 7); q.fill(); }
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const o = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.8), new THREE.MeshStandardMaterial({ map: tx, transparent: true, opacity: 0.72, roughness: 1, depthWrite: false })); o.position.set(T.ox + 0.5 + 3.2, T.oy + 0.5, DAVANT + 0.01); E.add(o);
      this.port = { x: T.ox, y: T.oy + T.H * 0.5 }; }
    // --- El que encara no s'ha fet: el plànol, en fantasma, només al mapa ---
    if (pla) { const s1 = pla.sales[0], dx = m.trams[0].ox - s1.x, dy = m.trams[0].oy - s1.y, N = m.trams.filter((T) => T.num).length, rs = [...pla.sales.filter((s) => s.n > N && s.forma !== 'fora'), ...pla.passos.filter((q) => q.w && q.de >= N)];
      const P: number[] = [], L: number[] = []; for (const q of rs) { const [a, b, c, d] = [q.x + dx, q.x + q.w + dx, q.y + dy, q.y + q.h + dy]; P.push(a, c, FONS, b, c, FONS, b, d, FONS, a, c, FONS, b, d, FONS, a, d, FONS); L.push(a, c, FONS, b, c, FONS, b, c, FONS, b, d, FONS, b, d, FONS, a, d, FONS, a, d, FONS, a, c, FONS); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const ple = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#2a3846', transparent: true, opacity: 0, depthWrite: false }));
      const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const vores = new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ color: '#8fb3c9', transparent: true, opacity: 0 }));
      const fl = new THREE.Mesh(new THREE.RingGeometry(pla.flor.r - 0.6, pla.flor.r, 96), new THREE.MeshBasicMaterial({ color: '#8fb3c9', transparent: true, opacity: 0 })); fl.position.set(pla.flor.x + dx, pla.flor.y + dy, FONS - 0.1);
      for (const o of [ple, vores, fl]) { o.frustumCulled = false; o.renderOrder = 2; E.add(o); this.fantasma.push(o); }
      for (const q of rs) { this.tot.x0 = min(this.tot.x0, q.x + dx - 4); this.tot.x1 = max(this.tot.x1, q.x + q.w + dx + 4); this.tot.y0 = min(this.tot.y0, q.y + dy - 3); this.tot.y1 = max(this.tot.y1, q.y + q.h + dy + 3); } }
    // --- El cel: estels i Aqua, on el mar es va assecar (com a Vesper: sal, ocre, costes en graons, cap núvol) ---
    { const n = 1600, p = new Float32Array(n * 3), q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p.set([(r() - 0.5) * 420, (r() - 0.5) * 260, -300], i * 3); const k = 0.25 + r() ** 3; q.set([k, k * (0.9 + r() * 0.1), k * (0.9 + r() * 0.2)], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(q, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, depthTest: false, depthWrite: false })); o.frustumCulled = false; this.cel.add(o);
      const pl = new THREE.Mesh(new THREE.SphereGeometry(78, 96, 64), new THREE.ShaderMaterial({ uniforms: { t: this.u.t }, vertexShader: 'varying vec3 n, q; void main(){ n = normalize(mat3(modelMatrix) * normal); q = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float t; varying vec3 n, q; float h(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); } float s(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); } float b(vec3 p){ return s(p) * .5 + s(p * 2.1) * .26 + s(p * 4.3) * .14 + s(p * 8.9) * .07 + s(p * 18.) * .04; }
        void main(){ float h = b(q * 2.3 + b(q * 5.1) * .55), mar = smoothstep(.505, .48, h), costa = 1. - smoothstep(0., .012, abs(h - .49)), graons = mar * smoothstep(.35, .5, abs(fract(h * 34.) - .5)) * .12, l = max(0., dot(n, normalize(vec3(-.55, .6, .45)))), v = 1. - max(0., n.z);
          vec3 terra = mix(vec3(.56, .43, .27), vec3(.47, .45, .42), smoothstep(.3, .7, b(q * 6.3))), sal = vec3(.88, .85, .78) * (.88 + .12 * b(q * 31.)); vec3 c = mix(terra, sal, mar) * (1. - costa * .4 - graons); c = c * (.03 + l * 1.05) + vec3(.93, .88, .8) * pow(v, 3.) * (.06 + l * .55); gl_FragColor = vec4(pow(c, vec3(.75)), 1.); }`, depthTest: false, depthWrite: false })); o.renderOrder = -20; pl.renderOrder = -19;      /* (el cel, sempre al darrere de tot: amb la càmera lluny, al mapa, Aqua quedava més a prop que l'estació i la tapava) */ pl.position.set(34, -62, -300); pl.rotation.x = 0.35; this.mous.push((t) => { pl.rotation.y = t * 0.012; }); this.cel.add(pl); E.add(this.cel); }      // (Aqua gira a poc a poc, sobre un eix una mica tombat; la llum no es mou)

    // --- Els llums ---
    E.add(new THREE.HemisphereLight('#a9cbe6', '#4a4a58', 1.5)); const sol = (this.sol = new THREE.DirectionalLight('#fff0dc', 1.5)); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.03; Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 60 }); E.add(sol, sol.target);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#ffb86c', 15, 9, 1.5); E.add(l); this.focus.push(l); }
    this.prop = new THREE.PointLight('#dff0ff', 5, 4.5, 1.4); E.add(this.prop); for (let i = 0; i < 2; i++) { const l = new THREE.PointLight('#ff3a20', 0, 3.5, 1.6); E.add(l); this.llumsR.push(l); }
    this.marca = fesMarca(); E.add(this.marca.o);      // (la marca de qui es porta quan són dues: la del mòdul comú, igual que a la 90)
    // --- Pols que cau cap on cau tot, gotes, espurnes i el camí fet ---
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(220 * 3), 3)); this.motes = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.06, map: halo, color: '#a8dcff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); this.motes.frustumCulled = false; E.add(this.motes); }
    this.gotes = new Gotes(500, '#bfe6ee', halo); this.pols = new Gotes(160, '#cccbc8', halo); this.espurnes = new Gotes(120, '#ffc46a', halo, true); E.add(this.gotes.punts, this.pols.punts, this.espurnes.punts);
    // (el que es mou sol a cada sala)
    this.vida = new Vida(m, E, { mats: { ferro, acer: this.mats.ferroC, fosc, groc }, halo, fons: FONS, sona: (q) => this.sona(q), llum: (x, y) => this.llums.reduce((p, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(p.x - x, p.y - y) ? q : p)), espurna: (x, y, z, vx, vy, g) => this.espurnes.tira(x, y, z, vx, vy, 0.4 + Math.random() * 0.5, 0.07, g, 6), esquitx: (x, y, z, vx, vy, g) => this.gotes.tira(x, y, z, vx, vy, 0.2 + Math.random() * 0.2, 0.05, g) });
    this.bufs = []; for (let i = 0; i < 24; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#9c968b', transparent: true, opacity: 0, depthWrite: false })); o.visible = false; o.renderOrder = 7; E.add(o); this.bufs.push({ o, vx: 0, vy: 0, k: 1, dura: 1, mida: 0.3, op: 0.2 }); }      // (la pols que aixequen els peus, com a la 90)
    this.cami = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffb04a', toneMapped: false, depthTest: false, transparent: true }), 6000); this.cami.count = 0; this.cami.frustumCulled = false; this.cami.renderOrder = 11; E.add(this.cami);
    for (const [q, p] of [['vet', persona], ['iri', iri]] as const) { const suport = new THREE.Group(); p.realca(0.9); p.trepitja = (k) => { if (this.m.e.jo.qui === q) this.trepitja(k); }; suport.add(p.grup); E.add(suport); this.cossos[q] = { p, suport, s: 0, ant: { x: 0, y: 0 }, man: 'terra', z: 0, sep: 0, inclina: 0, baixa: 0 }; }
    const TF = m.trams.find((T) => T.roda); if (TF) { this.aixeta = new Aixeta(TF, { ferro: this.mats.ferroC, acer: llis('#6f7b85', 0.42, 0.85), bronze: new THREE.MeshStandardMaterial({ color: '#c9913f', normalMap: ferro.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.38, metalness: 0.75, emissive: '#5a2c08', emissiveIntensity: 0.35 }), fosc, groc, panell, blanc: llis('#cfd3d2', 0.55, 0.25), caixa: caixaA, brilla, llum }, { vet: persona.grup, iri: iri.grup }); E.add(this.aixeta.grup); }
    this.parteix(marc, this.nau);
    await this.renderer.compileAsync(E, this.cam);      // (tots els materials, ara: si no, es compilen el primer cop que es veuen i el joc fa una estrebada)
  }
  /** La sala de fora: la mànega, la roda i l'escena del final. */ aixeta: Aixeta | null = null; /** Una gota s'ha desprès, la nau n'ha begut una, o una porta s'ha encallat perquè hi ha algú a sota, i els sons del que es mou sol (vida.ts). */ sona: (que: 'gota' | 'xarrup' | 'encalla' | 'encalla_fluix' | SoVida) => void = () => {}; private foraK = 0;
  private endollsV: { k: number; fu: THREE.Group; led: Std }[] = [];
  /** La claror d'on toquen els raigs. Sempre són les mateixes dues (cap sala no té més raigs): si el nombre de llums canvia, Three.js torna a compilar tots els materials i el joc es penja un o dos segons. */ private llumsR: THREE.PointLight[] = [];
  private raigG = new THREE.CylinderGeometry(1, 1, 1, 8); private raigsV: { i: number; k: number; nuclis: THREE.Mesh[]; halos: THREE.Mesh[]; punta: THREE.Sprite; lents: Std[] }[] = [];
  private tot = { x0: 0, x1: 1, y0: 0, y1: 1 }; private mous: ((t: number) => void)[] = [];
  /** Ja és tot construït: es fon el que es pot i, a partir d'ara, el que és lluny surt de l'escena (vegeu trossos.ts). */
  private parteix(marc: THREE.Group, nau: THREE.Object3D): void {
    const E = this.escena, V = this.vius; marc.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
    for (const p of this.pal) { V.add(p.o).add(p.fletxa); for (const o of p.marques) V.add(o); }
    for (const o of this.fragils.values()) V.add(o); for (const l of this.llums) V.add(l.o); for (const p of this.portes) for (const c of p.o.children) { V.add(c); if (p.o.userData.tapa) V.add(p.o.userData.tapa); }
    for (const p of this.portesT) for (const c of p.o.children) for (const o of c.children) V.add(o);
    for (const a of this.ascs) { V.add(a.o); for (const c of a.cables) V.add(c); const T = this.m.trams[a.i]; this.llocs.set(a.o, [T.ox - 1, T.ox + T.W + 1, T.oy - 1, T.oy + T.H + 3]); }
    // (el que hi és sempre: el cel, les dues, el que les segueix, i la nau del principi)
    const sempre = new Set<THREE.Object3D>([nau, this.cel, this.prop, this.sol, this.sol.target, this.marca.o, this.motes, this.gotes.punts, this.pols.punts, this.espurnes.punts, this.cami, ...this.fantasma, ...this.bufs.map((b) => b.o), ...Object.values(this.cossos).map((c) => c.suport), ...this.aigues.flatMap((w) => w.peces), ...this.vida.grups, ...(this.aixeta ? [this.aixeta.grup] : [])]);
    ajunta(E, V, sempre); ajunta(nau); if (this.aixeta) ajunta(this.aixeta.grup, this.aixeta.vius); for (const l of this.aixeta?.focus ?? []) E.attach(l);
    this.trossos = new Trossos(E, sempre, this.llocs);
  }

  /** La sala on és no hi cap sencera amb la càmera de jugar. */
  salaGran(): boolean { const T = this.m.trams[this.m.e.t], as = this.cam.aspect, h = max(8.8, 13.5 / as); return T.H + 0.6 > h || T.W + 0.6 > h * as; }

  /** Ho posa tot de cop com diu l'estat (en començar i en anar enrere). */
  posa(): void {
    for (const p of this.portesT) p.k = 0; this.dues = !!this.m.e.altra; this.marca.k = this.dues ? 2.5 : 0;
    this.toc = this.tocada = this.marxa = null; this.passen = []; this.rastre = []; for (const c of Object.values(this.cossos)) { c.inclina = 0; c.resta = null; } const j = this.m.e.jo, g = this.m.g; this.angle = g < 0 ? this.angle : g * (PI / 2); for (const o of this.blocs.values()) o.removeFromParent(); this.blocs.clear(); for (const q of this.m.cossos()) { const c = this.cossos[q.qui]; c.ant = { x: q.x, y: q.y }; c.p.teletransporta(this.gest(q)); c.z = this.sostre(q) ? 0.34 : 0; }
    this.ull.x = j.x; this.ull.y = j.y; for (const p of this.portes) p.o.userData.k = (p.r ? this.m.resclosa(p.i, ...p.r) : this.m.oberta(p.i)) ? 1 : 0;
  }

  /** Una mica de pols a terra, als peus de qui és a (x, y), amb la gravetat que hi ha: `quant`, de 0 a 1 (com a la 90). */
  polseguera(x: number, y: number, quant: number, ample = 0.5): void {
    const g = max(0, this.m.g), D = AVALL[g], R = COSTAT[g], a = Math.random;
    for (let i = 0; i < Math.ceil(2 + quant * 5); i++) {
      const b = this.bufs.find((q) => q.k >= 1); if (!b) return; const s = a() < 0.5 ? -1 : 1, sv = s * (0.3 + a() * 0.9) * (0.4 + quant), uv = 0.1 + a() * 0.35 * quant, d = s * ample * a();
      b.k = 0; b.dura = 0.5 + a() * 0.5; b.mida = 0.34 + quant * 0.5; b.op = 0.2 + quant * 0.14; b.vx = R[0] * sv - D[0] * uv; b.vy = R[1] * sv - D[1] * uv; b.o.visible = true;
      b.o.position.set(x + D[0] * 0.44 + R[0] * d, y + D[1] * 0.44 + R[1] * d, -0.3 + a() * 0.9); b.o.material.opacity = 0;
    }
  }

  fet(f: Fet): void {
    // (passant de sala, l'altra no hi surt de cop: hi entra caminant d'on era, o comença a seguir la que es porta)
    if (f.que === 'tram' && this.m.trams[this.m.e.t].iri && this.m.e.altra?.qui === 'iri' && this.sortidesIri.has(this.m.e.t - 1)) {      // (van separades: la Vet hi entra caminant d'on era, i l'Iri se'n va per la seva resclosa)
      const { jo: j, t } = this.m.e, v = this.cossos.vet, c = this.cossos.iri, P = c.suport.position, Q = this.m.trams[t - 1], V = v.suport.position, l = Math.hypot(V.x - j.x, V.y - j.y), x = Q.sortida[0] + 0.5 - Q.cap[0];
      if (v.suport.visible && l > 0.3 && l < 3) { v.resta = [V.x - j.x, V.y - j.y]; this.sep = v.sep = 0; }
      if (c.suport.visible && abs(P.x - x) < 4 && abs(P.y - Q.sortida[1] - 0.5) < 0.6) { this.marxa = { i: t - 1, de: [P.x, P.y, P.z], a: x, t: 0, ultim: P.x }; c.resta = null; }
    } else if (f.que === 'tram') { const { jo: j, altra: al } = this.m.e, c = al && this.cossos[al.qui]; if (al && c?.suport.visible) { const { x, y } = c.suport.position, l = Math.hypot(x - al.x, y - al.y); if (al.amb) { if (!this.rastre.length && l < 3) { this.rastreL = 0; this.rastre = [{ l: 0, q: { ...j, x, y }, g: this.m.gDe(j) }]; } } else if (l < 3) { c.resta = [x - al.x, y - al.y]; c.sep = this.sep = 0; } } }
    const a = Math.random, g = this.m.g;
    if (f.que === 'salt' && f.f) this.polseguera(f.x, f.y, 0.3, 0.15); if (f.que === 'terra' || f.que === 'terraFort') this.polseguera(f.x, f.y, min(1, f.f * 0.09), 0.2);
    if (f.que === 'palanca') { this.tremola = 0.35; for (let i = 0; i < 24; i++) this.espurnes.tira(f.x, f.y, -0.4, (a() - 0.5) * 4, (a() - 0.5) * 4, 0.3 + a() * 0.4, 0.08, g); }
    if (f.que === 'cop' || f.que === 'terraFort') { const D = AVALL[max(0, g)], R = COSTAT[max(0, g)]; if (f.que === 'cop') this.tremola = max(this.tremola, min(0.3, f.f * 0.02)); const k = f.que === 'cop' ? min(0.2, f.f * 0.014) : 0.07, E = this.empenta; if (k > E.k * Math.exp(-E.t * 8)) this.empenta = { x: D[0], y: D[1], k, t: 0 };      /* (el pes: tota la sala s'enfonsa cap on ha caigut, i torna) */ for (let i = 0; i < 14; i++) { const s = (a() - 0.5) * 2; this.pols.tira(f.x + D[0] * 0.45 + R[0] * s * 0.4, f.y + D[1] * 0.45 + R[1] * s * 0.4, 0.2, R[0] * s * 1.6 - D[0] * a() * 0.6, R[1] * s * 1.6 - D[1] * a() * 0.6, 0.5 + a() * 0.4, 0.2, g, 1); } }
    if (f.que === 'empeny') { const D = AVALL[max(0, g)], R = COSTAT[max(0, g)]; for (let i = 0; i < 10; i++) { const s = -f.f * (0.3 + a() * 0.4); this.pols.tira(f.x + D[0] * 0.47 + R[0] * s * 0.6, f.y + D[1] * 0.47 + R[1] * s * 0.6, 0.1 + a() * 0.4, R[0] * s * 1.2 - D[0] * a() * 0.3, R[1] * s * 1.2 - D[1] * a() * 0.3, 0.4 + a() * 0.4, 0.14, g, 1); } }
    if (f.que === 'tub') { const T = this.m.trams[this.m.e.t], prop = (q: { a: [number, number] }) => Math.hypot(q.a[0] + 0.5 - f.x, q.a[1] + 0.5 - f.y), k = T.tubs.reduce((b, q, n) => (prop(q) < prop(T.tubs[b]) ? n : b), 0), tb = T.tubs[k], j = this.m.cossos().find((q) => abs(q.x - f.x) + abs(q.y - f.y) < 0.01), b = j ? undefined : this.m.e.blocs.find((q) => abs(q.x - f.x) + abs(q.y - f.y) < 0.01);
      const on: [number, number] = j ? [this.cossos[j.qui].ant.x, this.cossos[j.qui].ant.y] : [tb.de[0] + 0.5, tb.de[1] + 0.5]; this.passen.push({ qui: j?.qui, bloc: b?.id, de: tb.de, a: tb.a, on, t: 0, i: this.m.e.t, k }); if (j === this.m.e.jo) { this.corre = 0.8; this.vora = [Infinity, Infinity]; }
      for (const [p, surt] of [[tb.de, -1], [tb.a, 1]] as const) { const [dx, dy] = this.m.boca(...p); for (let i = 0; i < 18; i++) { const l = surt > 0 ? a() * 0.3 : 0.7 + a() * 0.8, c = (a() - 0.5) * 0.8, v = surt * (2.5 + a() * 3.5); this.pols.tira(p[0] + 0.5 + dx * l - dy * c, p[1] + 0.5 + dy * l + dx * c, -0.8 + a() * 1.2, dx * v + dy * c * surt, dy * v + dx * c * surt, surt > 0 ? 0.35 + a() * 0.4 : 0.2 + a() * 0.1, 0.16 + a() * 0.12, -1); } } }
    if (f.que === 'palanca' || f.que === 'fusible') { const j = this.m.e.jo, c = this.cossos[j.qui]; this.toc = { qui: j.qui, x: f.x, y: f.y, z: f.que === 'palanca' ? -0.55 : ENDOLL + 0.2, de: [c.ant.x, c.ant.y], manera: c.man, t: 0, fus: f.que === 'fusible' ? (f.f ? 1 : -1) : 0, r: [cos(this.angle), sin(this.angle)] }; }
    if (f.que === 'raig') { const j = this.m.cossos().find((q) => q.manera === 'fora') ?? this.m.e.jo, gk = max(0, this.m.gDe(j)), R = COSTAT[gk], D = AVALL[gk], ple = (x: number, y: number) => this.m.ple(Math.floor(x), Math.floor(y)) || this.m.e.blocs.some((b) => abs(b.x - x) < 0.5 && abs(b.y - y) < 0.5);
      let enrere = 0, terra = 0; while (enrere < 0.5 && !ple(j.x - R[0] * j.cara * (enrere + 0.45), j.y - R[1] * j.cara * (enrere + 0.45))) enrere += 0.1; while (terra < 6 && !ple(j.x + D[0] * (RY + 0.05 + terra) - R[0] * j.cara * enrere, j.y + D[1] * (RY + 0.05 + terra) - R[1] * j.cara * enrere)) terra += 0.05;
      this.tocada = { qui: j.qui, t: 0, cap: j.cara, enrere, terra }; }
    if (f.que === 'raig') { this.tremola = 0.3; for (let i = 0; i < 40; i++) this.espurnes.tira(f.x, f.y, (a() - 0.5) * 1.5, (a() - 0.5) * 5, (a() - 0.5) * 5, 0.3 + a() * 0.5, 0.09, g); }
    if (f.que === 'fusible') for (let i = 0; i < 16; i++) this.espurnes.tira(f.x, f.y, ENDOLL + 0.2, (a() - 0.5) * 3, (a() - 0.5) * 3, 0.2 + a() * 0.3, 0.06, g);
    if (f.que === 'xap') this.esquitxa(f.x, f.y, 45, 0.3, 2 + f.f * 0.25);
    if (f.que === 'aigua') { const T = this.m.trams[this.m.e.t], q = T.tanc; this.tremola = 0.7; if (q) { const [dx, dy] = AVALL[max(0, g)]; for (let i = 0; i < 220; i++) this.esquitxa(dy ? q.x0 + a() * (q.x1 - q.x0) : f.x, dx ? q.y0 + a() * (q.y1 - q.y0) : f.y, 1, 0.1, 5); } }
  }
  private esquitxa(x: number, y: number, n: number, obre: number, v: number): void { const g = this.m.g, D = g < 0 ? [0, 0] : AVALL[g], R = COSTAT[max(0, g)]; for (let i = 0; i < n; i++) { const s = (Math.random() - 0.5) * 2, k = Math.random() * v; this.gotes.tira(x + R[0] * s * obre, y + R[1] * s * obre, FONS + Math.random() * 3, R[0] * s * 1.4 - D[0] * k, R[1] * s * 1.4 - D[1] * k, 0.5 + Math.random() * 0.6, 0.08 + Math.random() * 0.1, g); } }

  /** Passant per un tub: si es veu i on es dibuixa el que en realitat ja és a (x, y). Hi entra i en surt de mida natural, fins a ser del tot darrere la boca (al formigó, o a la caixa de fora). */
  private pelTub(p: { de: [number, number]; a: [number, number]; on: [number, number]; t: number }, x: number, y: number): [boolean, number, number] {
    const S = THREE.MathUtils.smoothstep, dins = (q: [number, number]) => { const [dx, dy] = this.m.boca(...q), f = this.fonda(q) ? 0.98 : 0.1; return [q[0] + 0.5 - dx * f, q[1] + 0.5 - dy * f]; }, [x0, y0] = dins(p.de), [x1, y1] = dins(p.a), e = min(1, p.t / TUB_DINS) ** 2, s = S(p.t, TUB_FORA, TUB_FI);
    return p.t < TUB_FORA ? [p.t < TUB_DINS, p.on[0] + (x0 - p.on[0]) * e, p.on[1] + (y0 - p.on[1]) * e] : [true, x1 + (x - x1) * s, y1 + (y - y1) * s];
  }
  /** Per on va un tub pel fons: de costat, de xa a xb a l'alçada ya, i dret, de ya a yb. */
  private ruta({ de, a }: { de: [number, number]; a: [number, number] }): { xa: number; xb: number; ya: number; yb: number } { const p = this.m.boca(...de), q = this.m.boca(...a); return { xa: de[0] + 0.5 - p[0] * 0.45, ya: de[1] + 0.5 - p[1] * 0.45, xb: a[0] + 0.5 - q[0] * 0.45, yb: a[1] + 0.5 - q[1] * 0.45 }; }
  /** Al darrere de la boca d'un tub hi ha on amagar-se: el formigó, o l'espai (que hi va la caixa). Si hi ha una altra sala, no. */
  private fonda([x, y]: readonly [number, number]): boolean { const [dx, dy] = this.m.boca(x, y), c = this.m.lletra(x - dx, y - dy); return c === '#' || c === ' '; }
  /** Té el sostre arran del cap (una porta, un passadís d'una casella): es posa més endavant, que si no la llinda li talla el cap, i no aixeca els braços. */
  private sostre(j: Jo): boolean { const D = AVALL[max(0, this.m.gDe(j))], k = 0.6; return j.manera !== 'fora' && this.m.ple(Math.floor(j.x - D[0] * k), Math.floor(j.y - D[1] * k)); }
  /** Nedant: quant avança (0, s'hi aguanta dreta; 1, estirada). Amb la paret a tocar es redreça, que estirada hi ficaria els braços. */
  private avanca(j: Jo): number {
    const g = this.m.gDe(j), R = COSTAT[max(0, g)], D = AVALL[max(0, g)], v = min(1, abs(j.vt) / 1.4); for (const d of [0.45, 0.65, 0.85]) { const x = j.x + R[0] * j.cara * d, y = j.y + R[1] * j.cara * d; if (this.m.ple(Math.floor(x - D[0] * 0.15), Math.floor(y - D[1] * 0.15))) return v * max(0, (d - 0.45) / 0.6); } return v;
  }
  /** Als passos, l'altra va darrere de la que es porta, pel mateix camí: els llocs per on ha passat, amb el tros fet fins a cada un, i per on va ella. */
  private rastre: { l: number; q: Jo; g: G }[] = []; private rastreL = 0; private ascY = 0;
  private segueix(dt: number): Jo | null {
    const { jo: j, altra: al } = this.m.e, r = this.rastre; if (!al?.amb || this.m.trams[this.m.e.t].num) { r.length = 0; return null; }
    // (a l'ascensor hi pugen totes dues: el camí fet es mou amb ell)
    const t = this.m.e.t, q = this.m.trams[t].ascensor, s = this.m.e.asc[t], eix = q?.hor ? 'x' : 'y', puja = q ? s.y - this.ascY : 0; this.ascY = q ? s.y : 0; const amunt = !!q && r.length > 0 && Math.abs(puja) > 1e-6 && Math.abs(puja) < 1 && Math.abs(j[eix] - r[r.length - 1].q[eix] - puja) < 0.1; if (amunt) for (const p of r) p.q[eix] += puja;
    const g = this.m.gDe(j), u = r[r.length - 1], d = u ? Math.hypot(j.x - u.q.x, j.y - u.q.y) : 0; if (!u) { this.rastreL = 0; r.push({ l: 0, q: { ...j, enf: j.enf && { ...j.enf } }, g }); } else if (d > 0.02) r.push({ l: u.l + d, q: { ...j, enf: j.enf && { ...j.enf } }, g }); else if (u.q.manera !== j.manera) Object.assign(u, { q: { ...j, enf: j.enf && { ...j.enf }, x: u.q.x, y: u.q.y }, g });
    const fi = r[r.length - 1].l; let meta = max(this.rastreL, fi - 0.95); const on = r.find((p) => p.l >= meta); const vola = (q: Jo) => q.manera === 'aire' || q.manera === 'enfila'; if (on && vola(on.q) && !vola(j)) meta = r.find((p) => p.l >= meta && !vola(p.q))?.l ?? meta;      // (no s'atura a mig aire ni mig enfilada)
    if (q && (amunt || s.k > 0)) { const dins = r.find((p) => p.l >= meta && (q.hor ? p.q.x > s.y + 0.35 && p.q.x < s.y + q.hor.w - 0.35 : p.q.x > q.x0 + 0.35 && p.q.x < q.x1 - 0.35)); if (dins) meta = dins.l; }
    const v = this.rastreL; this.rastreL += min(meta - v, max(3.4, (meta - v) * 5) * dt); let k = r.findIndex((p) => p.l >= this.rastreL); if (k < 0) k = r.length - 1; const b = r[k], a = r[max(0, k - 1)], f = b.l > a.l ? (this.rastreL - a.l) / (b.l - a.l) : 1; if (k > 2) r.splice(0, k - 2);
    return { ...b.q, qui: al.qui, g: b.g, fus: al.fus, amb: false, empeny: false, x: a.q.x + (b.q.x - a.q.x) * f, y: a.q.y + (b.q.y - a.q.y) * f, vn: b.q.manera === 'aire' ? b.q.vn : 0 };
  }
  /** Una trapa: una porta ajaguda, amb paret a banda i banda (n'hi ha d'una sola casella). */
  private ajaguda(ps: readonly (readonly [number, number])[]): boolean { const [x, y] = ps[0] ?? [0, 0], p = (a: number, b: number) => this.m.lletra(a, b) === '#'; return ps.length > 1 ? ps.every((q) => q[1] === y) : ps.length === 1 && p(x - 1, y) && p(x + 1, y) && !p(x, y + 1); }
  /** Una porta dreta que no arriba al sostre: es plega cap avall, dins el terra. */
  private avall(ps: readonly (readonly [number, number])[]): boolean { if (!ps.length || this.ajaguda(ps)) return false; const x = ps[0][0], ys = ps.map((q) => q[1]), p = (b: number) => this.m.lletra(x, b) === '#'; return !p(max(...ys) + 1) && p(min(...ys) - 1); }
  /** Una porta que s'hauria de tancar i no pot, perquè hi ha algú a sota (src/encallada.ts, com a la 90): on té el cap, el raig més alt que hi passa i quantes caselles fa. Null, si no n'hi ha o si es plega avall (es queda oberta). */
  private finsOn(i: number): { cap: number; raig: number; n: number } | null {
    const ps = this.m.trams[i].portes, eix = this.ajaguda(ps) ? 0 : 1, c = ps.map((p) => p[eix]), baix = min(...c), n = max(...c) + 1 - baix; let cap = -Infinity;
    for (const q of this.m.cossos()) if (ps.some(([x, y]) => abs(q.x - x - 0.5) < 0.75 && abs(q.y - y - 0.5) < 1)) cap = max(cap, (eix ? q.y : q.x) + ((this.m.gDe(q) % 2 === 0) === !!eix ? RY : RX));
    if (cap === -Infinity || this.avall(ps)) return null;
    const rs = this.m.raigs(i).filter((r) => !r.apagat).map((r) => (eix ? r : { x0: r.y0, y0: r.x0, x1: r.y1, y1: r.x1 })); return { cap: cap - baix, raig: raigDins(rs, ps[0][1 - eix] + 0.5, baix), n };
  }
  private gest(j: Jo): Gest {
    const e = j.enf, s0 = this.cossos[j.qui].s; const fet = e ? abs((j.x - e.de[0]) * COSTAT[max(0, this.m.g)][0] + (j.y - e.de[1]) * COSTAT[max(0, this.m.g)][1]) : 0, pujat = e ? abs((j.x - e.de[0]) * AVALL[max(0, this.m.g)][0] + (j.y - e.de[1]) * AVALL[max(0, this.m.g)][1]) : 0;
    const esc = j.manera === 'escala', tc = this.toc?.qui === j.qui ? this.toc : null, ma = tc && tc.t < MA_FINS ? tc : null;
    if (ma) {          // (la mà a la palanca o al fusible: es gira cap al fons, que és on és, i encara està com estava)
      const g0 = this.angle, dx = ma.x - ma.de[0], dy = ma.y - ma.de[1], al = dx * cos(g0) + dy * sin(g0), alt = dy * cos(g0) - dx * sin(g0) + RY;
      return { rumb: Math.atan2(al, ma.z), x: s0, y: 0, z: 0, cara: j.cara, terra: true, vy: 0, empeny: false, girat: false, neda: ma.manera === 'neda' ? 0 : undefined, mal: '', mira: null, toca: [s0 + j.cara * 0.3, max(0.35, min(1.1, alt))], prepara: false, pes: 1, vora: null, espera: false, penja: ma.manera === 'penja' ? MANS : undefined, fusible: ma.fus ? ma.fus > 0 : j.fus, puja: null };
    }
    const D = AVALL[max(0, this.m.g)];
    const to = this.tocada; if (to?.qui === j.qui) { const cau = to.t < 0.2; return { rumb: null, x: s0, y: 0, z: 0, cara: j.cara, terra: !cau, vy: cau ? -3 : 0, empeny: false, girat: false, mal: cau ? '' : 'caiguda', mira: null, toca: null, prepara: false, pes: 1, vora: null, espera: false, fusible: j.fus, puja: null }; }      // (el raig: els braços enlaire i, tot seguit, es desploma)
    if (j.roda !== undefined) return { rumb: null, x: s0, y: 0, z: 0, cara: j.cara, terra: true, vy: 0, empeny: false, girat: false, mal: '', mira: null, toca: [s0 + j.cara * 0.3, 0.62], ambdues: true, prepara: false, pes: 1, vora: null, espera: false, puja: null };      // (agafada a la roda de la mànega, amb totes dues mans)
    return { escala: esc ? (-(j.x * D[0] + j.y * D[1]) - RY - 0.125) / 0.25 : undefined, rumb: esc ? PI : null, x: s0, y: 0, z: 0, cara: j.cara, terra: j.manera === 'terra' || j.manera === 'neda' || this.aLaPorta.includes(j), vy: j.manera === 'flota' ? 0.4 : this.aLaPorta.includes(j) ? 0 : j.vn, empeny: j.empeny, girat: false, neda: j.manera === 'neda' ? this.avanca(j) : undefined, mal: this.m.aixafada && j.manera === 'fora' ? 'caiguda' : '', mira: null, toca: null, prepara: false, pes: 1, vora: null, sostre: this.sostre(j), espera: j !== this.m.e.jo, penja: j.manera === 'penja' || this.cossos[j.qui].gronxa ? MANS : undefined, fusible: j.fus, puja: e ? { k: e.k, x: s0 + j.cara * max(0.02, e.cantell - fet), y: e.alt - pujat, alt: e.alt } : null };
  }

  frame(dt: number, cami: { x: number; y: number }[]): void {
    const m = this.m, e = m.e, j = e.jo, g = m.g, t = (this.t += dt), u = this.u, a = Math.random, T = m.trams[e.t], pas = (k: number) => 1 - Math.exp(-dt * k); u.t.value = t; for (const f of this.mous) f(t);
    u.uRect.value.set(T.ox - 0.01, T.ox + T.W + 0.01, T.oy - 0.01, T.oy + T.H + 0.01); if (g >= 0) u.uU.value.set(-AVALL[g][0], -AVALL[g][1]); u.uK.value += ((g < 0 ? 0 : 1) - u.uK.value) * pas(4);
    // ella: es gira per la banda més curta
    for (const p of this.passen) p.t += dt; this.passen = this.passen.filter((p) => p.t < TUB_FI); this.corre = max(0, this.corre - dt);
    for (const v of this.tubsV) { const p = this.passen.find((q) => q.i === v.i && q.k === v.k), f = p ? (p.t - 0.05) / (TUB_FI - 0.12) : -1; v.llum.visible = f > 0 && f < 1; if (v.llum.visible) { const [p0, p1, p2] = v.punts, l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), l = f * (l1 + l2), [a0, b0, h] = l < l1 ? [p0, p1, l / l1] : [p1, p2, (l - l1) / max(0.01, l2)]; v.llum.position.set(a0[0] + (b0[0] - a0[0]) * h, a0[1] + (b0[1] - a0[1]) * h, DAVANT + 0.15); v.llum.material.opacity = 0.9 * sin(PI * f); } }
    if (this.tocada) { const to = this.tocada, c = this.cossos[to.qui].suport.position; if (j.manera !== 'fora' && e.altra?.manera !== 'fora') this.tocada = null; else { to.t += dt; if (to.t < 0.35 && a() < dt * 60) this.espurnes.tira(c.x + (a() - 0.5) * 0.4, c.y + (a() - 0.5) * 0.7, 0.25, (a() - 0.5) * 2, (a() - 0.5) * 2, 0.15 + a() * 0.2, 0.07, g); } }
    if (this.toc && (this.toc.t += dt) > MA_FI) this.toc = null; const toc = this.toc, aguanta = !!toc && !toc.fus && toc.t < MA_FINS;
    if (!aguanta) { const meta = g < 0 ? this.angle - j.vt * dt * 0.35 + sin(t * 0.5) * dt * 0.12 : g * (PI / 2); if (g < 0) this.angle = meta; else { let d = (meta - this.angle) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; this.angle += d * pas(11); } }
    const R = COSTAT[max(0, g)], hiSon = this.m.cossos(), seg = this.segueix(dt); if (seg) hiSon.push(seg);
    // (si són al mateix lloc, només al dibuix: l'altra queda més endins i, si estan quietes, fa un pas al costat, cap on té lloc)
    let sep = 0, sepZ = 0; if (e.altra && !e.altra.amb && !T.d.fora && m.gDe(e.altra) === g && j.manera !== 'fora' && e.altra.manera !== 'fora') { const al = e.altra, d = (al.x - j.x) * R[0] + (al.y - j.y) * R[1], n = abs((al.x - j.x) * R[1]) + abs((al.y - j.y) * R[0]);
      if (abs(d) < 0.5 && n < 0.75) { sepZ = -0.42; if (abs(j.vt) < 0.5 && abs(j.vn) < 1 && abs(al.vn) < 1) { const falta = 0.46 - abs(d), pot = (s: number) => { const x = al.x + R[0] * s * (falta + 0.15), y = al.y + R[1] * s * (falta + 0.15); return !m.ple(Math.floor(x), Math.floor(y)) && !e.blocs.some((b) => abs(b.x - x) < 0.5 && abs(b.y - y) < 0.5); }, s = abs(d) < 0.03 ? -j.cara : Math.sign(d); if (falta > 0) sep = pot(s) ? s * falta : abs(d) < 0.2 && pot(-s) ? -s * (falta + 2 * abs(d)) : s * 0.14; } } } else if (seg && Math.hypot(seg.x - j.x, seg.y - j.y) < 0.7) sepZ = -0.42;
    const surt = g >= 0 && AVALL[g][0] * T.cap[0] + AVALL[g][1] * T.cap[1] > 0 ? m.esperantSe().filter((o) => abs(o.x - T.sortida[0] - 0.5) < 1.7 && abs(o.y - T.sortida[1] - 0.5) < 1.7) : []; if (j.qui !== this.dretaDe) { this.dretaDe = j.qui; this.dreta = 0; const al = e.altra; if (al && !al.amb) { const c = this.cossos[al.qui], { x, y } = c.suport.position, l = Math.hypot(x - al.x, y - al.y); if (c.suport.visible && l > 0.3 && l < 1.6 && al.manera === 'terra') c.resta = [x - al.x, y - al.y]; } } this.dreta += ((surt.includes(j) ? 1 : 0) - this.dreta) * pas(surt.includes(j) ? 60 : 12); this.aLaPorta = surt;      // (el pas enrere és de la que es porta, i només si és a la porta: en canviar, les regles encara recorden una estona que n'hi havia una que esperava. I la que esperava hi torna caminant, no de cop)
    // (si gira la gravetat, el pas al costat ja no és cap al mateix lloc: el que hi havia es desfà a poc a poc, i es torna a comptar de zero)
    if (R !== this.sepR) { const [sx, sy] = this.sepR, al = e.altra; this.sepR = R; if (al && !al.amb && abs(this.sep) > 0.01) { const c = this.cossos[al.qui], [rx, ry] = c.resta ?? [0, 0]; c.resta = [rx + sx * this.sep, ry + sy * this.sep]; } this.sep = 0; for (const c of Object.values(this.cossos)) c.sep = 0; }
    this.sep += (sep - this.sep) * pas(7); this.sepZ += (sepZ - this.sepZ) * pas(7);
    for (const q of ['vet', 'iri'] as const) { const c = this.cossos[q], k = hiSon.find((o) => o.qui === q); c.suport.visible = !!k; if (!k) continue;
      const gm = max(0, m.gDe(k)), [ux, uy] = [-AVALL[gm][0], -AVALL[gm][1]];
      // (saltant d'una barra, mentre en té una a sobre no puja: s'hi gronxa a l'alçada d'on penjava, que si no la travessaria amb el cap)
      if (k.manera === 'aire' && c.man === 'penja' && k.vn > 1) c.barra = { g: gm, alt: c.ant.x * ux + c.ant.y * uy }; if (c.barra && (k.manera !== 'aire' || c.barra.g !== gm)) { if (k.manera === 'penja') c.baixa = 0; c.barra = null; }
      const sobre = c.barra ? k.x * ux + k.y * uy - c.barra.alt : 0, fins = MANS - RY - sobre; c.gronxa = !!c.barra && sobre > -0.05 && m.lletra(Math.floor(k.x + ux * fins), Math.floor(k.y + uy * fins)) === '='; if (c.gronxa) c.baixa = max(0, sobre); else c.baixa -= c.baixa * pas(14);
      const dx = k.x - c.ant.x, dy = k.y - c.ant.y; c.ant = { x: k.x, y: k.y }; if (k.manera === 'terra' || k.manera === 'neda' || k.manera === 'penja' || c.gronxa) { const d = dx * R[0] + dy * R[1]; if (abs(d) < 0.3) c.s += d; } c.man = k.manera;
      const ma = q === 'iri' ? this.marxa : null, dz = ma ? ma.de[2] - FONS + 0.5 : 0, t1 = ma ? abs(ma.a - ma.de[0]) / MARXA : 0, quan = ma ? (ma.t += dt) - t1 : 0;
      if (ma && (k === j || quan * MARXA > dz)) { this.marxa = null; c.resta = [this.paretIri(T), 0]; c.s = 0; c.p.teletransporta(this.gest(k)); }      // (ja és fora, o la volen portar: surt per l'altra)
      const va = this.marxa && ma ? { x: ma.a - Math.sign(ma.a - ma.de[0]) * max(0, -quan) * MARXA, z: ma.de[2] - max(0, quan) * MARXA } : null; if (va && ma) { c.s += va.x - ma.ultim; ma.ultim = va.x; }
      const gest = this.gest(k), surtIri = q === 'iri' && !va && !!c.resta && !!T.iri && abs(c.resta[0]) > 0.05 && Math.sign(c.resta[0]) === this.paretIri(T); if (va) Object.assign(gest, { x: c.s, z: va.z, rumb: quan > 0 ? PI : null, cara: Math.sign(ma!.a - ma!.de[0]) || 1, terra: true, vy: 0 }); else if (surtIri) gest.cara = -this.paretIri(T) as 1 | -1;
      c.p.anima(gest, dt); c.p.grup.position.set(0, -RY, 0); c.z += ((this.sostre(k) ? 0.34 : 0) - c.z) * pas(9); const sp = k === e.altra ? this.sep : 0; if (sp !== c.sep) { if (abs(sp - c.sep) < 0.1) c.s += sp - c.sep; c.sep = sp; } c.suport.position.set(k.x + R[0] * sp, k.y + R[1] * sp, c.z + (k === e.altra || k === seg ? this.sepZ : 0)); if (c.baixa > 0.001) { c.suport.position.x -= ux * c.baixa; c.suport.position.y -= uy * c.baixa; } if (c.resta) { const [rx, ry] = c.resta, l = Math.hypot(rx, ry), n = max(0, l - 3.4 * dt) / max(0.001, l); c.s -= (rx * R[0] + ry * R[1]) * (1 - n); c.suport.position.x += rx * n; c.suport.position.y += ry * n; c.resta = n ? [rx * n, ry * n] : null; } if (k === j && this.dreta > 0.01) { c.suport.position.x -= T.cap[0] * this.dreta; c.suport.position.y -= T.cap[1] * this.dreta; } if (toc?.qui === q) { const f = 1 - THREE.MathUtils.smoothstep(toc.t, MA_FINS, MA_FI), va = f * THREE.MathUtils.smoothstep(toc.t, 0, 0.08), lx = toc.x - toc.de[0], ly = toc.y - toc.de[1], R0 = toc.r, al = lx * R0[0] + ly * R0[1], prop = Math.sign(al) * max(0, abs(al) - 0.42) * va;          /* (si la té lluny, s'hi acosta un pas) */ c.suport.position.set(k.x + (toc.de[0] - k.x) * f + R0[0] * prop, k.y + (toc.de[1] - k.y) * f + R0[1] * prop, c.z + (-0.24 - c.z) * va); } const neda = k.manera === 'neda'; const nd = neda ? this.avanca(k) : 0; c.inclina += ((neda ? (0.16 + nd * 1.12) * -k.cara : 0) - c.inclina) * pas(6); const gk = this.m.gDe(k);
      if (va && ma) c.suport.position.set(va.x, ma.de[1], va.z);
      { const p = this.passen.find((o) => o.qui === q); if (p) { const [es, x, y] = this.pelTub(p, k.x, k.y); c.suport.visible = es; c.suport.position.set(x, y, c.suport.position.z); } }
      if (this.tocada?.qui === q) { const to = this.tocada, D = AVALL[max(0, gk)], Q = COSTAT[max(0, gk)], S = THREE.MathUtils.smoothstep, en = -to.cap * to.enrere * S(to.t, 0, 0.3), ajegut = S(to.t, 0.12, 0.5), b = min(to.terra + 0.35 * ajegut, 13 * max(0, to.t - 0.1) ** 2) - sin(PI * min(1, to.t / 0.3)) * 0.16;          // (fa un bot enrere i queda estirada a terra)
        c.inclina = to.cap * (0.35 * S(to.t, 0, 0.12) + 1.05 * ajegut); c.suport.position.x += Q[0] * en + D[0] * b; c.suport.position.y += Q[1] * en + D[1] * b; }
      if (neda && !T.d.fora) {          // (estirada, el cos queda una mica enrere i més amunt, arran d'aigua; i els peus esquitxen)
        const D = AVALL[max(0, gk)], Q = COSTAT[max(0, gk)], e = abs(sin(c.inclina)), puja = 0.05 * e + sin(t * 2.1 + (q === 'iri' ? 2 : 0)) * 0.022, rere = -k.cara * 0.12 * e; c.suport.position.x += Q[0] * rere - D[0] * puja; c.suport.position.y += Q[1] * rere - D[1] * puja;
        if (nd > 0.5 && a() < dt * 26) { const l = -k.cara * (0.5 + a() * 0.15); this.gotes.tira(k.x + Q[0] * l - D[0] * 0.16, k.y + Q[1] * l - D[1] * 0.16, (a() - 0.5) * 0.3, -Q[0] * k.cara * a() * 0.7 - D[0] * (0.7 + a()), -Q[1] * k.cara * a() * 0.7 - D[1] * (0.7 + a()), 0.35 + a() * 0.25, 0.06 + a() * 0.05, gk); }
      } if (T.d.fora) { const on = k.roda !== undefined ? m.angleRoda() : sin(t * 0.6 + (q === 'iri' ? 2 : 0)) * 0.1 - k.vt * 0.2 + k.cara * k.vn * 0.12; c.gir = (c.gir ?? 0) + (on - (c.gir ?? 0)) * (k.roda !== undefined && m.e.roda ? 1 : pas(2.5)); c.suport.rotation.z = c.gir; } else c.suport.rotation.z = (k === this.m.e.jo || gk < 0 || (gk === g && (k === seg || c.resta)) ? this.angle : gk * (PI / 2)) + c.inclina; }          // (amb una gravetat per a cada una, l'altra va dreta a la seva)
    this.prop.position.set(j.x - 0.5, j.y + 0.4, 1.5);
    { const al = e.altra, dib = this.cossos[j.qui].suport.position, aq = T.d.fora ? this.cossos[j.qui].gir ?? 0 : this.angle, ux = -sin(aq), uy = cos(aq); if (!!al !== this.dues) { this.dues = !!al; if (al) encenMarca(this.marca); } animaMarca(this.marca, !!al && !al.amb && !(m.e.roda ?? 0), dib.x + ux * (0.45 - RY), dib.y + uy * (0.45 - RY), ux, uy, 0.1, t, dt); }      // (la marca, a sobre del cap de la que es porta; als passos van juntes i no cal)
    // palanques, llums, plaques, portes
    const cap = (i: number) => e.g[i];
    const ma = abs(j.vt) < 0.4 && abs(j.vn) < 0.4 && m.endollAMa() < 0 ? m.potUsar() : null;      // (només si s'hi atura: passant-hi corrent, no)
    for (const p of this.pal) { const d = cap(p.i);
      // (les lleixes de davant en tapen un tros, segons d'on es mira: es corre cap on es veu sencera i, si el forat és estret, s'encongeix una mica)
      if (p.i === e.t && d >= 0) { const f = (0.62 + DAVANT) / max(5, this.cam.position.z - DAVANT), mou = [0, 0]; let mida = 1; for (const eix of [0, 1] as const) { const on = eix ? p.p.y : p.p.x, ull = eix ? this.cam.position.y : this.cam.position.x, ple = (s: number) => m.ple(Math.floor(p.p.x + (eix ? 0 : s)), Math.floor(p.p.y + (eix ? s : 0))), hi = ple(1) ? on + 0.5 + min(0, (on + 0.5 - ull) * f) : on + 9, lo = ple(-1) ? on - 0.5 + max(0, (on - 0.5 - ull) * f) : on - 9; mida = min(mida, max(0.6, (hi - lo) / 0.86)); const r0 = 0.43 * mida; mou[eix] = hi - lo < 2 * r0 ? (hi + lo) / 2 - on : max(lo + r0, min(hi - r0, on)) - on; }
        const kp = this.deCop ? 1 : pas(6); p.o.position.x += (p.p.x + mou[0] - p.o.position.x) * kp; p.o.position.y += (p.p.y + mou[1] - p.o.position.y) * kp; p.o.scale.x += (mida - p.o.scale.x) * kp; p.o.scale.y = p.o.scale.x; }
      animaActivador(p, (d < 0 ? 0 : d) * (PI / 2), p.p === ma, t, dt); p.act += ((p.i === e.t || this.mapa ? 1 : 0.07) - p.act) * pas(5); p.llum.emissiveIntensity *= p.act; for (const o of p.marques) o.visible = p.act > 0.5; }      // (s'encén quan el pot fer servir, com a la 90)
    for (const l of this.llums) { const d = cap(l.i); if (d < 0) { l.v += sin(t * 0.6 + l.x) * dt * 0.4; l.v *= 1 - dt * 0.3; } else { const q = l.a - d * (PI / 2); l.v += (-sin(q) * 26 + (cos(q) < -0.9 ? (l.v < 0 ? -8 : 8) : 0) - l.v * 1.7 + l.aire * (sin(t * 1.5 + l.x) + sin(t * 2.3 + l.x * 2) * 0.5)) * dt; } l.a += l.v * dt; l.o.rotation.z = l.a; l.bomba.emissiveIntensity = 5 * l.e; l.halo.opacity = 0.45 * l.e; }      // (de cap per avall és un equilibri: sense l'empenta, si la gravetat gira mitja volta el llum no es mou)
    const prop = [...this.llums].sort((p, q) => Math.hypot(p.x - j.x, p.y - j.y) - Math.hypot(q.x - j.x, q.y - j.y)); this.focus.forEach((f, k) => { const l = prop[k]; f.intensity = 15 * (l?.e ?? 1); if (l) f.position.set(l.x + sin(l.a) * 0.95, l.y - cos(l.a) * 0.95, -1.1); });
    for (const p of this.plaques) { const on = m.oberta(p.i), pes = m.trepitjada(p.x, p.y); p.m.emissive.set(on ? '#5dffa0' : pes ? '#ffd25a' : '#ff8a3c'); if (p.tapa) p.tapa.position.y += ((pes ? -0.475 : -0.44) - p.tapa.position.y) * pas(14);
      p.k += ((pes || on ? 1 : 0) - p.k) * pas(pes || on ? 10 : 4); const viu = p.k * (0.9 + sin(t * 23 + p.x) * 0.06 + sin(t * 7.3) * 0.04);      // (com a la 90: amb pes, el cable s'encén i tremola una mica)
      p.fil.emissiveIntensity = 0.08 + viu * 1.6; p.halos.forEach((h, n) => { h.material.opacity = viu * (0.32 + sin(t * 5 - n * 0.9) * 0.08); });
      p.pols.forEach((h, n) => { const f = (t * 0.9 + n / 3) % 1; h.position.x = p.xa + (p.xb - p.xa) * f; h.material.opacity = (pes ? p.k : 0) * sin(f * PI) * 0.9; }); } for (const p of this.portes) { const d = p.o.userData as { k?: number; tapa?: THREE.Group }, ob = p.r ? m.resclosa(p.i, ...p.r) : m.oberta(p.i), fins = ob && !p.r && p.i === e.t && !m.premuda(p.i) ? this.finsOn(p.i) : null; let k = d.k ?? 0;
      if (fins) { const [q, cop] = encalla(p.enc ?? null, k * fins.n, fins.n, fins.cap, fins.raig, dt); p.enc = q; k = q.y / fins.n; if (cop) this.sona(cop === 'crac' ? 'encalla' : 'encalla_fluix'); if (cop === 'crac') this.tremola = max(this.tremola, 0.12); }      // (s'encalla ben amunt i s'hi queda, com a la 90)
      else { p.enc = null; k += ((ob ? 1 : 0) - k) * pas(8); }
      if (p.llum) (p.llum.material as Std).emissiveIntensity = 2 * (fins ? (sin(t * 9) > 0 ? 1.6 : 0.15) : 1);      // (mentre no es pot tancar, parpelleja)
      d.k = k; if (d.tapa) d.tapa.scale.x = max(0.26, 1 - k * 5);          /* (en obrir-se, la tapa es recull, que no fregui qui ja hi entra) */ for (const c of p.o.children) c.position.y = c.userData.y + k * c.userData.d; }
    for (const [i, o] of this.sortidesIri) { const ob = this.marxa?.i === i, k = (o.userData.k = min(1, max(0, (o.userData.k ?? 0) + (ob ? dt : -dt) / 0.35))); o.scale.setScalar(max(0.001, 1 - k * k * (3 - 2 * k))); o.visible = k < 1; }      // (la tapa s'obre com un diafragma)
    // ascensors i portes
    for (const a of this.ascs) { const y = e.asc[a.i].y; if (a.hor) { a.o.position.x = y + a.hor / 2; continue; } a.o.position.y = y; for (const c of a.cables) { const l = max(0.1, a.dalt - y); c.scale.y = l; c.position.y = l / 2; } }
    // (la que acaben de passar no es tanca fins que l'altra, que hi entra darrere, també és a l'altra banda)
    const rere = seg ? [seg] : [j, e.altra].filter((k): k is Jo => !!k && (!!this.cossos[k.qui].resta || (k.qui === 'iri' && !!this.marxa && this.marxa.ultim !== this.marxa.a))), passant = (p: { i: number; x: number; y: number }) => p.i === e.t - 1 && rere.some((k) => { const q = this.cossos[k.qui].suport.position, [cx, cy] = m.trams[p.i].cap, l = (q.x - p.x) * cx + (q.y - p.y) * cy; return l > -2.5 && l < 0.5 && abs((q.x - p.x) * cy) + abs((q.y - p.y) * cx) < 1.3; });
    for (const p of this.portesT) { const obre = passant(p) || (p.i === e.t && !this.aLaPorta.length && abs(j.x - p.x) < 1.7 && abs(j.y - p.y) < 1.3); p.k = obre ? min(1, p.k + dt / 0.45) : max(0, p.k - dt / 0.6); const ek = p.k * p.k * (3 - 2 * p.k);      /* (en un temps fix i amb una corba suau: amb l'exponencial, la meitat de baix es passava un o dos segons amb la cara de sobre a ras de terra, i parpellejava) */ for (const c of p.o.children) for (const mt of c.children) { mt.position.y = mt.userData.y + mt.userData.s * ek * (c.userData.h + 0.02); mt.visible = p.k < 1; } (p.l.material as Std).emissive.set(p.k > 0.5 ? '#5dffa0' : '#ff8a3c'); }
    // plataformes i blocs
    for (const [k, o] of this.fragils) { const t = j.trepitja.includes(k); o.visible = !e.fora.includes(k); o.position.y = Math.floor(k % 1000) - 500 + 0.5 - (t ? 0.03 + a() * 0.02 : 0); o.userData.led.emissiveIntensity = t ? (sin(this.t * 14) > 0 ? 4 : 0.3) : 0.5; }
    const hi = new Set<number>(); for (const b of e.blocs) { hi.add(b.id); let o = this.blocs.get(b.id); if (!o) { o = b.o ? this.fragilN() : b.eix !== undefined ? this.plataformaN(b.eix) : this.caixaN(); if (b.o) o.userData.led.emissiveIntensity = 0; ajunta(o); this.blocs.set(b.id, o); } if (!this.trossos.aprop(b.x, b.y)) { if (o.parent) o.removeFromParent(); continue; } if (!o.parent) this.escena.add(o); o.position.set(b.x, b.y, -0.05); const p = this.passen.find((q) => q.bloc === b.id); o.visible = true; if (p) { const [es, x, y] = this.pelTub(p, b.x, b.y); o.visible = es; o.position.set(x, y, -0.05); } } for (const [id, o] of this.blocs) if (!hi.has(id)) { o.removeFromParent(); this.blocs.delete(id); }
    for (const q of this.endollsV) { const ple = e.fusibles[q.k], eq = m.endolls[q.k], ara = toc?.fus && toc.t < MA_FINS && abs(toc.x - eq.x - 0.5) + abs(toc.y - eq.y - 0.5) < 0.1; q.fu.visible = ara ? !ple : ple; q.led.emissive.set(ple ? '#5dffa0' : '#ff5a3c'); }
    // els raigs: fins on arriben ara, i una mica de tremolor
    { const vius = new Map<number, ReturnType<Mon['raigs']>>(), tocs: { x: number; y: number; d: number }[] = []; for (const r of this.raigsV) { if (abs(r.i - e.t) > 2) continue; let rs = vius.get(r.i); if (!rs) vius.set(r.i, (rs = m.raigs(r.i))); const q = rs[r.k], L = Math.hypot(q.x1 - q.x0, q.y1 - q.y0), mx = (q.x0 + q.x1) / 2, my = (q.y0 + q.y1) / 2, rot = q.d[0] ? PI / 2 : 0;
      for (const l of r.lents) l.emissiveIntensity = q.apagat ? 0.15 : 4; r.punta.visible = !q.apagat; for (const o of [...r.nuclis, ...r.halos]) o.visible = !q.apagat; if (q.apagat) continue;
      r.nuclis.forEach((n, z) => { const h = r.halos[z], f = 0.85 + sin(t * 31 + z * 2 + r.k) * 0.1 + a() * 0.05; for (const o of [n, h]) { o.position.set(mx, my, RAIG_Z[z]); o.rotation.z = rot; o.scale.y = max(0.01, L); } (h.material as THREE.MeshBasicMaterial).opacity = 0.22 * f; n.scale.x = n.scale.z = 0.02 * f; });
      r.punta.position.set(q.x1, q.y1, 0); r.punta.material.opacity = 0.5 + a() * 0.3; tocs.push({ x: q.x1 - q.d[0] * 0.3, y: q.y1 - q.d[1] * 0.3, d: abs(r.i - e.t) * 1000 + r.k });
      if (a() < dt * 9) this.espurnes.tira(q.x1, q.y1, RAIG_Z[Math.floor(a() * 3)], -q.d[0] * a() * 1.5 + (a() - 0.5), -q.d[1] * a() * 1.5 + (a() - 0.5), 0.2 + a() * 0.3, 0.05, g); }
      tocs.sort((p, q) => p.d - q.d); const far = this.aixeta?.far(); this.llumsR.forEach((l, n) => { const q = tocs[n]; if (far && !n) { l.color.set('#ffe2b4'); l.position.copy(far); l.intensity = 26; l.distance = 16; return; } l.color.set('#ff3a20'); l.distance = 3.5; l.intensity = q ? 2 + a() * 0.8 : 0; if (q) l.position.set(q.x, q.y, 0.3); }); }
    // l'aigua
    for (const w of this.aigues) { const hi = this.trossos.toca(m.trams[w.i].tanc!); for (const o of w.peces) o.visible = hi; if (!hi) continue; const q = m.trams[w.i].tanc!, s = e.aigua[w.i], [x0, x1, y0, y1] = s.r, E2 = 0.01; w.u.r.value.set(x0, x1, y0, y1); w.u.ll.value.set(+(x0 > q.x0 + E2), +(x1 < q.x1 - E2), +(y0 > q.y0 + E2), +(y1 < q.y1 - E2)); w.u.mou.value += (min(1, abs(s.v) / 5) - w.u.mou.value) * pas(s.v ? 6 : 0.9);
      if (abs(s.v) > 2) { const g = max(0, e.g[w.i]), [dx, dy] = AVALL[g]; for (let i = 0; i < 5; i++) this.gotes.tira(dx ? (dx > 0 ? x0 : x1) : x0 + a() * (x1 - x0), dy ? (dy > 0 ? y0 : y1) : y0 + a() * (y1 - y0), FONS + a() * 3, dx * s.v * 0.5 + (dx ? 0 : (a() - 0.5) * 1.5), dy * s.v * 0.5 + (dy ? 0 : (a() - 0.5) * 1.5), 0.6, 0.12, e.g[w.i]); } }
    // la pols, cap on cau tot
    { const p = this.motes.geometry.attributes.position, D = g < 0 ? [0, 0] : AVALL[g], nou = this.motesTram !== e.t; this.motesTram = e.t; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); if (nou) { x = T.ox + 1 + a() * (T.W - 2); y = T.oy + 1 + a() * (T.H - 2); p.setZ(i, FONS + a() * 2.8); } const v = 0.5 + (i % 7) * 0.16; x += (D[0] * v + sin(t + i) * 0.08) * dt; y += (D[1] * v + cos(t * 0.8 + i) * 0.08) * dt; const w = T.W - 2, h = T.H - 2; x = T.ox + 1 + ((((x - T.ox - 1) % w) + w) % w); y = T.oy + 1 + ((((y - T.oy - 1) % h) + h) % h); p.setX(i, x); p.setY(i, y); } p.needsUpdate = true; }
    const ph = innerHeight * this.renderer.getPixelRatio() * 2.15; this.gotes.pinta(dt, ph); this.pols.pinta(dt, ph);
    this.vida.pinta(t, dt, this.cam.position, moviment());
    for (const b of this.bufs) { if (b.k >= 1) { b.o.visible = false; continue; } b.k += dt / b.dura; b.vx *= 1 - dt * 3; b.vy *= 1 - dt * 3; b.o.position.x += b.vx * dt; b.o.position.y += b.vy * dt; b.o.scale.setScalar(b.mida * (0.5 + b.k * 1.6)); b.o.material.opacity = b.op * sin(min(1, b.k) ** 0.6 * PI); } this.espurnes.pinta(dt, ph);

    { const f = this.aixeta?.frame(m, dt, t); if (f?.gota) this.sona('gota'); if (f?.xarrup) this.sona('xarrup'); } this.motes.visible = !T.d.fora; this.foraK += ((T.d.fora && !this.mapa ? 1 : 0) - this.foraK) * pas(1.5);

    // --- La càmera ---
    this.sala = max(0, this.sala - dt); const q = this.ull, as = this.cam.aspect, k = pas(this.mapa || this.mapaK > 0.02 ? 1.9 : this.corre > 0 ? 9 : 3), w0 = this.tot; this.mapaK += ((this.mapa ? 1 : 0) - this.mapaK) * pas(2.4); this.tremola = max(0, this.tremola - dt);
    // (a la portada: l'entrada, a la dreta del mig, i va i ve a poc a poc seguint una mica el ratolí)
    const cop = this.deCop; this.deCop = false; this.portK += ((this.portada ? 1 : 0) - this.portK) * (cop ? 1 : pas(2.2)); if (this.portK > 0.001) { const meta = [sin(t * 0.11) * 0.5 + this.ratoli[0] * 0.6, sin(t * 0.073) * 0.25 + this.ratoli[1] * 0.35]; this.gir.forEach((v, i) => { this.gir[i] = v + (meta[i] - v) * pas(1.8); }); }
    const mx = T.ox + T.W / 2, my = T.oy + T.H / 2, pa = max(12.5, 22 / as), [tx0, ty0, ta] = this.portada ? [this.port.x - pa * as * 0.06 + this.gir[0], this.port.y - 1.8 + this.gir[1], pa] : this.aixeta && this.aixeta.t >= 0 && !this.mapa ? this.aixeta.camera(as) : this.mapa ? [(w0.x0 + w0.x1) / 2, (w0.y0 + w0.y1) / 2, max((w0.y1 - w0.y0) * 1.12, ((w0.x1 - w0.x0) * 1.06) / as)] : this.salaGran() && (this.salaFixa || this.sala > 0) ? (() => { const H = innerHeight, dalt = 56, baix = tactil ? 16 : 84, alt = max((T.H * 1.02) / (1 - (dalt + baix) / H), (T.W * 1.08) / as); return [mx, my - (((baix - dalt) / 2) * alt) / H, alt]; })() : T.roda ? ((c) => [j.x + 2.2 + (T.roda[0] + 1 - j.x - 2.2) * c, j.y + 0.8 + (T.roda[1] - j.y - 0.8) * c, max(12, 19 / as) + (max(8.6, 14 / as) - max(12, 19 / as)) * c])(1 - THREE.MathUtils.smoothstep(Math.hypot(j.x - T.roda[0], j.y - T.roda[1]), 3, 9)) : [j.x + (mx - j.x) * 0.35, j.y + (my - j.y) * 0.35, max(8.8, 13.5 / as)];
    // (en una sala molt alta o molt ampla, el mig és lluny: es frena abans de perdre-la. I damunt d'un ascensor, la càmera va amb ell, sense quedar enrere)
    const jugant = !this.portada && !this.mapa && !(this.aixeta && this.aixeta.t >= 0) && !(this.salaGran() && (this.salaFixa || this.sala > 0)) && !T.roda, lim = (v: number, m: number) => max(-m, min(m, v)), tx = jugant ? j.x + lim(tx0 - j.x, ta * as * 0.34) : tx0, ty = jugant ? j.y + lim(ty0 - j.y, ta * 0.28) : ty0;
    if (jugant && e.asc[e.t].v && abs(tx - this.fita[0]) < 1 && abs(ty - this.fita[1]) < 1) { q.x += tx - this.fita[0]; q.y += ty - this.fita[1]; } this.fita = [tx, ty];
    const kk = cop ? 1 : k; q.x += (tx - q.x) * kk; q.y += (ty - q.y) * kk; q.alt += (ta - q.alt) * kk;
    // (en una caiguda llarga, la càmera no es pot quedar enrere: ella no s'acosta a la vora més d'aquí. Si ja n'era més lluny, perquè s'acaba de canviar, hi va com sempre)
    if (jugant && !cop) { const lluny = (v: number, m: number, abans: number) => { const l = max(m, abans); return max(-l, min(l, v)); }, dx = lluny(j.x - q.x, q.alt * as * 0.42, this.vora[0]), dy = lluny(j.y - q.y, q.alt * 0.33, this.vora[1]); q.x = j.x - dx; q.y = j.y - dy; this.vora = [abs(dx), abs(dy)]; } else this.vora = [Infinity, Infinity];
    const U = g < 0 ? [0, 0.4] : [-AVALL[g][0], -AVALL[g][1]]; q.ix += ((this.portada ? -0.13 - this.gir[0] * 0.06 : this.mapa ? -0.05 : -0.1 * abs(U[1]) + U[0] * 0.17) - q.ix) * (cop ? 1 : pas(2.2)); q.iy += ((this.portada ? 0.07 - this.gir[1] * 0.05 : this.mapa ? 0.05 : 0.04 * abs(U[0]) + U[1] * 0.17) - q.iy) * (cop ? 1 : pas(2.2));
    const E = this.empenta, el = E.k * Math.exp(-E.t * 8) * Math.cos(E.t * 24) * (E.t ? 1 : 0) * moviment() * Math.min(2, q.alt / 11); E.t += dt; const h = q.alt, w = h * as, d = h / 2 / Math.tan((ANGLE * PI) / 360), s = min(0.4, this.tremola) * 0.12 * moviment(), cx = q.x + (a() - 0.5) * s - E.x * el, cy = q.y + (a() - 0.5) * s - E.y * el, ux = cx + q.ix * d, uy = cy + q.iy * d, n = this.cam.near / d;
    this.cam.position.set(ux, uy, d); this.cam.updateMatrixWorld(); this.cam.projectionMatrix.makePerspective((cx - w / 2 - ux) * n, (cx + w / 2 - ux) * n, (cy + h / 2 - uy) * n, (cy - h / 2 - uy) * n, this.cam.near, this.cam.far, this.cam.coordinateSystem); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    this.cel.position.set(ux - q.ix * 300 - (q.x - mx) * 0.6 * (1 - this.mapaK) + this.portK * PORT_CEL[0] + this.foraK * (q.x - mx) * 0.35, uy - q.iy * 300 - (q.y - my) * 0.6 * (1 - this.mapaK) + this.portK * PORT_CEL[1] + this.foraK * 22, d); const ms = this.mapa || this.mapaK > 0.1 ? 34 : 14, sc = this.sol.shadow.camera; if (sc.right !== ms) { sc.left = sc.bottom = -ms; sc.right = sc.top = ms; sc.updateProjectionMatrix(); } this.sol.target.position.set(q.x, q.y, -1); this.sol.position.set(q.x - 13, q.y + 16, 22); this.sol.target.updateMatrixWorld();
    // el mapa: els números i el camí fet
    const K = this.mapaK; for (const o of this.fantasma) { const mt = (o as THREE.Mesh).material as THREE.MeshBasicMaterial; mt.opacity = K * (o instanceof THREE.LineSegments ? 0.55 : 0.45); o.visible = K > 0.02; }
    for (const et of this.etiquetes) { const mt = et.o.material as THREE.MeshBasicMaterial; mt.opacity = K * (et.i <= e.t ? 1 : 0.28); et.o.visible = K > 0.02; } this.cami.visible = K > 0.02; if (this.cami.visible) { (this.cami.material as THREE.MeshBasicMaterial).opacity = K; const o = new THREE.Object3D(), N = min(6000, cami.length); for (let i = 0; i < N; i++) { const c = cami[cami.length - N + i]; o.position.set(c.x, c.y, DAVANT + 0.1); o.scale.setScalar(0.13 + 0.05 * sin(t * 4 - i * 0.12)); o.updateMatrix(); this.cami.setMatrixAt(i, o.matrix); } this.cami.count = N; this.cami.instanceMatrix.needsUpdate = true; }
    if (this.aixeta) { const hi = this.mapa || K > 0.02 || this.aixeta.t >= 0 || e.t >= m.trams.length - 3; if (hi !== !!this.aixeta.grup.parent) { if (hi) this.escena.add(this.aixeta.grup); else this.aixeta.grup.removeFromParent(); } }
    this.trossos.mira(cx, cy, w, h, this.renderer.domElement.height); const sm = this.renderer.shadowMap; sm.autoUpdate = false; if (this.nf++ % this.q.cada === 0) sm.needsUpdate = true;
    const t0 = performance.now(); this.renderer.render(this.escena, this.cam); this.trigat = performance.now() - t0;
  }
  private marca!: Marca; private dues = false;      // (dues: ja hi havia l'Iri al fotograma d'abans; quan arriba, la marca s'encén)
  /** S'ha passat a moure l'altra: la marca s'encén. */
  haCanviat(): void { this.vora = [Infinity, Infinity];          /* (la vora d'abans era la de l'altra: la càmera hi ha de lliscar, no saltar) */ this.sep = -this.sep; this.sepZ = 0; encenMarca(this.marca); }
  /** Quant ha trigat a pintar l'últim fotograma (ms de CPU). */ trigat = 0; private nau!: THREE.Object3D; private prop!: THREE.PointLight;      // (prop: una mica de claror que va amb ella, perquè es trobi de seguida)
}
