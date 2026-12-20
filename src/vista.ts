/**
 * El dibuix: un diorama. Cada sala és una secció d'un dipòsit de la Kessel, tallat de cara; al fons, per les finestres, el
 * poble que hi va quedar a sota. Només llegeix l'estat de la simulació: aquí no es decideix res.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import ambients from '../dades/ambients.json' with { type: 'json' };
import { ALT, AMPLE, BARRA, H, MANS, MATERIALS, W, type Bloc, type Cos, type Mon } from './sim.ts';
import { GRAONS, type Grao } from './qualitat.ts';
import { Persona, feFusible, type Gest } from './persona.ts';
import { Vida, type Sona } from './vida.ts';
import { Portada } from './portada.ts';
import { alFons, altPorta, amagat, ANGLE, DAVANT, FONS, lloc as onEs, net as senseRes, quadre, senyals, ull } from './camera.ts';
import { Davant } from './davant.ts';
import { T } from './text.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { animaActivador, fesActivador, type Activador } from './activador.ts';
import { animaMarca, encenMarca, fesMarca, type Marca } from './marca.ts';
import { moviment } from './pantalla.ts';

const ZB = -0.34;                       // les barres on es penja, una mica endins
const PASSADIS = 1.25, MIG = 0.45;       // darrere de cada porta: quant fa de fondo, i mitja amplada del pas
/** El que una caixa que sura s'aparta d'on la posa la simulació: amunt i avall, i inclinada. Només es veu: no canvia el puzle. */
interface Sura { y: number; vy: number; a: number; va: number }
/** Qui hi ha: el bloc que té sota els peus, com queia, i quant la baixa la caixa on va (`resta`: el que falta per igualar-ho). */
interface VistaReixa { o: THREE.Object3D; lletra: string; x: number; y: number; puja: number; led?: Std; topa: boolean }
interface Ella { jo: Persona; suport: THREE.Group; fons: number; bloc: number; sota: number; vy: number; baixa: number; resta: number; aparta: number }   // aparta: agenollada a la vora, recula perquè hi càpiga la que puja
const CEDEIX = 0.1, TOMBA = 0.16, TOMBA_MAX = 0.065;   // quant s'enfonsa amb una a sobre, i quant s'inclina segons on trepitja
const PAS = 3.5, TORN = 0.4;             // creuant una porta: a quina velocitat, i quant triga la segona a passar-hi si és la mateixa
/** Una porta de la paret del fons: `x` és el mig i `alt`, l'alçada del pas (més baixa si té el sostre a tocar). */
interface Porta { x: number; y: number; alt: number; surt: boolean; llum?: THREE.PointLight }
/** Creuant una porta: cap endins (en acabar la sala) o cap a fora (en arribar-hi). */
interface Passa { endins: boolean; t: number; corre: boolean; ok: () => void; qui: Map<string, { porta: Porta; x0: number; tarda: number }> }
type Std = THREE.MeshStandardMaterial;
type Pell = [textura: string, color: string, escala: number];
interface Ambient {                       // l'aspecte d'una sala: dades/ambients.json
  nom: string; paret: Pell; mur: Pell; focus: [string, number]; cel: string; boira: string; contra: [string, number];
  finestres: ['ull' | 'arc' | 'tira' | 'cases', number]; fora: { que: 'poble' | 'turbines'; cel: string[]; cases: string[] };
  llum: 'penjat' | 'fanal' | 'fluorescent' | 'cap'; decor: string[]; retol: boolean; tall?: number; realca?: number;   // tall: com de clar és el mur tallat, de cara; realca: com de ressaltades surten elles (0 a 1), on la paret és fosca
}
const AMBIENTS = ambients as unknown as Record<string, Ambient>;
const BOIRA = '#16282d';
const atzar = (llavor: number) => () => { llavor = (llavor * 1664525 + 1013904223) % 4294967296; return llavor / 4294967296; };

const GRAU = {
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, mal: { value: 0 } },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t, mal; varying vec2 u;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, u).rgb;
      float l = dot(c, vec3(.3, .59, .11));
      c = mix(c, c * vec3(.80, 1.02, 1.10), smoothstep(.25, .0, l) * .75);      // ombres fredes, llums càlides
      c = mix(c, c * vec3(1.06, 1., .93), smoothstep(.2, .9, l));
      vec2 q = u - .5; c *= 1. - dot(q, q) * 1.05;
      c = mix(c, vec3(l) * vec3(1.1, .32, .26), mal * .6);
      c += (h(u * 913.) - .5) * .018;
      gl_FragColor = vec4(c, 1.);
    }`,
};
/** Cada tauler té un color, i el carro porta un llum del mateix. */
const colorTauler = (m: Mon, l: string): string => ['#3fb8ff', '#ff5fa8', '#b6ff5a'][Object.keys(m.sala.peces).filter((k) => m.sala.peces[k].tipus === 'tauler').indexOf(l) % 3];
const AIGUA_V = 'varying vec3 p; varying vec3 n; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * w; }';
const AIGUA_F = `uniform float t, nivell, fons, mou; varying vec3 p; varying vec3 n;
  float o(vec2 q){ return sin(q.x * 3.1 + t * 1.3) * sin(q.y * 4.3 - t * .9) + .5 * sin(q.x * 7.7 - t * 2.1 + q.y * 5.); }
  float ca(vec2 q){ float a = abs(sin(q.x * 2.2 + sin(q.y * 1.7 + t * .7) * 1.4)), b = abs(sin(q.y * 2.6 + sin(q.x * 1.9 - t * .6) * 1.5)); return pow(1. - min(a, b), 9.); }
  void main(){
    if (n.y > .5) {                                       // la pell de l'aigua
      float r = o(p.xz * (1. + mou)); float f = .35 + .25 * smoothstep(-1., 1., r) + .2 * smoothstep(-2.6, 1., p.z);
      gl_FragColor = vec4(mix(vec3(.006, .035, .042), vec3(.12, .32, .33), f * .75) + pow(max(0., r * .62), 8.) * .35, .72); return;
    }
    float d = nivell - p.y, k = clamp(d / 2.6, 0., 1.);
    vec3 c = mix(vec3(.018, .115, .125), vec3(.002, .014, .022), k);
    c += ca(p.xy * 1.2 + vec2(0., t * .05)) * .045 * (1. - k * .8) * vec3(.5, 1., .95);
    float vora = smoothstep(.07, .0, d + sin(p.x * 6. + t * 3.) * .012 * (1. + mou * 3.));
    c += vora * vec3(.22, .42, .42);
    gl_FragColor = vec4(c, mix(.62, .88, k) + vora * .3);
  }`;

export class Vista {
  private r: THREE.WebGLRenderer; private comp: EffectComposer; private grau: ShaderPass; private bloom: UnrealBloomPass; private pase: RenderPass;
  portada!: Portada;
  private escena = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(ANGLE, 1, 1, 120); private on: [number, number] | null = null; private davant = new Davant();      // (on: on és l'ull ara, que segueix a poc a poc qui juga)
  private sala = new THREE.Group();
  private mats!: Record<'mur' | 'tall' | 'paret' | 'pedra' | 'ferro' | 'fusta' | 'coure' | 'fosc' | 'cantell' | 'vora' | 'groc' | 'negre', Std>;
  private amb!: Ambient; pbr!: (f: string, color: string, n?: number, extra?: THREE.MeshStandardMaterialParameters) => Promise<Std>;
  private pells = new Map<string, Record<'paret' | 'mur' | 'tall', Std>>(); private guix!: Std;      // (guix: les parets de la casa de la Juana, sigui on sigui)
  private encesos!: { cableOn: Std; cableOff: Std };
  private blocs: { o: THREE.Group; coure?: Std; sura: Sura }[] = [];
  private aigues: { m: THREE.Mesh; u: Record<string, { value: number }> }[] = [];
  private rodes: { o: THREE.Object3D; lletra: string; mat: Std; tipus: string; x: number; y: number }[] = []; private activadors: (Activador & { x: number; y: number })[] = [];
  private plaques: { o: THREE.Object3D; mat: Std; f: object; y: number; signe: number }[] = [];
  private llums: { mat: Std; f: object; color: string }[] = [];
  private reixes: VistaReixa[] = [];
  private cables: { m: THREE.Mesh; k: number }[] = [];
  private caps: { mat: Std; lletra: string; lent: THREE.Object3D }[] = [];
  private raigs: { nucli: THREE.Mesh; halo: THREE.Mesh }[] = [];
  private fusibles: { o: THREE.Object3D; cos: Std; led: Std; f: { x: number; y: number }; i: number }[] = [];      // les caixes de fusible: el que hi ha a dins es veu si és plena
  private taulers: { mat: Std; x: number; y: number; k: number }[] = [];                              // les caselles dels pantògrafs: `k`, com d'encesa és
  private carros: { llums: Std[]; mou: number; topa: number }[] = []; private fil: { cells: [number, number][]; trams: THREE.Mesh[]; mat: THREE.MeshBasicMaterial } | null = null;      // (els carros, i el que dibuixa el que va en totes direccions)
  private topalls: { mat: Std; k: number; final: boolean }[] = [];                                   // els llums de les puntes de les plataformes que van soles
  private cadenes: { m: THREE.Mesh; i: number }[] = [];
  private penjats: { o: THREE.Object3D; f: number }[] = [];
  private bombetes: { mat: Std; llum: THREE.PointLight; e: number; i: number }[] = []; private agulles: THREE.Object3D[] = []; private herbes: { o: THREE.Object3D; f: number }[] = []; private vida = new Vida();
  sona: Sona = () => {};                 // el so de les coses que es mouen soles
  private bufs: { o: THREE.Sprite; vx: number; vy: number; k: number; dura: number; mida: number; op: number }[] = []; private marca!: Marca;
  private gotes: { o: THREE.Object3D; bassal: THREE.Object3D; ona: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; x: number; y0: number; y1: number; f: number }[] = [];
  private marc = { ...quadre(16 / 9), ox: 0, oy: 0 };
  private ara: Mon | null = null;                         // la sala que es veu      // el tros del pla de davant que es veu, i quant se n'aparta el mig de la sala
  private pols!: THREE.Points; private taca!: THREE.Texture;
  private focus: THREE.SpotLight; private hemi: THREE.HemisphereLight; private contra: THREE.DirectionalLight;
  persones: Partial<Record<'iri' | 'vet' | 'juana', Persona>> = {};
  private canonades: Std[] = []; private juana: { p: Persona; x: number; meta: number; casa: NonNullable<Mon['sala']['casa']>; volta: number; feina: number; tapa: (Std | THREE.MeshBasicMaterial)[]; vista: boolean } | null = null;      // (les canonades, en l'ordre de les claus de pas)
  private elles: Ella[] = []; private capgirada = 0;
  private q: Grao = GRAONS[GRAONS.length - 1]; private nf = 0; private darrera: THREE.Scene | null = null;      // (la qualitat: vegeu `qualitat`)
  private enlluerna = 0;                 // quant cable hi ha encès (vegeu `halos`)
  private t = 0; private gir = 0; private mal = 0; private sacseja = 0; private d = 30;
  lupa = 0;                              // (per a les proves: la càmera, a aquesta distància de la jugadora)
  private portes: Porta[] = []; private fulles: { o: THREE.Object3D; s: number; p: Porta }[] = []; private passa: Passa | null = null;
  gest = 0;                              // segons que fa que ha tocat una palanca (el braç hi va)
  private toca: [number, number] | null = null;
  /** On va la Juana quan la criden: un cercle a terra, del color de les seves frases. */
  private crit = (() => { const o = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.34, 32), new THREE.MeshBasicMaterial({ color: '#a6e08a', transparent: true, opacity: 0, depthWrite: false })); o.rotation.x = -Math.PI / 2; return o; })();
  private clauJuana: { o: THREE.Group; mat: Std } | null = null;
  private contrapesos: { o: THREE.Group; y: number; lletra: string }[] = [];
  private comportes: { o: THREE.Group; y: number; puja: number; led: Std; buida: string[] }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15;
    this.escena.background = new THREE.Color(BOIRA).multiplyScalar(0.6);
    this.escena.fog = new THREE.Fog(BOIRA, 24, 60);
    const pm = new THREE.PMREMGenerator(this.r); this.escena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.escena.environmentIntensity = 0.16;
    this.hemi = new THREE.HemisphereLight('#8fb4bd', '#1c1712', 0.75);
    this.focus = new THREE.SpotLight('#ffe0b0', 1500, 60, 0.5, 0.85);
    this.focus.position.set(4.5, 13, 17); this.focus.target.position.set(10.5, 4, -0.5);
    this.focus.castShadow = true; this.focus.shadow.mapSize.set(2048, 2048); this.focus.shadow.bias = -0.0004; this.focus.shadow.normalBias = 0.035; this.focus.shadow.radius = 4;
    this.focus.shadow.camera.near = 8; this.focus.shadow.camera.far = 40;
    this.contra = new THREE.DirectionalLight('#7fd0d6', 0.55); this.contra.position.set(6, 6, -12);
    this.escena.add(this.hemi, this.focus, this.focus.target, this.contra, this.sala);
    this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.9); this.halos(0);
    this.grau = new ShaderPass(GRAU);
    this.pase = new RenderPass(this.escena, this.cam); this.comp.addPass(this.pase); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); this.comp.addPass(this.grau);
    addEventListener('resize', () => this.mida()); this.mida();
  }

  async prepara(): Promise<void> {
    const c = new THREE.TextureLoader(), an = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    const tex = async (f: string, srgb = false) => { const t = await c.loadAsync(`tex/${f}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const pbr = async (f: string, color: string, n = 1, extra: THREE.MeshStandardMaterialParameters = {}): Promise<Std> => {
      const [map, normalMap, arm] = await Promise.all([tex(f + '-color', true), tex(f + '-normal'), tex(f + '-arm')]);
      return new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(n, n), roughnessMap: arm, metalnessMap: arm, metalness: 1, color, ...extra });
    };
    this.pbr = pbr;
    const [mur, paret, pedra, ferro, fusta, iri, vet, juana] = await Promise.all([pbr('dirty_concrete', '#b9b2a4', 1, { vertexColors: true }), pbr('concrete_wall_004', '#8c9390', 1.1), pbr('concrete_wall_006', '#b5bdc0', 1.4),
      pbr('rusty_metal_04', '#a7aaa6', 1), pbr('wood_planks_dirt', '#a99f90', 1, { metalness: 0 }), Persona.carrega('iri'), Persona.carrega('vet'), Persona.carrega('juana')]);
    const tall = mur.clone(); tall.color.set('#8d8c86'); tall.envMapIntensity = 0.3;
    const coure = ferro.clone(); coure.color.set('#e08a4c'); coure.roughness = 0.75;
    const llis = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.mats = { mur, tall, paret, pedra, ferro, fusta, coure, fosc: llis('#1d2223', 0.7, 0.6), cantell: llis('#6d6a60', 0.55, 0.8), vora: new THREE.MeshStandardMaterial({ color: '#a59c86', roughness: 0.8, emissive: '#a59c86', emissiveIntensity: 0.07 }), groc: llis('#c8962e', 0.6, 0.2), negre: llis('#0b0d0e', 0.9) };
    this.encesos = { cableOn: new THREE.MeshStandardMaterial({ color: '#4a3510', emissive: '#ffb13d', emissiveIntensity: 2.6 }), cableOff: llis('#3b3128', 0.6, 0.4) };
    this.persones = { iri, vet, juana };
    this.portada = new Portada(this.persones, this.escena.environment);
    const g = new THREE.BufferGeometry(), n = 170, p = new Float32Array(n * 3), r = atzar(7);
    for (let i = 0; i < n; i++) p.set([r() * W, r() * H, r() * 3.4 - 2.2], i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d')!, gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#fff0'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    this.taca = new THREE.CanvasTexture(cv);
    this.pols = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.045, map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffe9c4' }));
    this.escena.add(this.pols);
    // La pols que aixequen les caixes i els peus, i la marca de qui es porta quan són dues
    const fum = new THREE.CanvasTexture(cv);
    for (let i = 0; i < 22; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: fum, color: '#b8a88c', transparent: true, opacity: 0, depthWrite: false })); o.visible = false; this.escena.add(o); this.bufs.push({ o, vx: 0, vy: 0, k: 1, dura: 1, mida: 0.3, op: 0.2 }); }
    this.marca = fesMarca(); this.escena.add(this.marca.o);      // (la del mòdul comú, igual a l'Orbital Aqua)
  }

  /** El halo de cada cosa encesa se suma al de les altres: amb molt cable encès (`k`, de 0 a 1) ha de ser més fluix i més estret, o ho tenyeix tot. */
  private halos(k: number): void { this.enlluerna = k; this.bloom.strength = 0.42 - 0.23 * k; this.bloom.radius = 0.55 - 0.35 * k; }

  /** La portada, en lloc de la sala. */
  pintaPortada(dt: number): void {
    const p = this.portada; this.t += dt; this.halos(0); for (const q of Object.values(this.persones)) q.realca(0); p.pinta(dt, innerWidth / innerHeight); this.pase.scene = p.escena; this.pase.camera = p.cam;
    this.grau.uniforms.t.value = this.t % 10; this.grau.uniforms.mal.value = this.mal = 0; this.dibuixa(dt);
  }

  /** Les textures d'un ambient: es baixen el primer cop que surt. */
  async vesteix(nom: string, casa = false): Promise<void> {
    this.amb = await this.baixa(nom); const a = this.amb, deCasa = nom.startsWith('poble') ? nom : 'poble_sec'; if (casa) { await this.baixa(deCasa); this.guix = this.pells.get(deCasa)!.paret; }
    Object.assign(this.mats, this.pells.get(nom));
    this.focus.color.set(a.focus[0]); this.focus.intensity = a.focus[1]; this.hemi.color.set(a.cel); this.contra.color.set(a.contra[0]); this.contra.intensity = a.contra[1];
    (this.escena.fog as THREE.Fog).color.set(a.boira); (this.escena.background as THREE.Color).set(a.boira).multiplyScalar(0.5);
  }
  private async baixa(nom: string): Promise<(typeof AMBIENTS)[string]> {
    const a = AMBIENTS[nom]; if (!a) throw new Error(`no hi ha cap ambient «${nom}» a dades/ambients.json`);
    if (!this.pells.has(nom)) {
      const [paret, mur] = await Promise.all([this.pbr(a.paret[0], a.paret[1], 1.1), this.pbr(a.mur[0], a.mur[1], 1, { vertexColors: true })]);
      const tall = mur.clone(); tall.color.multiplyScalar(a.tall ?? 0.72); tall.envMapIntensity = 0.1; if (a.tall) { tall.roughnessMap = tall.metalnessMap = null; tall.metalness = 0; tall.roughness = 1; }
      this.pells.set(nom, { paret, mur, tall });
    }
    return a;
  }

  /** Com de bé es pinta (els graons de qualitat.ts). */
  qualitat(q: Grao): void {
    this.q = q; this.bloom.enabled = q.halo > 0; if (this.pols) this.pols.visible = q.pols;
    for (const t of [this.comp.renderTarget1, this.comp.renderTarget2]) if (t.samples !== q.mostres) { t.samples = q.mostres; t.dispose(); }
    for (const e of [this.escena, this.portada?.escena]) e?.traverse((o) => {
      if (!(o instanceof THREE.SpotLight) || !o.castShadow) return; const s = o.shadow, sencera: number = (o.userData.ombra ??= s.mapSize.x), n = Math.min(sencera, q.ombra);
      if (s.mapSize.x !== n) { s.mapSize.set(n, n); s.map?.dispose(); s.map = null; }
    });
    this.darrera = null; this.tria(); this.mida();
  }
  /** Als graons baixos, només els llums de bombeta que més il·luminen. */
  private tria(): void {
    const ls: THREE.PointLight[] = []; this.sala.traverse((o) => { if (o instanceof THREE.PointLight) ls.push(o); });
    ls.sort((a, b) => b.intensity * b.distance - a.intensity * a.distance).forEach((l, i) => { l.visible = i < this.q.llums; });
  }
  /** El que costa, per a `?fps`. */
  cost(): { mida: string; gpu: string; crides: number; triangles: number; llums: number } {
    const gl = this.r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), c = this.r.domElement, { calls, triangles } = this.r.info.render; let llums = 0; this.pase.scene.traverseVisible((o) => { if ((o as THREE.Light).isLight) llums++; });
    return { mida: `${c.width}×${c.height}`, gpu: String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), crides: calls, triangles, llums };
  }
  private dibuixa(dt: number): void {
    const nova = this.pase.scene !== this.darrera; this.darrera = this.pase.scene; this.r.shadowMap.autoUpdate = false; if (nova || this.nf++ % this.q.cada === 0) this.r.shadowMap.needsUpdate = true;
    this.r.info.autoReset = false; this.r.info.reset(); this.comp.render(dt);
  }

  /** La mida de tot plegat. Amb botons a la pantalla, la sala s'hi acosta tant com pot, però sota els botons i la barra de dalt només
   *  hi pot quedar paret massissa: res on es camini, es toqui o que s'hagi de veure. */
  mida(): void {
    const w = innerWidth, h = innerHeight, dit = matchMedia('(pointer:coarse)').matches;
    const pr = Math.min(devicePixelRatio, dit ? 1.5 : 2, this.q.pr), halo = pr * (this.q.halo || 0.25);
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.comp.setPixelRatio(pr); this.comp.setSize(w, h); this.bloom.setSize(w * halo, h * halo);
    this.cam.aspect = w / h;
    this.marc = { ...quadre(this.cam.aspect), ox: 0, oy: 0 };
    if (dit && this.ara) { const q = enquadra(this.ara, w, h); if (q) this.marc = q; }
    this.d = this.marc.d + DAVANT;
    this.cam.updateProjectionMatrix();
    const f = this.escena.fog as THREE.Fog; f.near = this.d + 1.5; f.far = this.d + 24;
  }

  // ---------- Construir la sala ----------

  /** Les parets: una cara per cada costat que toca l'aire, amb l'ombra dels racons pintada als vèrtexs. */
  private murs(m: Mon): void {
    const ple = (x: number, y: number) => x < 0 || y < 0 || x >= W || y >= H || m.tiles[y][x] !== '';
    const aire: [number, number][] = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!ple(x, y)) aire.push([x, y]);
    const lluny = (x: number, y: number) => { let d = 9; for (const [a, b] of aire) d = Math.min(d, Math.hypot(Math.max(a - x, 0, x - a - 1), Math.max(b - y, 0, y - b - 1))); return d; };
    const fa = () => ({ p: [] as number[], n: [] as number[], u: [] as number[], c: [] as number[], i: [] as number[] });
    const dins = fa(), tall = fa(), E = this.amb.mur[2];      // E: escala de la textura
    const quad = (g: ReturnType<typeof fa>, v: number[][], n: number[], u: number[][], c: number[]) => { const k = g.p.length / 3; v.forEach((q, j) => { g.p.push(...q); g.n.push(...n); g.u.push(...u[j]); g.c.push(c[j], c[j], c[j]); }); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const ZS = [-FONS, -FONS + 0.5, -FONS + 1.4, -0.4, DAVANT - 0.35, DAVANT];
    const fz = [0.34, 0.62, 0.88, 1, 1, 0.95];
    for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {      // (una casella més a cada banda: un pou que arriba a baix de tot també té terra)
      const vora = x < 0 || y < 0 || x >= W || y >= H; if (!vora && (m.tiles[y][x] === '' || '%|'.includes(m.tiles[y][x]))) continue;
      const N = vora ? 0 : 2;                                // el tall, de cara: clar a la vora i fosc endins
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
        const x0 = x + a / N, x1 = x + (a + 1) / N, y0 = y + b / N, y1 = y + (b + 1) / N;
        const l = (q: number, w: number) => THREE.MathUtils.lerp(0.5, 0.035, Math.min(1, lluny(q, w) / 2.1) ** 0.6);
        quad(tall, [[x0, y0, DAVANT], [x1, y0, DAVANT], [x1, y1, DAVANT], [x0, y1, DAVANT]], [0, 0, 1], [[x0 * E, y0 * E], [x1 * E, y0 * E], [x1 * E, y1 * E], [x0 * E, y1 * E]], [l(x0, y0), l(x1, y0), l(x1, y1), l(x0, y1)]);
      }
      const buit = (dx: number, dy: number) => !ple(x + dx, y + dy) || (x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < H && m.tiles[y + dy][x + dx] !== '' && '%|'.includes(m.tiles[y + dy][x + dx]));
      for (let k = 0; k < ZS.length - 1; k++) {
        const z0 = ZS[k], z1 = ZS[k + 1], f0 = fz[k], f1 = fz[k + 1];
        if (buit(0, 1)) { const e = ple(x - 1, y + 1) ? 0.6 : 1, d = ple(x + 1, y + 1) ? 0.6 : 1; quad(dins, [[x, y + 1, z1], [x + 1, y + 1, z1], [x + 1, y + 1, z0], [x, y + 1, z0]], [0, 1, 0], [[x * E, -z1 * E], [(x + 1) * E, -z1 * E], [(x + 1) * E, -z0 * E], [x * E, -z0 * E]], [f1 * e, f1 * d, f0 * d, f0 * e]); }
        if (buit(0, -1)) quad(dins, [[x, y, z0], [x + 1, y, z0], [x + 1, y, z1], [x, y, z1]], [0, -1, 0], [[x * E, z0 * E], [(x + 1) * E, z0 * E], [(x + 1) * E, z1 * E], [x * E, z1 * E]], [f0 * 0.5, f0 * 0.5, f1 * 0.5, f1 * 0.5]);
        for (const s of [-1, 1]) if (buit(s, 0)) {
          const X = s > 0 ? x + 1 : x, b = ple(x + s, y - 1) ? 0.5 : 0.85, d = ple(x + s, y + 1) ? 0.5 : 0.9;
          const v = [[X, y, z1], [X, y, z0], [X, y + 1, z0], [X, y + 1, z1]], u = [[z1 * E, y * E], [z0 * E, y * E], [z0 * E, (y + 1) * E], [z1 * E, (y + 1) * E]], c = [f1 * b, f0 * b, f0 * d, f1 * d];
          if (s > 0) quad(dins, v, [1, 0, 0], u, c); else quad(dins, [v[1], v[0], v[3], v[2]], [-1, 0, 0], [u[1], u[0], u[3], u[2]], [c[1], c[0], c[3], c[2]]);
        }
      }
      // Un cantell de ferro a cada vora que es trepitja: es llegeix de lluny
      if (buit(0, 1)) this.caixa(1.002, 0.07, 0.07, this.mats.cantell, x + 0.5, y + 0.972, DAVANT + 0.005);
      if (buit(0, -1)) this.caixa(1.002, 0.05, 0.05, this.mats.fosc, x + 0.5, y + 0.02, DAVANT + 0.005);
      // I a les vores on s'acaba el terra, de banda a banda: des de dalt es veu on cau, també a la línia on es camina
      if (!vora && buit(0, 1)) for (const s of [-1, 1]) if (!ple(x + s, y + 1) && buit(s, 0)) this.caixa(0.07, 0.03, FONS + DAVANT, this.mats.vora, x + 0.5 + s * 0.465, y + 1.004, (DAVANT - FONS) / 2).castShadow = false;
    }
    for (const [g, mat] of [[dins, this.mats.mur], [tall, this.mats.tall]] as const) {
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); b.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); b.setIndex(g.i);
      const o = new THREE.Mesh(b, mat); o.castShadow = o.receiveShadow = true; this.sala.add(o);
    }
    // Al voltant, tot és formigó a les fosques (i tapa les reixes que s'obren més amunt del sostre)
    const fora = new THREE.MeshBasicMaterial({ color: '#030404', fog: false });
    for (const [w, h, x, y] of [[60, 20, W / 2, H + 10], [60, 20, W / 2, -10.02], [20, 60, -10, H / 2], [20, 60, W + 10, H / 2]]) { const o = this.caixa(w, h, FONS + DAVANT + 0.01, fora, x, y, (DAVANT - FONS) / 2); o.castShadow = o.receiveShadow = false; }
    // Les reixetes: barres, que hi passa la llum
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.tiles[y][x] === '%') {
      for (const z of [DAVANT - 0.03, 0.3, -0.4, -1.1, -FONS + 0.1]) this.caixa(1, 0.12, 0.05, this.mats.cantell, x + 0.5, y + 0.94, z);
      for (let k = 0; k < 6; k++) this.caixa(0.035, 0.08, FONS + DAVANT, this.mats.cantell, x + (k + 0.5) / 6, y + 0.95, (DAVANT - FONS) / 2);
      for (const s of [0.12, 0.88]) this.caixa(0.05, 0.3, 0.05, this.mats.fosc, x + s, y + 0.75, DAVANT - 0.05);
    }
  }

  /** Els vidres: es veu a l'altra banda, però no s'hi passa. El marc, de ferro, i una creu al mig de cada casella. */
  private vidres(m: Mon): void {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.tiles[y][x] === '|') {
      const L = FONS + DAVANT, z = (DAVANT - FONS) / 2, es = (dy: number) => m.tiles[y + dy]?.[x] === '|';
      const v = this.caixa(0.06, 1, L, new THREE.MeshStandardMaterial({ color: '#ffe0a8', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, emissive: '#ffb65c', emissiveIntensity: 0.12, depthWrite: false }), x + 0.5, y + 0.5, z); v.castShadow = false; v.renderOrder = 5;
      for (const s of [-1, 1]) if (!es(s)) this.caixa(0.3, 0.1, L, this.mats.fusta, x + 0.5, y + 0.5 + s * 0.46, z);
      for (const k of [-FONS + 0.05, -0.9, DAVANT - 0.06]) this.caixa(0.14, 1, 0.09, this.mats.fusta, x + 0.5, y + 0.5, k);
      if (es(1)) this.caixa(0.1, 0.07, L, this.mats.fusta, x + 0.5, y + 1, z);
    }
  }
  /** La casa on viu algú: la taula parada, els papers, la clau de l'aigua a la paret i un llum que no s'apaga mai. */
  private feCasa(c: NonNullable<Mon['sala']['casa']>): void {
    const M = this.mats, y = c.y, tx = c.x0 + (c.x1 - c.x0) * 0.46, llis = (color: string, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    if (this.guix !== M.paret) {                                      // la Kessel va construir al voltant de la casa: per dins és la de sempre, emblanquinada i amb terra de fusta
      const folra = (w: number, h: number, mat: THREE.Material, x: number, yy: number, z: number, rx = 0, ry = 0) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * 0.2, u.getY(i) * h * 0.2); const o = new THREE.Mesh(g, mat); o.position.set(x, yy, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; this.sala.add(o); };
      const L = FONS + DAVANT, z = (DAVANT - FONS) / 2, q = Math.PI / 2, w = c.x1 - c.x0 - 0.5, mig = (c.x0 + 0.5 + c.x1) / 2;
      folra(w, 3, this.guix, mig, y + 1.5, -FONS + 0.03); folra(L, 3, this.guix, c.x1 - 0.01, y + 1.5, z, 0, -q); folra(w, L, this.guix, mig, y + 2.99, z, q); folra(w, L, M.fusta, mig, y + 0.008, z, -q);
    }
    const blanc = llis('#d8d4c6', 0.4), vidre = new THREE.MeshStandardMaterial({ color: '#9fd0c4', transparent: true, opacity: 0.5, roughness: 0.1 }), pa = llis('#b07a3c', 0.9);
    this.caixa(2.1, 0.07, 1.0, M.fusta, tx, y + 0.56, -1.15); for (const a of [-0.95, 0.95]) for (const z of [-0.4, 0.4]) this.caixa(0.08, 0.54, 0.08, M.fusta, tx + a, y + 0.27, -1.15 + z);
    for (const s of [-1, 1]) {                                        // dues cadires i dos plats: l'altre no ve mai
      const cx = tx + s * 1.45; this.caixa(0.46, 0.05, 0.46, M.fusta, cx, y + 0.33, -1.15); for (const a of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) this.caixa(0.05, 0.33, 0.05, M.fusta, cx + a, y + 0.165, -1.15 + z); for (const h of [0.5, 0.72]) this.caixa(0.04, 0.09, 0.44, M.fusta, cx + s * 0.21, y + h, -1.15);
      this.cilindre(0.17, 0.02, blanc, tx + s * 0.6, y + 0.605, -1.05); this.cilindre(0.05, 0.13, vidre, tx + s * 0.33, y + 0.66, -1.35).castShadow = false;
    }
    this.cilindre(0.065, 0.26, llis('#2c5a44', 0.2), tx, y + 0.72, -1.4); const p = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), pa); p.scale.set(1.5, 0.6, 0.8); p.position.set(tx + 0.02, y + 0.66, -0.98); p.castShadow = true; this.sala.add(p);
    // El llum, de pantalla, penjat sobre la taula
    const b = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffc878', emissiveIntensity: 4 }); this.caixa(0.02, 0.9, 0.02, M.fosc, tx, y + 2.6, -1.15);
    const pant = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.34, 0.24, 24, 1, true), llis('#7d4a34', 0.8)); (pant.material as Std).side = THREE.DoubleSide; pant.position.set(tx, y + 2.1, -1.15); this.sala.add(pant);
    const bo = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), b); bo.position.set(tx, y + 2.0, -1.15); this.sala.add(bo);
    const l = new THREE.PointLight('#ffb65c', 34, 11, 1.6); l.position.set(tx, y + 1.85, -0.9); this.sala.add(l);
    // La feina que li fan fer: una pissarra plena de números, i papers a terra
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 180; const x = cv.getContext('2d')!; x.fillStyle = '#20332c'; x.fillRect(0, 0, 320, 180); x.strokeStyle = x.fillStyle = '#d7e4d6'; x.lineWidth = 2; x.font = '15px monospace';
    ['h = 41,20', 'q = 3,1 · A', 'dh/dt = −0,8', 'V = 2,4e7', '41,20 − 12,6', '= 28,6 ✓'].forEach((s, i) => x.fillText(s, 14, 26 + i * 25)); x.beginPath(); x.moveTo(175, 30); x.lineTo(195, 140); x.lineTo(300, 140); x.lineTo(306, 30); x.stroke(); for (const h of [55, 80, 105]) { x.setLineDash([5, 5]); x.beginPath(); x.moveTo(181, h); x.lineTo(303, h); x.stroke(); } x.setLineDash([]); x.strokeStyle = '#e8b04a'; x.beginPath(); x.arc(240, 105, 17, 0, 7); x.stroke();
    const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace; const px = c.x1 - 2.1; this.caixa(1.86, 1.1, 0.06, M.fusta, px, y + 1.75, -FONS + 0.05); const pi = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.98), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.9 })); pi.position.set(px, y + 1.75, -FONS + 0.09); this.sala.add(pi);
    for (let k = 0; k < 7; k++) { const f = this.caixa(0.2, 0.006, 0.28, blanc, px - 0.9 + k * 0.31, y + 0.01 + k * 0.001, -1.7 + ((k * 7) % 5) * 0.32); f.rotation.y = k * 1.3; f.castShadow = false; }
    // El llit, i la clau de pas de l'aigua: la Juana la gira quan li piquen al vidre
    this.caixa(1.5, 0.12, 0.8, M.fusta, c.x1 - 1, y + 0.22, -0.75); this.caixa(1.46, 0.14, 0.76, llis('#7f8f86', 1), c.x1 - 1, y + 0.34, -0.75, this.sala, 0.05); this.caixa(0.36, 0.12, 0.56, blanc, c.x1 - 0.5, y + 0.45, -0.75, this.sala, 0.05);
    const r = new THREE.Group(), v = llis('#a8301f', 0.45, 0.3), w = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 10, 26), v); r.add(w); for (let i = 0; i < 3; i++) this.caixa(0.38, 0.035, 0.03, v, 0, 0, 0, r).rotation.z = (i * Math.PI) / 3; r.position.set(c.x0 + 1.15, y + 0.95, -FONS + 0.35); this.sala.add(r); this.clauJuana = { o: r, mat: v };
    this.cilindre(0.04, 0.3, M.cantell, c.x0 + 1.15, y + 0.95, -FONS + 0.17, 'z'); this.cilindre(0.07, 3, M.coure, c.x0 + 1.15, y + 1.5, -FONS + 0.12);
  }
  /** La canonada de cada clau de pas: va d'una bassa a l'altra passant per la clau. Per dins de la paret es veu de cara, com els cables;
   *  a l'aire, va enganxada al fons. Quan la clau és oberta, hi corre l'aigua. */
  private feCanonades(m: Mon): void {
    const C = m.sala.casa, dins = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H, lletres = [...new Set(m.comandaments.filter((f) => m.sala.peces[f.lletra].tipus === 'clau').map((f) => f.lletra))];
    const ocupades = new Set<string>();                               // (els tubs d'una clau no trepitgen els d'una altra, i cada clau té el seu color)
    lletres.forEach((l, quina) => {
      const f = m.comandaments.find((q) => q.lletra === l)!, p = m.sala.peces[l] as { uneix: [string, string] };
      const mat = new THREE.MeshStandardMaterial({ color: ['#4f8078', '#b0693c', '#7c7f9c'][quina % 3], roughness: 0.5, metalness: 0.5, emissive: ['#39e0cf', '#ff7a2a', '#7f88ff'][quina % 3], emissiveIntensity: 0 }); this.canonades.push(mat);
      const jo: string[] = [], fets = new Set<string>(), tub = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
        const k = [x0, y0, z0, x1, y1, z1].map((v) => v.toFixed(2)).join(); if (fets.has(k)) return; fets.add(k);
        const d = Math.abs(x1 - x0) + Math.abs(y1 - y0) + Math.abs(z1 - z0); if (d < 0.01) return; const o = this.cilindre(0.085, d, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x0 !== x1 ? 'x' : y0 !== y1 ? 'y' : 'z'); o.castShadow = z0 < 0;
        for (const [x, y, z] of [[x0, y0, z0], [x1, y1, z1]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), mat); b.position.set(x, y, z); this.sala.add(b); }
      };
      for (const id of p.uneix) {
        const i = m.sala.basses.findIndex((b) => b.id === id), b = m.sala.basses[i], terra = m.terraDe(i), boca = (x: number, y: number) => y === terra && x >= b.x0 && x < b.x1 && m.tiles[y][x] === '';
        // El camí més curt que va per dins de la paret sempre que pot, i amb pocs colzes
        type N = { x: number; y: number; d: number; c: number; de: N | null }; const cua: N[] = [{ x: f.x, y: f.y, d: -1, c: 0, de: null }], vist = new Set<string>(); let fi: N | null = null;
        while (cua.length) {
          cua.sort((a, q) => a.c - q.c); const n = cua.shift()!, k = `${n.x},${n.y},${n.d}`; if (vist.has(k)) continue; vist.add(k); if (n.de && boca(n.x, n.y)) { fi = n; break; }
          ([[0, -1], [-1, 0], [1, 0], [0, 1]] as const).forEach(([dx, dy], d) => {
            const x = n.x + dx, y = n.y + dy; if (!dins(x, y)) return; const aire = m.tiles[y][x] === '', casa = C && x >= C.x0 && x < C.x1 && y >= C.y && y < C.y + 3;
            cua.push({ x, y, d, c: n.c + (casa || (m.tiles[y][x] !== '' && !'#-'.includes(m.tiles[y][x])) ? 9 : aire ? (boca(x, y) ? 1 : x >= b.x0 && x < b.x1 && y < Math.max(b.nivells[0], terra + 2) ? 2 : 3.2) : 1) + (n.de && !boca(x, y) && aire !== (m.tiles[n.y][n.x] === '') ? 12 : 0) + (ocupades.has(`${x},${y}`) ? (aire ? 2 : 5) : 0) + (n.d >= 0 && n.d !== d ? 0.8 : 0), de: n });
          });
        }
        const z = (x: number, y: number) => (m.tiles[y][x] === '' ? -FONS + 0.2 : DAVANT + 0.06);
        for (let n = fi; n?.de; n = n.de) jo.push(`${n.x},${n.y}`);
        for (let n = fi; n?.de; n = n.de) { const a = n, q = n.de, mx = (a.x + q.x + 1) / 2, my = (a.y + q.y + 1) / 2, za = z(a.x, a.y), zq = z(q.x, q.y), fora = za !== zq;
          if (n === fi) { tub(mx, my, zq, mx + (a.x - q.x) * 0.12, my + (a.y - q.y) * 0.12, zq); if (fora) tub(mx, my, 0, mx, my, zq); } else tub(a.x + 0.5, a.y + 0.5, za, mx, my, za);
          tub(q.x + 0.5, q.y + 0.5, zq, mx, my, zq); if (fora && n !== fi) tub(mx, my, Math.min(za, zq), mx, my, Math.max(za, zq)); }
      }
      // La clau: una barra de llautó; creuada, tancada; en el sentit del tub, oberta
      const g = new THREE.Group(), v = new THREE.MeshStandardMaterial({ color: '#c79a3a', roughness: 0.35, metalness: 0.75, emissive: '#39e0cf', emissiveIntensity: 0 }), x = f.x + 0.5, y = f.y + 0.6;
      this.caixa(0.62, 0.1, 0.08, v, 0, 0, 0, g, 0.03); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), v); b.position.x = s * 0.31; g.add(b); } this.cilindre(0.08, 0.14, this.mats.cantell, 0, 0, 0, 'z', g);
      g.traverse((o) => { o.castShadow = true; }); g.position.set(x, y, -0.62); this.sala.add(g); this.cilindre(0.05, 1.8, this.mats.cantell, x, y, -1.6, 'z'); this.cilindre(0.17, 0.26, this.mats.ferro, x, y, -FONS + 0.2, 'z');
      this.rodes.push({ o: g, lletra: l, mat: v, tipus: 'clau', x, y: f.y + 0.5 }); jo.forEach((k) => ocupades.add(k));
    });
  }

  private caixa(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D = this.sala, r = 0): THREE.Mesh {
    const o = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pare.add(o); return o;
  }
  private cilindre(r: number, l: number, mat: THREE.Material, x: number, y: number, z: number, eix: 'x' | 'y' | 'z' = 'y', pare: THREE.Object3D = this.sala): THREE.Mesh {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14), mat); o.position.set(x, y, z); if (eix === 'x') o.rotation.z = Math.PI / 2; if (eix === 'z') o.rotation.x = Math.PI / 2; o.castShadow = o.receiveShadow = true; pare.add(o); return o;
  }

  /** La paret del fons, amb les finestres i la decoració de l'ambient, i el que es veu a fora. */
  private fons(m: Mon, num: number): void {
    const r = atzar(num * 977 + 13), A = this.amb, M = this.mats, te = (d: string) => A.decor.includes(d);
    const lliure = (x0: number, x1: number, y0: number, y1: number) => { let n = 0, t = 0; for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) { t++; if (m.tiles[y]?.[x] === '') n++; } return n / t; };
    const sostre = (x: number) => { for (let y = H - 1; y >= 0; y--) if (m.tiles[y][Math.floor(x)] === '') return y + 1; return H; };
    const portes = this.portes.map((p) => [p.x, p.y + 0.8]), altaP = Math.max(...this.portes.map((p) => p.y));
    const casa = m.sala.casa;
    const aPorta = (x: number, y: number, mx: number, my: number) => portes.some(([a, b]) => Math.abs(a - x) < mx && Math.abs(b - y) < my) || (!!casa && x > casa.x0 - 0.5 && x < casa.x1 && y > casa.y && y < casa.y + 3);      // (ni res de la Kessel a dins de casa la Juana)
    // El tros de paret que queda darrere d'una reixa tancada. Va de la paret fins al tall de davant: tapa des d'on és fins on en cau l'ombra.
    const reixes = m.reixes.map((f) => { const a = f.x + 0.5, [b, y0] = alFons(m, a, f.y), y1 = alFons(m, a, f.y + 1)[1]; return [Math.min(a, b) - 0.2, Math.max(a, b) + 0.2, Math.min(f.y, y0), Math.max(f.y + 1, y1)]; });
    const rereReixa = (x: number, y: number, mx: number, my: number) => reixes.some(([x0, x1, y0, y1]) => x + mx > x0 && x - mx < x1 && y + my > y0 && y - my < y1);
    // --- Finestres ---
    const [mena, quantes] = A.finestres;
    const contorn = (x: number, y: number, w: number, h: number): [number, number][] => {
      if (mena === 'ull') return [...Array(40)].map((_, k) => [x + Math.cos(k * Math.PI / 20) * w, y + Math.sin(k * Math.PI / 20) * w]);
      if (mena === 'arc') return [[x - w, y - h], [x + w, y - h], ...[...Array(17)].map((_, k): [number, number] => [x + Math.cos(k * Math.PI / 16) * w, y + h - w + Math.sin(k * Math.PI / 16) * w])];
      return [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]];
    };
    type Forat = { x: number; y: number; w: number; h: number };
    const prova = (d: () => number, altres: Forat[], net: number, mida = 1): Forat | null => {
      const R = 1.05 + d() * 0.7, w = mida * (mena === 'tira' ? R * 1.75 : mena === 'cases' ? 0.42 + d() * 0.12 : mena === 'arc' ? R * 0.72 : R), h = mida * (mena === 'tira' ? 0.62 : mena === 'cases' ? 0.62 : mena === 'arc' ? R * 1.15 : R);
      const x = 1.5 + w + d() * (W - 3 - 2 * w), y = mida < 1 ? 2 + d() * 7.5 : 4.2 + d() * 4.8;
      if (lliure(x - w, x + w, y - h, y + h) < net || altres.some((f) => Math.abs(f.x - x) < f.w + w + 0.7 && Math.abs(f.y - y) < f.h + h + 0.7)) return null;
      if (aPorta(x, y, w + 1, h + 1.05)) return null;
      const c = m.sala.casa; if (c && x + w > c.x0 - 1 && x - w < c.x1 && y + h > c.y && y - h < c.y + 3) return null;
if (m.comandaments.some((f) => m.sala.peces[f.lletra].tipus === 'comporta' && Math.abs(f.x + 0.5 - x) < w * (mena === 'cases' ? 2.1 : 1) + 0.8 && Math.abs(f.y + 0.9 - y) < h + 1.1)) return null;
      return { x, y, w, h };
    };
    /** Fins on arriba una finestra amb el marc o, si és d'una casa, amb els porticons i la teuladeta: esquerra, dreta, baix i dalt. */
    const caixaDe = (f: Forat) => { const c = mena === 'cases', x = c ? f.w * 2.1 + 0.05 : f.w + 0.2; return [f.x - x, f.x + x, f.y - f.h - (c ? 0.12 : 0.2), f.y + f.h + (c ? 0.62 : 0.2)]; };
    const topen = ([a0, a1, a2, a3]: number[], [b0, b1, b2, b3]: number[]) => a0 < b1 && a1 > b0 && a2 < b3 && a3 > b2;
    const forats: Forat[] = [], perSobre = altaP > 7 ? H : te('safates') ? 8.45 : te('canonades') ? 8.8 : H;      // (on comencen les safates i els tubs de banda a banda)
    const ratllesAigua = m.sala.basses.map((b) => { const ys = [b.nivells[0], alFons(m, b.x0, b.nivells[0])[1]]; return [b.x0 - 0.5, b.x1 + 0.5, Math.min(...ys), Math.max(...ys)]; });
    /** Si la finestra no topa amb res: una altra, una porta, una reixa, els tubs, o la ratlla de l'aigua. */
    const cap = (f: Forat, altres: Forat[]) => {
      const q = caixaDe(f); return q[3] < perSobre && !m.comandaments.some((c) => topen(q, [c.x + 0.05, c.x + 0.95, c.y, c.y + 1.1])) && !(m.sala.vida.includes('comportes') && topen(q, [5.9, 15.8, 0, 5.4])) && !rereReixa(f.x, f.y, (q[1] - q[0]) / 2, f.h + 0.4) && !altres.some((o) => topen(q, caixaDe(o))) && !ratllesAigua.some((a) => topen(q, a)) && !this.portes.some((p) => topen(q, [p.x - MIG - 0.15, p.x + MIG + 0.15, p.y, p.y + p.alt + 0.3]));
    };
    const tapat = (f: Forat) => { const [a, b, y0, y1] = caixaDe(f); return amagat(m, (a + b) / 2, (y0 + y1) / 2, b - a, y1 - y0); };
    for (let k = 0; k < 700 && forats.length < quantes; k++) { const f = prova(r, forats, 0.9); if (f) forats.push(f); }
    // Les que topen amb alguna cosa o no es veurien senceres van a un altre lloc o, si no n'hi ha, fora (menys l'última). Amb un sorteig a part, perquè la resta de la sala no es mogui.
    const r2 = atzar(num * 977 + 14);
    for (let i = forats.length - 1; i >= 0; i--) {
      const altres = forats.filter((_, k) => k !== i); if (cap(forats[i], altres) && tapat(forats[i]) < 0.05) continue;
      let nova: Forat | null = null, poc = altres.length ? 0.2 : 1;
      for (let k = 0; k < 2700 && poc >= 0.05; k++) { const f = prova(r2, altres, 1, k < 1200 ? 1 : k < 1900 ? 0.78 : 0.6); if (!f || !cap(f, altres)) continue; const t = tapat(f); if (t < poc) { poc = t; nova = f; } }
      if (nova) forats[i] = nova; else if (altres.length) forats.splice(i, 1);
    }
    const tapa = (x: number, marge: number) => forats.some((f) => Math.abs(f.x - x) < f.w + marge);
    const forma = new THREE.Shape([[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => new THREE.Vector2(x, y)));
    for (const f of forats) forma.holes.push(new THREE.Path(contorn(f.x, f.y, f.w, f.h).map(([x, y]) => new THREE.Vector2(x, y))));
    for (const { x, y, alt } of this.portes) forma.holes.push(new THREE.Path([[x - MIG, y], [x + MIG, y], [x + MIG, y + alt], [x - MIG, y + alt]].map(([a, b]) => new THREE.Vector2(a, b))));
    const g = new THREE.ShapeGeometry(forma), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * A.paret[2], u.getY(i) * A.paret[2]);
    const paret = new THREE.Mesh(g, M.paret); paret.position.z = -FONS; paret.receiveShadow = true; this.sala.add(paret);
    for (const f of forats) {
      const c = contorn(f.x, f.y, f.w, f.h), gruix = mena === 'ull' ? 0.2 : mena === 'arc' ? 0.24 : 0.11, mat = mena === 'arc' ? M.mur : mena === 'cases' ? M.fusta : M.ferro;
      if (mena === 'ull') {
        const a = new THREE.Mesh(new THREE.TorusGeometry(f.w + 0.05, 0.11, 10, 44), M.ferro); a.position.set(f.x, f.y, -FONS + 0.02); a.castShadow = a.receiveShadow = true; this.sala.add(a);
        for (let k = 0; k < 12; k++) this.cilindre(0.035, 0.08, M.cantell, f.x + Math.cos(k * Math.PI / 6) * (f.w + 0.06), f.y + Math.sin(k * Math.PI / 6) * (f.w + 0.06), -FONS + 0.13, 'z');
      } else c.forEach(([x0, y0], k) => { const [x1, y1] = c[(k + 1) % c.length], l = Math.hypot(x1 - x0, y1 - y0); const b = this.caixa(l + gruix * 0.8, gruix, 0.2, mat, (x0 + x1) / 2, (y0 + y1) / 2, -FONS + 0.03); b.rotation.z = Math.atan2(y1 - y0, x1 - x0); if (mat === M.mur) this.blanc(b); });
      if (mena === 'tira') for (let k = 1; k < 4; k++) this.caixa(0.05, f.h * 2, 0.06, M.fosc, f.x - f.w + (k * f.w) / 2, f.y, -FONS - 0.02);
      else { this.caixa(0.06, f.h * 2, 0.06, M.fosc, f.x, f.y, -FONS - 0.02); this.caixa(f.w * 2, 0.06, 0.06, M.fosc, f.x, f.y + f.h * 0.1, -FONS - 0.02); }
      if (mena === 'cases') for (const s of [-1, 1]) { const p = this.caixa(f.w, f.h * 2, 0.05, M.fusta, f.x + s * (f.w * 1.52), f.y, -FONS + 0.09); p.rotation.z = r() < 0.35 ? s * 0.1 : 0; p.rotation.y = s * -0.2; }
      const v = new THREE.Mesh(new THREE.PlaneGeometry(f.w * 2, f.h * 2), new THREE.MeshBasicMaterial({ color: A.fora.cel[0], transparent: true, opacity: 0.06, depthWrite: false })); v.position.set(f.x, f.y, -FONS - 0.05); this.sala.add(v);
      const L = 2.7, dx = -1.1, dy = -2.3, pos: number[] = [], al: number[] = [], idx: number[] = [];      // la claror que entra
      [...c, c[0]].forEach(([x, y], i) => { pos.push(x, y, -FONS + 0.06, x + dx, y + dy, -FONS + L); al.push(0.5, 0.5, 0.5, 0, 0, 0); if (i < c.length) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } });
      const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(al, 3)); b.setIndex(idx);
      this.sala.add(new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: A.fora.cel[1], vertexColors: true, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    }
    // --- El que es veu a fora: el poble, o la nau de turbines ---
    const cel = document.createElement('canvas'); cel.width = 4; cel.height = 128; const cx = cel.getContext('2d')!, gr = cx.createLinearGradient(0, 0, 0, 128); A.fora.cel.forEach((c, i) => gr.addColorStop([0, 0.35, 0.6, 1][i], c)); cx.fillStyle = gr; cx.fillRect(0, 0, 4, 128);
    const ct = new THREE.CanvasTexture(cel); ct.colorSpace = THREE.SRGBColorSpace;
    const lluny = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), new THREE.MeshBasicMaterial({ map: ct, fog: false })); lluny.position.set(W / 2, 7, -21); this.sala.add(lluny);
    const poli = (p: number[][]) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)));
    ([[-17, 0.85, 4.6], [-12, 0.75, 3.1], [-7.5, 0.7, 1.4]] as const).forEach(([z, e, base], capa) => {
      const s: THREE.Shape[] = []; let x = -8 + r() * 2; r();
      while (x < W + 8) {
        if (A.fora.que === 'turbines') {
          const w = (1.5 + r() * 1.4) * e, h = base + 1.5 + r() * 3.2 * e;
          s.push(poli([[x, -4], [x + w, -4], [x + w, h], [x + w * 0.8, h + 0.35], [x + w * 0.2, h + 0.35], [x, h]])); if (r() < 0.6) s.push(poli([[x + w * 0.4, h], [x + w * 0.6, h], [x + w * 0.6, 14], [x + w * 0.4, 14]])); if (r() < 0.5) s.push(poli([[x, h * 0.8], [x + w * 2, h * 0.8], [x + w * 2, h * 0.8 + 0.2], [x, h * 0.8 + 0.2]]));
          x += w + 0.3 + r() * 1.1; continue;
        }
        const w = (1.6 + r() * 1.5) * e, h = (1 + r() * 2.6) * e + base + 0.8, t = (0.5 + r() * 0.8) * e;
        if (r() < 0.4) { const c = x + w * 0.7; s.push(poli([[c, h], [c + 0.25, h], [c + 0.25, h + t + 0.5], [c, h + t + 0.5]])); }
        s.push(poli(r() < 0.7 ? [[x, -4], [x + w, -4], [x + w, h], [x + w + 0.12, h], [x + w / 2, h + t], [x - 0.12, h], [x, h]] : [[x, -4], [x + w, -4], [x + w, h + t], [x, h]])); x += w + (r() < 0.3 ? 0.5 + r() : 0);
      }
      // (la torre del respirador: sempre darrere d'una finestra, i prou alta perquè se'n vegi la tapa)
      const f = capa === 1 && A.fora.que === 'poble' ? [...forats].sort((a, b) => b.h - a.h)[0] : undefined;
      if (f) { const k = (this.d - z) / (this.d + FONS), [ux, uy] = ull(onEs(m), m.e.x, m.mon(m.e.y, 0.9)), X = ux + (f.x - f.w * 0.42 - ux) * k, Y = uy + (f.y + f.h * 0.62 - uy) * k, a = Math.min(0.5, f.w * 0.42); const b = Y - a * 2.1, t = a * 0.2; s.push(poli([[X - a, -4], [X + a, -4], [X + a, b], [X - a, b]]), poli([[X - a * 1.2, Y - t], [X + a * 1.2, Y - t], [X + a * 1.2, Y], [X - a * 1.2, Y]])); for (const c of [-0.82, 0.82]) s.push(poli([[X + (c - 0.12) * a, b], [X + (c + 0.12) * a, b], [X + (c + 0.12) * a, Y], [X + (c - 0.12) * a, Y]])); for (let q = 0; q < 4; q++) { const y = b + a * (0.22 + q * 0.43); s.push(poli([[X - a * 0.9, y], [X + a * 0.9, y], [X + a * 0.9, y + a * 0.2], [X - a * 0.9, y + a * 0.2]])); } }
      const o = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: A.fora.cases[capa], fog: false })); o.position.z = z; this.sala.add(o);
    });
    // --- Decoració ---
    // El número de la sala, on es pugui llegir sencer: res no hi passa per davant. Si no hi cap, més petit.
    let mida = 1; const onRetol = (d: () => number, k: number, n: number) => [...Array(n)].map(() => [2.6 + d() * 14, 5.2 + d() * 3.4]).find(([x, y]) => lliure(x - 1.2 * k, x + 1.2 * k, y - 0.7 * k, y + 0.7 * k) === 1 && !forats.some((f) => Math.abs(f.x - x) < f.w + 0.2 + 1.3 * k && Math.abs(f.y - y) < f.h + 0.2 + 0.6 * k) && !aPorta(x, y, 0.9 + 1.3 * k, 1 + 0.8 * k) && !rereReixa(x, y, 1.2 * k, 0.6 * k) && y + 0.6 * k < perSobre && amagat(m, x, y - 0.1 * k, 2.6 * k, 1.35 * k) === 0 && senseRes(m, x, y, 2.4 * k, 1.1 * k) && !m.comandaments.some((c) => Math.abs(c.x + 0.5 - x) < 0.7 + 1.3 * k && Math.abs(c.y + 0.5 - y) < 0.5 + 0.7 * k));
    let lloc = A.retol ? onRetol(r, 1, 80) : undefined; for (const k of [1, 0.8, 0.62, 0.5]) if (A.retol && !lloc) { lloc = onRetol(r2, k, 500); mida = k; }
    const net = (x: number, marge: number) => !tapa(x, marge) && Math.abs((lloc?.[0] ?? -9) - x) > 1.5 && !aPorta(x, 0, Math.max(1, marge + 0.7), 99);
    const pilars: number[] = [];
    if (te('pilars')) for (let x = 0.2 + r() * 2; x < W; x += 4 + r() * 2.5) if (net(x, 0.4)) { pilars.push(x); this.caixa(0.5, H, 0.3, M.paret, x, H / 2, -FONS + 0.13); }
    if (te('voltes')) for (let x = 1.5 + r() * 1.5; x < W; x += 4.4) {        // arcs de pedra que aguanten la volta
      if (net(x, 0.35)) { pilars.push(x); this.blanc(this.caixa(0.55, H, 0.42, M.mur, x, H / 2, -FONS + 0.2)); }
      const y = sostre(Math.min(W - 1, x + 2.2)), R = 2.2, pedres = [...Array(13)].map((_, k) => { const a = ((k + 0.5) * Math.PI) / 13; return [x + R + Math.cos(a) * R, y - 1.15 + Math.sin(a), a]; });
      if (pedres.some(([a, b]) => forats.some((f) => topen([a - 0.28, a + 0.28, b - 0.28, b + 0.28], caixaDe(f))))) continue;      // (on hi ha una finestra tan amunt, no hi ha arc)
      for (const [a, b, gir] of pedres) if (lliure(a - 0.1, a + 0.1, y - 1, y - 0.2) > 0.5) this.blanc(this.caixa(0.56, 0.42, 0.36, M.mur, a, b, -FONS + 0.17)).rotation.z = gir + Math.PI / 2;
    }
    if (te('canonades')) {
      for (let k = 0; k < 2; k++) {
        const y = 9.55 - k * 0.36 - r() * 0.2, rr = 0.09 + r() * 0.07; if (!lliure(1, W - 1, y, y + 0.5) || altaP > 7) continue;
        this.cilindre(rr, W, M.ferro, W / 2, y, -FONS + 0.45, 'x'); for (let x = 1 + r() * 2; x < W; x += 2.6) this.cilindre(rr + 0.05, 0.12, M.fosc, x, y, -FONS + 0.45, 'x').castShadow = false;
      }
      for (let k = 0; k < 3; k++) { const x = 1.6 + r() * 16.5; if (net(x, 0.35)) { pilars.push(x); this.cilindre(0.07 + r() * 0.06, H, M.ferro, x, H / 2, -FONS + 0.3); } }
    }
    if (te('diposits')) for (let k = 0, n = 0; k < 40 && n < 2; k++) {        // bidons i calderes contra la paret
      const x = 1.8 + r() * 16, R = 0.55 + r() * 0.3, y = [...Array(H)].findIndex((_, q) => q > 0 && m.tiles[q][Math.floor(x)] === '' && m.tiles[q - 1][Math.floor(x)] !== '');
      if (y < 1 || !net(x, R + 0.15) || lliure(x - R, x + R, y, y + 2.6) < 1 || m.sala.basses.some((b) => x > b.x0 - 1 && x < b.x1 + 1)) continue;
      n++; pilars.push(x - R * 0.6, x, x + R * 0.6); const h = 2 + r() * 0.8; const c = this.cilindre(R, h, M.ferro, x, y + h / 2 + 0.15, -FONS + 0.25); c.scale.z = 0.8; const q = new THREE.Mesh(new THREE.SphereGeometry(R, 22, 10, 0, 7, 0, Math.PI / 2), M.ferro); q.position.set(x, y + h + 0.15, -FONS + 0.25); q.scale.set(1, 0.45, 0.8); q.castShadow = true; this.sala.add(q);
      for (const a of [0.25, 0.75]) this.cilindre(R + 0.03, 0.07, M.fosc, x, y + 0.15 + h * a, -FONS + 0.25).scale.z = 0.8; this.cilindre(0.07, H, M.ferro, x, y + h + H / 2, -FONS + 0.25);
    }
    if (te('safates')) { const y = 8.6 + r() * 0.6; if (altaP <= 7) { this.caixa(W, 0.04, 0.5, M.cantell, W / 2, y, -FONS + 0.4); this.caixa(W, 0.14, 0.03, M.cantell, W / 2, y + 0.06, -FONS + 0.66); for (let k = 0; k < 4; k++) this.cilindre(0.035, W, k % 2 ? M.negre : M.ferro, W / 2, y + 0.07, -FONS + 0.28 + k * 0.1, 'x').castShadow = false; for (let x = 1; x < W; x += 2.4) this.caixa(0.04, H - y, 0.04, M.fosc, x, (H + y) / 2, -FONS + 0.62); } }
    const aCasa = (x: number) => !!casa && x > casa.x0 && x < casa.x1 && sostre(x) === casa.y + 3;      // (els cables i els fluorescents de la Kessel no hi entren)
    const garlandes: number[][] = [];
    if (te('cables')) for (let k = 0; k < 3; k++) {
      const x = 1.5 + r() * 14, l = 2 + r() * 3, y = sostre(x), c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, y, -1.9), new THREE.Vector3(x + l / 2, y - 1.8 - r() * 0.9, -1.9), new THREE.Vector3(x + l, y, -2));
      if (x + l > W - 1 || aCasa(x) || aCasa(x + l) || [0.25, 0.5, 0.75, 1].some((q) => sostre(x + l * q) !== y) || (lloc && lloc[0] + 1.6 > x && lloc[0] - 1.6 < x + l && lloc[1] + 1 > y - 1.6)) continue;      // (ni per davant del número)
      garlandes.push([x, x + l, y - 1.5, H]); const o = new THREE.Mesh(new THREE.TubeGeometry(c, 18, 0.028, 5), M.negre); o.castShadow = true; this.sala.add(o);
    }
    /** El tros d'una casella on es pot pintar el sòcol: ni davant d'una porta, ni d'una finestra, ni a sobre del número. */
    const fora = (x: number, y: number) => {
      const v = y + 1.15, talls = [...this.portes.filter((p) => p.y === y).map((p) => [p.x - 0.5, p.x + 0.5]), ...forats.filter((f) => Math.abs(f.y - v) < f.h + 0.1).map((f) => [f.x - f.w, f.x + f.w]), ...(lloc && Math.abs(lloc[1] - v) < 0.62 * mida ? [[lloc[0] - 1.3 * mida, lloc[0] + 1.25 * mida]] : [])];
      return talls.reduce((ts, [u, w]) => ts.flatMap(([a, c]) => [[a, Math.min(c, u)], [Math.max(a, w), c]].filter(([p, q]) => q > p)), [[x, x + 1]]);
    };
    if (te('socol')) { const b = new THREE.MeshStandardMaterial({ color: A.fora.que === 'turbines' ? '#8c2a22' : '#33606b', roughness: 0.6 }); for (let x = 0; x < W; x++) for (let y = 1; y < H; y++) if (m.tiles[y][x] === '' && m.tiles[y - 1][x] !== '' && !m.sala.basses.some((q) => x >= q.x0 && x < q.x1)) for (const [a, c] of fora(x, y)) this.caixa(c - a + 0.001, 0.1, 0.02, b, (a + c) / 2, y + 1.15, -FONS + 0.012).castShadow = false; }
    if (te('manometres')) for (let k = 0; k < 5; k++) { const x = 1.5 + r() * 17, y = 5 + r() * 3.5; if (lliure(x - 0.4, x + 0.4, y - 0.4, y + 0.4) < 1 || !net(x, 0.5)) continue; this.cilindre(0.2, 0.12, M.fosc, x, y, -FONS + 0.1, 'z'); const c = this.cilindre(0.165, 0.02, new THREE.MeshStandardMaterial({ color: '#e8dfc4', emissive: '#ffcf8a', emissiveIntensity: 0.35 }), x, y, -FONS + 0.17, 'z'); c.castShadow = false; const g = new THREE.Group(); g.position.set(x, y, -FONS + 0.19); g.rotation.z = r() * 3 - 1.5; g.userData.z = g.rotation.z; this.caixa(0.02, 0.15, 0.01, M.negre, 0, 0.05, 0, g); this.sala.add(g); this.agulles.push(g); }
    if (te('servidors') && !m.sala.vida.includes('comportes')) for (let k = 0, n = 0; k < 60 && n < 5; k++) {
      const x = 1.6 + r() * 16.6, y = [...Array(H)].findIndex((_, q) => q > 0 && m.tiles[q][Math.floor(x)] === '' && m.tiles[q - 1][Math.floor(x)] !== ''); if (y < 1 || !net(x, 0.6) || lliure(x - 0.5, x + 0.5, y, y + 2.4) < 1 || m.sala.basses.some((b) => x > b.x0 - 0.6 && x < b.x1 + 0.6)) continue;
      n++; pilars.push(x - 0.25, x + 0.25); this.caixa(0.9, 2.3, 0.5, M.fosc, x, y + 1.15, -FONS + 0.25, this.sala, 0.03);
      for (let q = 0; q < 9; q++) { const on = r() < 0.75; this.caixa(0.08 + r() * 0.4, 0.035, 0.01, new THREE.MeshStandardMaterial({ color: '#111', emissive: r() < 0.25 ? '#ff5640' : '#7fd0ff', emissiveIntensity: on ? 1.6 : 0.1 }), x - 0.15, y + 0.3 + q * 0.23, -FONS + 0.51).castShadow = false; }
    }
    const penja = (n: number, color: string, l0: number, l1: number, gruix: number) => { const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 }); for (let k = 0; k < n; k++) {
      const x = 1.2 + r() * 17.4, y = sostre(x), l = l0 + r() * (l1 - l0), z = -0.9 - r() * 1.5; if (portes.some(([a, b]) => Math.abs(a - x) < 0.9 && y - l < b + 1)) continue;
      const p = [...Array(6)].map((_, i) => new THREE.Vector3(Math.sin(i * 1.3 + k) * 0.09 * i * 0.6, -(i / 5) * l, Math.cos(i + k) * 0.06)); const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14, gruix * (0.6 + r() * 0.8), 5), mat); o.position.set(x, y, z); o.castShadow = true; this.sala.add(o); this.herbes.push({ o, f: r() * 6 });
    } };
    if (te('arrels')) penja(26, '#3d2e20', 0.4, 2.1, 0.03);
    if (te('algues')) { penja(16, '#2f4a35', 0.3, 1.3, 0.035); }
    if (te('seques')) { penja(22, '#8a7a4c', 0.25, 0.9, 0.03); }
    if (te('marca')) for (const [y, h, o] of [[8.15, 0.05, 0.5], [7.9, 0.03, 0.3], [5.35, 0.07, 0.55], [5.15, 0.03, 0.35], [2.9, 0.05, 0.45]]) {      // la calç que ha anat deixant l'aigua cada cop que baixava
      // (s'atura al marc de les finestres i de les portes, i a casa la Juana no n'hi ha: allà l'aigua no hi ha entrat mai)
      const talls = [...this.portes.filter((p) => y > p.y - 0.1 && y < p.y + p.alt + 0.12).map((p) => [p.x - MIG - 0.1, p.x + MIG + 0.1]), ...(casa && y > casa.y && y < casa.y + 3 ? [[casa.x0, casa.x1]] : [])];
      for (const f of forats) { const marc = mena === 'arc' ? 0.12 : 0.05, v = y - f.y; if (Math.abs(v) > f.h + marc) continue; const a = v - f.h + f.w, w = mena === 'arc' && a > 0 ? Math.sqrt(Math.max(0, (f.w + marc) ** 2 - a * a)) : f.w + marc; talls.push([f.x - w, f.x + w]); }
      const mat = new THREE.MeshStandardMaterial({ color: '#dfe4d2', transparent: true, opacity: o, roughness: 1, depthWrite: false }); let x0 = 0;
      for (const [a, c] of [...talls.sort((p, q) => p[0] - q[0]), [W, W]]) {
        if (a > x0 + 0.02) { const g = new THREE.PlaneGeometry(a - x0, h, Math.ceil((a - x0) * 3), 1), q = g.attributes.position, mig = (x0 + a) / 2; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + Math.sin((q.getX(i) + mig) * 2.3 + y) * 0.015); const b = new THREE.Mesh(g, mat); b.position.set(mig, y, -FONS + 0.012); this.sala.add(b); }
        x0 = Math.max(x0, c);
      }
    }
    if (te('teulades')) for (const f of forats) { const b = this.caixa(f.w * 3.4, 0.09, 0.55, M.fusta, f.x, f.y + f.h + 0.35, -FONS + 0.25); b.rotation.x = 0.35; for (let k = 0; k < 7; k++) this.cilindre(0.1, 0.6, new THREE.MeshStandardMaterial({ color: '#6a4334', roughness: 0.9 }), f.x - f.w * 1.55 + (k * f.w * 3.1) / 6, f.y + f.h + 0.42, -FONS + 0.27, 'z').rotation.x = Math.PI / 2 + 0.35; }
    if (te('degoteig')) {
      const mat = new THREE.MeshStandardMaterial({ color: '#9fd6d2', emissive: '#5fa7a0', emissiveIntensity: 0.7 }), moll = new THREE.MeshStandardMaterial({ color: '#1c2726', emissive: '#3b5a5c', emissiveIntensity: 0.32, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.8, depthWrite: false, envMapIntensity: 4 });
      for (let k = 0, n = 0; k < 60 && n < 5; k++) {
        // (el bassal ha de cabre sencer a la casella, i no en terra de reixeta ni davant d'una porta)
        const c = 1 + Math.floor(r() * 18), x = c + 0.37 + r() * 0.26, y0 = sostre(x); let y1 = y0 - 1; while (y1 > 0 && m.tiles[y1 - 1][c] === '') y1--;
        if (y1 < 1 || m.tiles[y1 - 1][c] !== '#' || m.tiles[y1][c] !== '' || this.gotes.some((g) => Math.abs(g.x - x) < 1.2) || aPorta(x, y1 + 0.8, 0.8, 0.5)) continue;
        const z = -0.8, R = 0.2 + r() * 0.08, f1 = r() * 6; n++;
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.019, 6, 6), mat); o.scale.y = 2.2; o.position.set(x, y0, z); this.sala.add(o);
        const bassal = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([...Array(28)].map((_, i) => { const a = (i * Math.PI) / 14, q = R * (1 + 0.14 * Math.sin(a * 2 + f1) + 0.09 * Math.sin(a * 3 + f1 * 2)); return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q * 1.25); }))), moll);
        bassal.rotation.x = -Math.PI / 2; bassal.position.set(x, y1 + 0.011, z); bassal.receiveShadow = true; this.sala.add(bassal);
        const ona = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 28), new THREE.MeshBasicMaterial({ color: '#cfe6e0', transparent: true, opacity: 0, depthWrite: false })); ona.rotation.x = -Math.PI / 2; ona.position.set(x, y1 + 0.014, z); ona.userData.r = R * 0.95; ona.renderOrder = 4; this.sala.add(ona);
        this.gotes.push({ o, bassal, ona, x, y0, y1, f: r() });
      }
    }
    // --- El rètol de la Kessel ---
    if (lloc) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const q = cv.getContext('2d')!; q.fillStyle = A.fora.que === 'poble' && A.llum === 'fluorescent' ? '#1b2f35' : '#d9d3c4';
      q.font = '900 190px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; q.fillText(String(num + 1).padStart(2, '0'), 10, 168); q.font = '700 34px "Arial Narrow", Arial, sans-serif'; q.fillText(`${T.empresa} · ${T.titol}`.toUpperCase(), 14, 222, 490);
      q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { q.globalAlpha = r() * 0.6; q.beginPath(); q.arc(r() * 512, r() * 256, r() * 5, 0, 7); q.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(2.5 * mida, 1.25 * mida), new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: A.fora.que === 'poble' && A.llum === 'fluorescent' ? 0.82 : 0.4, roughness: 1, depthWrite: false })); o.position.set(lloc[0], lloc[1], -FONS + 0.012); o.receiveShadow = true; this.sala.add(o);
    }
    // --- Els llums ---
    const on = [5, 9, 13, 7, 11, 3, 15].map((v) => v + r() * 2).filter((x) => lliure(x - 0.5, x + 0.5, sostre(x) - 2, sostre(x)) === 1);
    if (A.llum === 'fluorescent') for (const x of on.filter((x) => !aCasa(x)).filter((x, i) => on.findIndex((y) => Math.abs(y - x) < 4.5) === i).filter((x) => !lloc || Math.abs(lloc[0] - x) > 1.8 || sostre(x) - lloc[1] > 3).slice(0, 3)) {
      const y = sostre(x) - 0.22, v = new THREE.MeshStandardMaterial({ color: '#000', emissive: A.focus[0], emissiveIntensity: 4 }); this.caixa(1.7, 0.08, 0.2, M.cantell, x, y + 0.09, -1.5); const t = this.cilindre(0.035, 1.6, v, x, y, -1.5, 'x'); t.castShadow = false;
      const l = new THREE.PointLight(A.focus[0], 9, 7, 1.7); l.position.set(x, y - 0.35, -1.4); this.sala.add(l); this.bombetes.push({ mat: v, llum: l, e: 4, i: 9 });
    } else if (A.llum !== 'cap' && on.length) {
      const x = on.find((v) => !lloc || Math.abs(lloc[0] - v) > 1.8) ?? on[0], p = new THREE.Group(), fanal = A.llum === 'fanal'; p.position.set(x, sostre(x), -1.2); const c = fanal ? '#ffb057' : '#ffd08a';
      this.caixa(0.025, 0.9, 0.025, M.negre, 0, -0.45, 0, p);
      if (fanal) { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.caixa(0.025, 0.34, 0.025, M.negre, a * 0.11, -1.06, b * 0.11, p); this.caixa(0.28, 0.04, 0.28, M.negre, 0, -0.88, 0, p); this.caixa(0.28, 0.04, 0.28, M.negre, 0, -1.24, 0, p); }
      else { const con = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.22, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#3c4a44', roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide })); con.position.y = -0.95; p.add(con); }
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshStandardMaterial({ emissive: c, emissiveIntensity: 5, color: '#000' })); b.position.y = -1.06; p.add(b);
      const l = new THREE.PointLight(c, fanal ? 18 : 11, 9, 1.7); l.position.y = -1.2; p.add(l); this.sala.add(p); this.penjats.push({ o: p, f: r() * 6 }); this.bombetes.push({ mat: b.material as Std, llum: l, e: 5, i: l.intensity });
    }
    const falten = this.vida.munta({ m, pare: this.sala, fons: FONS, r, finestres: forats, sencer: (x, y, w, h) => !garlandes.some((g) => topen([x - w / 2, x + w / 2, y - h / 2, y + h / 2], g)) && !pilars.some((p) => Math.abs(p - x) < w / 2 + 0.35) && y + h / 2 < perSobre && amagat(m, x, y, w, h) === 0 && senseRes(m, x, y, w, h), lliure, sostre, mats: M, bombetes: this.bombetes, ocupat: (x, y, g) => aPorta(x, y, g + 0.8, g + 1) || forats.some((f) => Math.abs(f.x - x) < f.w + g + 0.2 && Math.abs(f.y - y) < f.h + g + 0.2) || (!!lloc && Math.abs(lloc[0] - x) < 1.3 + g && Math.abs(lloc[1] - y) < 0.7 + g) }, (n, x) => this.sona(n, x));
    if (falten.length) console.warn(`${m.sala.nom}: no hi cap ${falten.join(', ')}`);
  }

  /** Una peça solta amb el material dels murs: textura sense estirar i, com que el material ho espera, color als vèrtexs. */
  private blanc(o: THREE.Mesh): THREE.Mesh {
    const p = o.geometry.attributes.position, q = o.geometry.attributes.normal, u = o.geometry.attributes.uv, n = p.count, E = this.amb.mur[2];
    for (let i = 0; i < n; i++) { const X = p.getX(i) + o.position.x, Y = p.getY(i) + o.position.y, Z = p.getZ(i); if (Math.abs(q.getX(i)) > 0.5) u.setXY(i, Z * E, Y * E); else if (Math.abs(q.getY(i)) > 0.5) u.setXY(i, X * E, Z * E); else u.setXY(i, X * E, Y * E); }
    o.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(0.8), 3)); return o;
  }

  private feBloc(b: Bloc, i: number, m: Mon): void {
    const g = new THREE.Group(), M = this.mats; let coure: Std | undefined;
    if (b.material === 'plat') {
      const pl = m.plataformes.find((p) => p.i === i), mur = { w: 0.998 }, kc = m.carros.findIndex((c) => c.parts.some((q) => q.i === i));
      if (m.gabies.includes(i)) this.feGabia(g);
      if (kc >= 0) { this.feCarro(m, kc, i, g); this.sala.add(g); this.blocs.push({ o: g, sura: { y: 0, vy: 0, a: 0, va: 0 } }); return; }
      this.caixa(mur.w, 0.14, 1.7, M.ferro, 0, 0.43, 0, g); this.caixa(mur.w, 0.1, 0.04, M.groc, 0, 0.44, 0.87, g);
      for (let k = 0; k < 4; k++) { const f = this.caixa(0.1, 0.1, 0.045, M.negre, -0.375 + k * 0.25, 0.44, 0.871, g); f.rotation.z = 0.5; f.scale.y = 0.96; }
      this.caixa(mur.w, 0.09, 0.09, M.fosc, 0, -0.42, 0.7, g); for (const s of [-1, 1]) { const t = this.caixa(0.06, 1.15, 0.06, M.fosc, 0, 0, 0.72, g); t.rotation.z = s * 0.85; this.caixa(0.07, 0.9, 0.07, M.fosc, s * 0.46, 0, 0.72, g); }
      if (!pl) for (const s of [-1, 1]) { const c = this.cilindre(0.022, 1, M.cantell, 0, 0, 0); c.userData.s = s; this.cadenes.push({ m: c, i }); }
      else if (pl.dx) { const n = pl.llarg + 1, x = Math.min(pl.x, pl.x + pl.dx * pl.llarg); for (const z of [0.75, -0.75]) this.caixa(n, 0.07, 0.07, M.cantell, x + n / 2, pl.y - 0.02, z); for (const s of [-0.3, 0.3]) this.cilindre(0.11, 0.1, M.fosc, s, -0.42, 0.82, 'z', g); }
      else for (const z of [-1.0]) { const n = pl.llarg + 1.6, y = Math.min(pl.y, pl.y + pl.dy * pl.llarg); this.caixa(0.1, n, 0.1, M.cantell, pl.x + 0.5, y + n / 2, z); }
    } else if (b.material === 'fusta') {
      this.caixa(0.93, 0.93, 1.2, M.fusta, 0, 0, 0, g);
      for (const s of [-1, 1]) {
        this.caixa(0.98, 0.12, 1.28, M.fusta, 0, s * 0.43, 0, g);
        for (const z of [-0.61, 0.61]) this.caixa(0.11, 0.8, 0.06, M.fusta, s * 0.43, 0, z, g);
        for (const z of [-0.6, 0.6]) for (const y of [-0.43, 0.43]) this.caixa(0.1, 0.13, 0.1, M.cantell, s * 0.45, y, z, g);
      }
      const d = this.caixa(1.12, 0.1, 0.04, M.fusta, 0, 0, 0.62, g); d.rotation.z = 0.72;
    } else if (b.material === 'pedra') {
      this.caixa(0.97, 0.98, 1.25, M.pedra, 0, 0, 0, g, 0.05);
      const a = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 18), M.cantell); a.position.set(0, 0.18, 0.64); a.castShadow = true; g.add(a);
    } else if (b.material === 'metall') {
      coure = M.coure.clone(); coure.emissive.set('#ff9a2e'); coure.emissiveIntensity = 0;
      this.caixa(0.95, 0.96, 1.22, coure, 0, 0, 0, g, 0.03);
      for (const s of [-1, 1]) { this.caixa(0.99, 0.09, 1.27, M.fosc, 0, s * 0.45, 0, g); this.caixa(0.09, 0.96, 1.27, M.fosc, s * 0.45, 0, 0, g); }
      const bolt = new THREE.Shape(([[0.05, 0.24], [-0.13, -0.03], [-0.01, -0.03], [-0.05, -0.24], [0.13, 0.04], [0.01, 0.04]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
      const s = new THREE.Mesh(new THREE.ShapeGeometry(bolt), new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.8 })); s.position.z = 0.625; g.add(s);
    } else {
      for (const a of [-1, 1]) for (const z of [-0.58, 0.58]) { this.caixa(0.98, 0.09, 0.09, M.ferro, 0, a * 0.445, z, g); this.caixa(0.09, 0.9, 0.09, M.ferro, a * 0.445, 0, z, g); }
      for (const a of [-1, 1]) for (const y of [-1, 1]) this.caixa(0.09, 0.09, 1.1, M.ferro, a * 0.445, y * 0.445, 0, g);
      const s = MATERIALS[b.material].reflecteix === '/' ? 1 : -1;
      const v = this.caixa(1.16, 0.05, 1.05, new THREE.MeshStandardMaterial({ color: '#dff4f6', metalness: 1, roughness: 0.04, envMapIntensity: 5, emissive: '#5d8a92', emissiveIntensity: 0.35 }), 0, 0, 0, g); v.rotation.z = (s * Math.PI) / 4;
    }
    this.sala.add(g); this.blocs.push({ o: g, coure, sura: { y: 0, vy: 0, a: 0, va: 0 } });
  }

  private cablejat(m: Mon): void {
    const peca = (x: number, y: number) => m.fixes.find((f) => f.x === x && f.y === y && (['font', 'motor', 'fusible'].includes(m.sala.peces[f.lletra].tipus) || (m.sala.peces[f.lletra] as { corrent?: boolean }).corrent));
    const veins = (x: number, y: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.cables[y + b]?.[x + a] || peca(x + a, y + b)).length;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!m.cables[y][x]) continue;
      const aire = m.tiles[y][x] === '', z = aire ? -0.95 : DAVANT + 0.04; let n = 0;
      const tros = (dx: number, dy: number, l = 0.5) => { n++; const o = this.caixa(dx ? l + 0.04 : 0.085, dy ? l + 0.04 : 0.085, 0.07, this.encesos.cableOff, x + 0.5 + dx * l / 2, y + 0.5 + dy * l / 2, z); o.castShadow = false; this.cables.push({ m: o, k: y * W + x }); };
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const v = m.cables[y + dy]?.[x + dx] || peca(x + dx, y + dy), forat = !v && dy === 0 && m.tiles[y][x + dx] === '' && !aire && veins(x, y) < 2, segueix = (b: number) => m.cables[y + b]?.[x] || peca(x, y + b), punta = !(segueix(1) && segueix(-1));
        if (v) { tros(dx, dy); if (aire !== (m.tiles[y + dy]?.[x + dx] === '')) { const o = this.caixa(0.085, 0.085, DAVANT + 1, this.encesos.cableOff, x + 0.5 + dx * 0.5, y + 0.5 + dy * 0.5, 0.02); this.cables.push({ m: o, k: y * W + x }); o.visible = aire; } }
        else if (forat || (aire && punta && dy === 0 && m.tiles[y][x + dx] === '')) { tros(dx, dy); this.caixa(dx ? 0.07 : 0.34, dy ? 0.07 : 0.34, 1.1, this.mats.coure, x + 0.5 + dx * 0.49, y + 0.5 + dy * 0.49, aire ? -0.4 : 0.35); }   // born de coure on es talla
      }
      if (!n) tros(1, 0, 0.2);
    }
    // De cada caixa de fusible surten els cables que hi arriben: cadascun s'encén amb el seu tros
    for (const c of m.caixes) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = c.x + dx, y = c.y + dy, k = y * W + x; if (!m.cables[y]?.[x]) continue;
      const o = this.caixa(dx ? 0.54 : 0.085, dy ? 0.54 : 0.085, 0.07, this.encesos.cableOff, c.x + 0.5 + dx * 0.25, c.y + 0.5 + dy * 0.25, -0.95); o.castShadow = false; this.cables.push({ m: o, k });
      if (m.tiles[y][x] !== '') this.cables.push({ m: this.caixa(0.085, 0.085, DAVANT + 1, this.encesos.cableOff, c.x + 0.5 + dx * 0.5, c.y + 0.5 + dy * 0.5, 0.02), k });
    }
  }

  private peces(m: Mon): void {
    const M = this.mats, led = (c: string) => new THREE.MeshStandardMaterial({ color: '#111', emissive: c, emissiveIntensity: 0.15, roughness: 0.4 });
    const obert = (x: number, y: number) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([a, b]) => m.tiles[y + b]?.[x + a] === '' || m.tiles[y + b]?.[x + a] === '%');
    const reixesDe = new Map<string, number>(); for (const r of m.reixes) reixesDe.set(r.lletra, (reixesDe.get(r.lletra) ?? 0) + 1);
    for (const f of m.fixes) {
      const p = m.sala.peces[f.lletra], x = f.x + 0.5, y = f.y + 0.5;
      if (p.tipus === 'roda' && p.vidre) this.feTruca(m, f);
      else if (p.tipus === 'roda') {
        const g = new THREE.Group(), v = new THREE.MeshStandardMaterial({ color: p.tap ? '#2f86a0' : '#a8301f', roughness: 0.45, metalness: 0.3 });
        g.add(new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.042, 10, 30), v)); for (let i = 0; i < 3; i++) this.caixa(0.56, 0.05, 0.04, v, 0, 0, 0, g).rotation.z = (i * Math.PI) / 3; this.cilindre(0.07, 0.1, M.cantell, 0, 0, 0.02, 'z', g);
        g.traverse((o) => { o.castShadow = true; }); g.position.set(x, y + 0.1, -0.62); this.sala.add(g);
        this.cilindre(0.05, 1.9, M.cantell, x, y + 0.1, -1.6, 'z'); this.cilindre(0.2, 0.2, M.ferro, x, y + 0.1, -FONS + 0.15, 'z');
        this.rodes.push({ o: g, lletra: f.lletra, mat: v, tipus: 'roda', x, y });
      } else if (p.tipus === 'volant' || p.tipus === 'comporta') this.feComporta(m, f, p.tipus);
      else if (p.tipus === 'palanca' && p.gravetat) {      // (l'activador de la gravetat: el de l'Orbital Aqua, del mòdul comú; lila, com sempre a la 90, i encès batega cap al blanc)
        const ac = fesActivador([0, Math.PI], '#a46bff', '#f4ecff'); ac.o.position.set(x, y, -0.7); this.caixa(0.06, 0.06, 1.6, M.fosc, 0, 0, -0.85, ac.o); this.sala.add(ac.o); this.activadors.push({ ...ac, x, y });
      } else if (p.tipus === 'palanca') {
        const c = p.gravetat ? '#a46bff' : p.mou ? '#ffb13d' : '#ff5640', v = led(c), dalt = p.gravetat && m.tiles[f.y - 1]?.[f.x] === '' && m.tiles[f.y + 1]?.[f.x] !== '' ? -1 : 1;
        const g = new THREE.Group(); g.position.set(x, y - 0.12 * dalt, -0.78); g.scale.y = dalt;
        this.caixa(0.36, 0.5, 0.26, M.ferro, 0, -0.1, -0.05, g, 0.03); this.caixa(0.2, 0.06, 0.02, v, 0, -0.22, 0.09, g);
        const b = new THREE.Group(); b.position.set(0, 0.08, 0.1); this.caixa(0.05, 0.42, 0.05, M.cantell, 0, 0.2, 0, b); const pom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), v); pom.position.y = 0.43; b.add(pom); g.add(b);
        this.caixa(0.06, 0.06, 1.6, M.fosc, 0, -0.15, -0.95, g);
        this.sala.add(g); this.rodes.push({ o: b, lletra: f.lletra, mat: v, tipus: 'palanca', x, y });
      } else if (p.tipus === 'fusible') this.feCaixaFusible(f, m.caixes.indexOf(f));
      else if (p.tipus === 'placa') {
        const v = led('#ffb13d'), s = m.tiles[f.y - 1]?.[f.x] !== '' ? 1 : -1, yy = s > 0 ? f.y + 0.05 : f.y + 0.95;
        const o = new THREE.Group(); o.position.set(x, yy, 0); this.caixa(0.88, 0.1, 1.5, M.groc, 0, 0, 0, o, 0.02); this.caixa(0.6, 0.02, 0.04, v, 0, 0.02 * s, 0.76, o); this.sala.add(o);
        this.plaques.push({ o, mat: v, f, y: yy, signe: s }); this.llums.push({ mat: v, f, color: '#8dff9a' });
      } else if (p.tipus === 'motor' || p.tipus === 'receptor' || p.tipus === 'font' || p.tipus === 'raig') {
        this.caixa(0.82, 0.82, 0.3, M.ferro, x, y, DAVANT + 0.02, this.sala, 0.05);
        const c = p.tipus === 'raig' ? (p.mena === 'camera' ? '#ff2f22' : '#ffe9b0') : p.tipus === 'font' ? '#ffb13d' : '#ff5640', v = led(c);
        const disc = this.cilindre(0.17, 0.05, v, x, y, DAVANT + 0.2, 'z'); disc.castShadow = false;
        const ar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24), M.fosc); ar.position.set(x, y, DAVANT + 0.2); this.sala.add(ar);
        for (const [dx, dy] of obert(f.x, f.y)) {
          if (p.tipus === 'font' || p.tipus === 'motor') continue;
          if (p.tipus === 'raig' && !({ dreta: dx === 1, esquerra: dx === -1, amunt: dy === 1, avall: dy === -1 })[p.cap]) continue;
          const g = new THREE.Group(); g.position.set(x + dx * 0.5, y + dy * 0.5, 0); g.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
          const cos = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.27, 0.2, 18), M.fosc); cos.position.y = 0.06; cos.castShadow = true; g.add(cos);
          const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), v); l.position.y = 0.15; l.scale.y = 0.55; g.add(l); this.sala.add(g);
          if (p.tipus === 'raig') this.caps.push({ mat: v, lletra: f.lletra, lent: g });
        }
        if (p.tipus === 'raig' && p.finestra) {                        // la llum surt de la finestra d'una casa
          const q = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc064').multiplyScalar(1.4), fog: false })); q.position.set(x + 0.95, y, DAVANT + 0.03); this.sala.add(q);
          for (const s of [-1, 1]) { this.caixa(0.12, 1.25, 0.12, M.fusta, x + 0.95 + s * 0.56, y, DAVANT + 0.06); this.caixa(1.25, 0.12, 0.12, M.fusta, x + 0.95, y + s * 0.56, DAVANT + 0.06); } this.caixa(0.06, 1.05, 0.06, M.fusta, x + 0.95, y, DAVANT + 0.06); this.caixa(1.05, 0.06, 0.06, M.fusta, x + 0.95, y + 0.08, DAVANT + 0.06);
          const l = new THREE.PointLight('#ffb65c', 9, 5, 1.8); l.position.set(x + 0.95, y, DAVANT + 1.1); this.sala.add(l);
        }
        if (p.tipus === 'font') v.emissiveIntensity = 3; else if (p.tipus === 'raig') this.caps.push({ mat: v, lletra: f.lletra, lent: ar }); else this.llums.push({ mat: v, f, color: '#8dff9a' });
      } else if (p.tipus === 'reixa') {
        this.feReixa(m, f, reixesDe.get(f.lletra)!);
      }
    }
    this.feBarres(m); this.feTopalls(m); this.feTaulers(m);
    for (const p of this.portes) this.fePorta(p);
  }

  /** Una casella de reixa: barrots d'acer i, de cara, el muntant amb la franja de perill. A la punta hi ha les pues, i allà on s'amaga, la caixa del motor amb un llum. */
  private feReixa(m: Mon, f: { x: number; y: number; lletra: string }, quantes: number): void {
    const M = this.mats, x = f.x + 0.5, y = f.y + 0.5, g = new THREE.Group(), hi = (d: number) => m.reixes.some((q) => q.x === f.x && q.y === f.y + d && q.lletra === f.lletra);
    const amunt = [...Array(H)].some((_, k) => f.y + k < H && m.tiles[f.y + k][f.x] !== ''), s = amunt ? 1 : -1, L = FONS + DAVANT - 0.35, zm = (DAVANT - FONS) / 2 - 0.12;      // s: cap on s'amaga
    g.position.set(x, y, 0);
    for (let z = -FONS + 0.2; z < DAVANT - 0.2; z += 0.3) { const o = this.cilindre(0.045, 1, M.ferro, 0, 0, z, 'y', g); if (!hi(-s)) { const pua = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.17, 8), M.cantell); pua.position.set(0, -s * 0.405, z); pua.rotation.x = s > 0 ? Math.PI : 0; g.add(pua); o.scale.y = 0.82; o.position.y = s * 0.09; } }
    for (const q of [-0.25, 0.25]) this.caixa(0.15, 0.08, L, M.fosc, 0, q, zm, g);
    // El muntant: dues ales d'acer i, a dins, la franja; un collar amb reblons a cada junta
    const z = DAVANT - 0.16, peu = hi(-s) ? 0 : 0.1;
    for (const q of [-1, 1]) this.caixa(0.055, 1 - peu, 0.2, M.ferro, q * 0.125, (s * peu) / 2, z, g);
    this.caixa(0.2, 1 - peu, 0.1, this.franja(), 0, (s * peu) / 2, z + 0.02, g);
    for (const q of [-1, 1]) {
      if (q === -s && peu) continue;
      this.caixa(0.33, 0.07, 0.23, M.fosc, 0, q * 0.465, z, g);
      for (const k of [-0.11, 0.11]) this.cilindre(0.02, 0.03, M.cantell, k, q * 0.465, z + 0.12, 'z', g);
    }
    if (peu) {                                                        // el peu: una sabata que s'acaba en punta
      const forma = new THREE.Shape([[-0.17, 0.12], [0.17, 0.12], [0.17, 0.02], [0.05, -0.1], [-0.05, -0.1], [-0.17, 0.02]].map(([a, c]) => new THREE.Vector2(a, c * s)));
      const o = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.24, bevelEnabled: false }), M.cantell); o.position.set(0, -s * 0.39, z - 0.12); o.castShadow = true; g.add(o);
    }
    this.sala.add(g);
    // La caixa del motor, a la paret, si no hi ha res més en aquella casella
    let led: Std | undefined; const c = f.y + s;
    if (!hi(s) && m.tiles[c]?.[f.x] === '#' && !m.cables[c][f.x] && !m.fixes.some((q) => q.x === f.x && q.y === c)) {
      led = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ff5640', emissiveIntensity: 1 }); const yy = y + s * 0.72;
      this.caixa(0.56, 0.4, 0.14, M.ferro, x, yy, DAVANT + 0.04, this.sala, 0.04); this.caixa(0.4, 0.05, 0.03, M.negre, x, yy - s * 0.12, DAVANT + 0.12);
      this.caixa(0.24, 0.07, 0.04, led, x, yy + s * 0.06, DAVANT + 0.12).castShadow = false;
      for (const k of [-0.22, 0.22]) this.cilindre(0.022, 0.03, M.cantell, x + k, yy + s * 0.13, DAVANT + 0.12, 'z');
    }
    // Oberta, s'amaga a la paret; si la paret és més prima que la reixa, es plega com un telescopi per no sortir per l'altra banda
    let n = 1, gruix = 0; while (hi(s * n)) n++;
    for (let k = f.y + s * n; k >= 0 && k < H && m.tiles[k][f.x] !== ''; k += s) gruix++;
    const prima = f.y + s * (n + gruix) >= 0 && f.y + s * (n + gruix) < H && gruix < quantes;
    this.reixes.push({ o: g, lletra: f.lletra, x: f.x, y, puja: s * ((prima ? n : quantes) - 0.08), led, topa: false });
  }
  /** Si una reixa s'hauria de tancar i no pot, fins on baixa: una mica per sobre de qui hi ha a sota, o de qui hi podria haver dret damunt d'una caixa. */
  private finsOn(m: Mon, r: VistaReixa): number | null {
    if (r.puja <= 0) return null;                    // (les que s'amaguen avall es queden obertes, com sempre)
    const col = this.reixes.filter((q) => q.lletra === r.lletra && q.x === r.x), baix = Math.min(...col.map((q) => q.y)) - 0.5, dalt = Math.max(...col.map((q) => q.y)) + 0.5;
    let sostre = -Infinity;
    for (const c of m.cossos()) if (Math.abs(c.x - r.x - 0.5) < 0.5 + AMPLE / 2) { const y0 = m.mon(c.y, ALT); if (y0 < dalt && y0 + ALT > baix) sostre = Math.max(sostre, y0 + ALT); }
    for (const b of m.e.blocs) if (Math.abs(b.x - r.x) < 1) { const y0 = m.mon(b.y, 1); if (y0 < dalt && y0 + 1 > baix) sostre = Math.max(sostre, y0 + 1 + ALT); }
    return sostre === -Infinity ? null : Math.min(r.puja, Math.max(0, sostre + 0.15 - baix));
  }
  /** Franges de perill, negres i grogues, amb la pintura saltada. Es fa un cop i serveix per a totes les reixes. */
  private pintura: Std | null = null;
  private franja(): Std {
    if (this.pintura) return this.pintura;
    const c = document.createElement('canvas'); c.width = 64; c.height = 256; const q = c.getContext('2d')!, r = atzar(41);
    q.fillStyle = '#16181a'; q.fillRect(0, 0, 64, 256); q.fillStyle = '#c99226';
    for (let y = -128; y < 320; y += 128) { q.beginPath(); q.moveTo(0, y + 64); q.lineTo(64, y); q.lineTo(64, y + 64); q.lineTo(0, y + 128); q.fill(); }
    for (let i = 0; i < 90; i++) { const a = r() * 64, b = r() * 256, k = 1 + r() * r() * 9; q.globalAlpha = 0.25 + r() * 0.5; q.fillStyle = r() < 0.6 ? '#3a3128' : '#6f7272'; q.beginPath(); q.ellipse(a, b, k * 0.5, k, r() * 3, 0, 7); q.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return this.pintura = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0.25 });
  }
  /** El volant d'una comporta (s'ha d'aguantar: porta un contrapès que el torna) i la comporta de debò (una planxa que puja i ja no baixa). */
  private feComporta(m: Mon, f: { x: number; y: number; lletra: string }, tipus: 'volant' | 'comporta'): void {
    const M = this.mats, x = f.x + 0.5, y = f.y, v = new THREE.MeshStandardMaterial({ color: tipus === 'volant' ? '#d08a1e' : '#a8301f', roughness: 0.45, metalness: 0.3, emissive: tipus === 'volant' ? '#ff9a20' : '#ff4a20', emissiveIntensity: 0 }), g = new THREE.Group();
    const R = tipus === 'volant' ? 0.4 : 0.34; g.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 12, 36), v)); for (let i = 0; i < 3; i++) this.cilindre(0.026, R * 2, v, 0, 0, 0, 'x', g).rotation.z += (i * Math.PI) / 3; this.cilindre(0.09, 0.14, M.cantell, 0, 0, 0.03, 'z', g);
    if (tipus === 'volant') {                                         // un peu de ferro, l'eix cap al fons, i el contrapès que penja
      for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 1.5 + 0.5, b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), v); b.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.05); g.add(b); }
      g.position.set(x, y + 0.72, -0.62); this.caixa(0.2, 0.72, 0.2, M.ferro, x, y + 0.36, -0.86, this.sala, 0.03); this.caixa(0.5, 0.08, 0.5, M.groc, x, y + 0.04, -0.86); this.cilindre(0.06, 1.6, M.cantell, x, y + 0.72, -1.4, 'z');
      const pes = new THREE.Group(); this.caixa(0.03, 1.2, 0.03, M.cantell, 0, 0.6, 0, pes); this.caixa(0.3, 0.36, 0.2, M.groc, 0, -0.1, 0, pes, 0.03); pes.position.set(x + 0.5, y + 1.15, -1.5); this.sala.add(pes); this.contrapesos.push({ o: pes, y: y + 1.15, lletra: f.lletra });
    } else {
      const z = -FONS + 0.12, led = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ff3a26', emissiveIntensity: 2 }), negre = new THREE.MeshBasicMaterial({ color: '#020606' }), alt = m.tiles[f.y + 1]?.[f.x] === '' ? 1.75 : 0.95, ample = 1.3;
      const forat = new THREE.Mesh(new THREE.PlaneGeometry(ample, alt), negre); forat.position.set(x, y + alt / 2, z - 0.08); this.sala.add(forat);
      for (const s of [-1, 1]) this.caixa(0.14, alt + 0.16, 0.3, M.fosc, x + s * (ample / 2 + 0.05), y + alt / 2, z + 0.06); this.caixa(ample + 0.3, 0.14, 0.32, M.groc, x, y + alt + 0.04, z + 0.06);
      const planxa = new THREE.Group(); this.caixa(ample - 0.04, alt, 0.14, M.ferro, 0, alt / 2, 0, planxa); for (let k = 1; k < 4; k++) this.caixa(ample - 0.04, 0.07, 0.08, M.cantell, 0, (alt * k) / 4, 0.1, planxa); planxa.position.set(x, y, z + 0.04); this.sala.add(planxa);
      this.caixa(0.1, 0.07, 0.05, led, x + ample / 2 + 0.05, y + alt - 0.15, z + 0.24).castShadow = false; this.comportes.push({ o: planxa, y, puja: alt * 0.82, led, buida: (m.sala.peces[f.lletra] as { buida: string[] }).buida });
      g.position.set(x, y + 0.6, -0.7); this.cilindre(0.05, 1.4, M.cantell, x, y + 0.6, -1.4, 'z');
    }
    g.traverse((o) => { o.castShadow = true; }); this.sala.add(g); this.rodes.push({ o: g, lletra: f.lletra, mat: v, tipus, x, y: f.y + 0.5 });
  }
  /** On es pica al vidre: una rodona gastada de tant picar-hi, i a dins la clau de la Juana, que s'encén quan algú hi arriba. */
  private feTruca(m: Mon, f: { x: number; y: number; lletra: string }): void {
    const s = m.tiles[f.y]?.[f.x + 1] === '' ? -1 : 1, mat = new THREE.MeshStandardMaterial({ color: '#e9e2c8', roughness: 0.5, emissive: '#ffd58a', emissiveIntensity: 0, transparent: true, opacity: 0.75 });
    const o = new THREE.Group(), a = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 32), mat); o.add(a); o.rotation.y = Math.PI / 2; o.position.set(f.x + 0.5 + s * 0.94, f.y + 0.82, 0.1); this.sala.add(o);
    this.rodes.push({ o, lletra: f.lletra, mat, tipus: 'truca', x: f.x + 0.5, y: f.y + 0.5 });
    if (this.clauJuana) this.rodes.push({ ...this.clauJuana, lletra: f.lletra, tipus: 'roda', x: f.x + 0.5, y: f.y + 0.5 });
  }
  /** Una caixa de fusible: blava, com la Vet, i oberta. Plena, hi ha el tub; buida, dues pinces de coure i el forat negre. */
  private feCaixaFusible(f: { x: number; y: number }, i: number): void {
    const M = this.mats, g = new THREE.Group(), blau = new THREE.MeshStandardMaterial({ color: '#2d6ea8', roughness: 0.5, metalness: 0.25, emissive: '#123a5e', emissiveIntensity: 0.5 }), led = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#4aa8ff', emissiveIntensity: 0.1 });
    g.position.set(f.x + 0.5, f.y + 0.52, -0.8);
    this.caixa(0.52, 0.66, 0.06, M.negre, 0, 0, -0.08, g);
    for (const s of [-1, 1]) { this.caixa(0.06, 0.72, 0.24, blau, s * 0.27, 0, 0, g); this.caixa(0.6, 0.06, 0.24, blau, 0, s * 0.35, 0, g); this.caixa(0.15, 0.05, 0.12, M.coure, 0, s * 0.23, -0.02, g); for (const q of [-1, 1]) this.caixa(0.025, 0.1, 0.1, M.coure, q * 0.085, s * 0.2, 0.02, g); }
    this.caixa(0.05, 0.68, 0.36, blau, -0.36, 0, 0.16, g).rotation.y = -0.9;                          // la porta, oberta de bat a bat
    this.caixa(0.1, 0.045, 0.03, led, 0, 0.35, 0.125, g).castShadow = false;
    this.caixa(0.1, 0.1, 1.2, M.fosc, 0, 0, -0.7, g);
    const o = feFusible(0.075, 0.46); o.position.z = 0.03; g.add(o); this.sala.add(g);
    this.fusibles.push({ o, cos: (o.children[0] as THREE.Mesh).material as Std, led, f, i });
  }
  /** Les barres on es penja l'Iri: un tub llis amb cintes taronja, com el seu jersei, i prou separat del sostre per posar-hi les mans. */
  private feBarres(m: Mon): void {
    const M = this.mats, cinta = new THREE.MeshStandardMaterial({ color: '#e07a2c', roughness: 0.75, emissive: '#a8480c', emissiveIntensity: 0.4 }), hi = (x: number, y: number) => m.barres.some((b) => b.x === x && b.y === y);
    for (const b of m.barres) {
      if (hi(b.x - 1, b.y)) continue;
      let n = 1; while (hi(b.x + n, b.y)) n++;
      const y = b.y + BARRA, paret = [m.tiles[b.y][b.x - 1], m.tiles[b.y][b.x + n]].map((t) => t !== ''), x0 = b.x + (paret[0] ? 0 : 0.12), x1 = b.x + n - (paret[1] ? 0 : 0.12);
      this.cilindre(0.05, x1 - x0, M.cantell, (x0 + x1) / 2, y, ZB, 'x');
      paret.forEach((p, k) => { const x = k ? x1 : x0; if (p) this.cilindre(0.13, 0.06, M.fosc, x + (k ? -0.03 : 0.03), y, ZB, 'x'); else this.cilindre(0.068, 0.07, M.fosc, x, y, ZB, 'x'); });
      for (let k = 0; k < n; k++) for (const q of [0.32, 0.5, 0.68]) this.cilindre(0.057, 0.1, cinta, b.x + k + q, y, ZB, 'x').castShadow = false;
      // (els suports pengen del primer que troben a sobre, i van per darrere de les mans)
      const quants = Math.max(2, Math.round(n / 3) + 1);
      for (let k = 0; k < quants; k++) {
        const x = x0 + 0.18 + ((x1 - x0 - 0.36) * k) / (quants - 1); let t = b.y + 1; while (t < H && m.tiles[t][Math.floor(x)] === '') t++;
        this.caixa(0.06, t - y + 0.04, 0.06, M.fosc, x, (t + y) / 2 - 0.02, ZB - 0.3); this.caixa(0.06, 0.06, 0.34, M.fosc, x, y - 0.02, ZB - 0.15); this.caixa(0.24, 0.05, 0.24, M.fosc, x, t - 0.025, ZB - 0.3);
      }
    }
  }
  /** Els taulers dels pantògrafs: una tira de vidre quadriculat, com paper de plànol, que s'encén allà on es trepitja. Cada tauler té un color. */
  private feTaulers(m: Mon): void {
    const M = this.mats, es = (x: number, y: number) => (m.tiles[y]?.[x] && m.sala.peces[m.tiles[y][x]]?.tipus === 'tauler' ? m.tiles[y][x] : '');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const l = es(x, y); if (!l) continue;
      const mat = new THREE.MeshStandardMaterial({ color: '#0b1f2c', emissive: colorTauler(m, l), emissiveIntensity: 0.3, roughness: 0.25 }), z = (DAVANT - FONS) / 2 + 0.1, L = FONS + DAVANT - 0.5;
      const o = this.caixa(0.94, 0.05, L, mat, x + 0.5, y + 1.0, z); o.castShadow = false;
      for (const q of [-0.16, 0.16]) this.caixa(0.018, 0.056, L, M.negre, x + 0.5 + q, y + 1.0, z).castShadow = false;
      for (let k = 1; k < 9; k++) this.caixa(0.94, 0.056, 0.018, M.negre, x + 0.5, y + 1.0, z - L / 2 + (k * L) / 9).castShadow = false;
      const f = this.caixa(0.94, 0.13, 0.05, mat, x + 0.5, y + 0.9, DAVANT + 0.03); f.castShadow = false;                              // (el cantell, que és el que es veu de cara)
      this.caixa(0.03, 0.17, 0.07, M.fosc, x, y + 0.9, DAVANT + 0.03); if (!es(x + 1, y)) this.caixa(0.03, 0.17, 0.07, M.fosc, x + 1, y + 0.9, DAVANT + 0.03);
      this.taulers.push({ mat, x, y, k: 0 });
    }
  }
  /** La gàbia d'una casella que porta a sobre un bloc que es mou: barrots prims (s'ha de veure qui hi ha) i oberta per darrere, per on en surt. */
  private feGabia(g: THREE.Group): void {
    const M = this.mats, z = 0.62, barrot = (x: number, w: number) => this.cilindre(0.019, 0.9, M.cantell, x, 0.97, w, 'y', g);
    for (const x of [-0.3, -0.1, 0.1, 0.3]) barrot(x, z);
    for (const x of [-0.465, 0.465]) { for (const w of [-0.22, 0.2]) barrot(x, w); for (const w of [-z, z]) this.caixa(0.065, 0.96, 0.065, M.ferro, x, 0.97, w, g); }
    for (const y of [0.53, 1.445]) { this.caixa(0.995, 0.07, 0.075, M.ferro, 0, y, z, g); for (const x of [-0.465, 0.465]) this.caixa(0.065, 0.07, 2 * z, M.ferro, x, y, 0, g); }
    this.caixa(0.995, 0.05, 2 * z + 0.12, M.ferro, 0, 1.475, 0, g); this.caixa(0.995, 0.075, 0.03, M.groc, 0, 1.455, z + 0.065, g);
    const pany = this.caixa(0.15, 0.19, 0.06, M.groc, 0.2, 0.95, z + 0.03, g); pany.rotation.z = 0.06;                  // (un cadenat, per si algú ho dubtava)
    const nansa = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 6, 14, Math.PI), M.cantell); nansa.position.set(0.2, 1.045, z + 0.03); g.add(nansa);
  }
  /** El carro d'un pantògraf: la taula, el llum del color del tauler que copia i el braç que el porta, amb el carril a la paret. */
  private feCarro(m: Mon, k: number, i: number, g: THREE.Group): void {
    const M = this.mats, c = m.carros[k], q = c.parts.find((p) => p.i === i)!, cols = Object.keys(c.copia).map((l) => colorTauler(m, l)), hi = (dx: number, dy: number) => c.parts.some((p) => p.x === q.x + dx && p.y === q.y + dy);
    const llums = (this.carros[k] ??= { llums: cols.map((e) => new THREE.MeshStandardMaterial({ color: '#0b1f2c', emissive: e, emissiveIntensity: 1 })), mou: 0, topa: 0 }).llums;
    this.caixa(0.998, 0.14, 1.7, M.ferro, 0, 0.43, 0, g);
    llums.forEach((l, n) => { this.caixa(0.998 / llums.length - 0.04, 0.075, 0.04, l, (n + 0.5) / llums.length - 0.5, 0.44, 0.87, g).castShadow = false; });
    this.caixa(0.998, 0.09, 1.5, M.fosc, 0, 0.2, 0, g); this.caixa(0.998, 0.12, 0.12, M.fosc, 0, -0.43, 0.6, g);
    for (const s of [-1, 1]) if (!hi(s, 0)) this.caixa(0.09, 0.95, 0.1, M.ferro, s * 0.45, -0.03, 0.6, g);
    for (const s of [-1, 1]) { const t = this.caixa(0.05, 1.0, 0.05, M.cantell, 0, -0.1, 0.62, g); t.rotation.z = s * 0.95; }          // (les tisores del pantògraf)
    const pern = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 14), M.groc); pern.rotation.x = Math.PI / 2; pern.position.set(0, -0.1, 0.66); g.add(pern);
    this.caixa(0.16, 0.16, FONS - 0.5, M.fosc, 0, 0.1, -FONS / 2 - 0.3, g);
    // El carril: fins allà on el carro pot arribar
    const lliure = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H && m.tiles[y][x] === '', abast = (dx: number, dy: number) => { let n = 0; while (c.parts.every((p) => lliure(p.x + dx * (n + 1), p.y + dy * (n + 1)))) n++; return n; };
    const eixos = Object.values(c.copia), z = -FONS + 0.12, carril = (x0: number, x1: number, y0: number, y1: number) => { this.caixa(x1 - x0 + 0.12, y1 - y0 + 0.12, 0.1, M.cantell, (x0 + x1) / 2, (y0 + y1) / 2, z); };
    if (eixos.some((v) => v[0]) && eixos.some((v) => v[1])) {                          // de costat i amunt: un carril a cada passadís on pot entrar
      const vist = new Set([`${q.x},${q.y}`]), cua = [[q.x, q.y]];
      for (const [x, y] of cua) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (!lliure(x + dx, y + dy)) continue; if (dx + dy > 0) carril(x + 0.5, x + dx + 0.5, y + 0.6, y + dy + 0.6); if (!vist.has(`${x + dx},${y + dy}`)) { vist.add(`${x + dx},${y + dy}`); cua.push([x + dx, y + dy]); } }
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#bfe9ff').multiplyScalar(1.5), fog: false }); this.fil = { cells: [[q.x, q.y]], trams: [], mat };
    } else if (eixos[0][0]) { if (!hi(-1, 0)) { const n = c.parts.length; carril(q.x + 0.1 - abast(-1, 0), q.x + n - 0.1 + abast(1, 0), q.y + 0.6, q.y + 0.6); } }
    else if (!hi(-1, 0) || !hi(1, 0)) carril(q.x + 0.5, q.x + 0.5, q.y + 0.1 - abast(0, -1), q.y + 0.9 + abast(0, 1));
  }
  /** Un carro ha fet un pas, o ha topat i no l'ha pogut fer. */
  haCopiat(k: number, be: boolean): void { const c = this.carros[k]; if (be) c.mou = 1; else c.topa = 1; }
  private mouPantografs(m: Mon, dt: number): void {
    const e = m.e, peus = m.cossos().filter((o) => o.tauler >= 0).map((o) => [o.tauler, Math.floor(o.y + 1e-4) - 1]);
    for (const t of this.taulers) { const on = peus.some(([x, y]) => x === t.x && y === t.y); t.k += ((on ? 1 : 0) - t.k) * (1 - Math.exp(-dt * (on ? 22 : 3.2))); t.mat.emissiveIntensity = 0.3 + t.k * 1.9; }
    for (const c of this.carros) { c.mou = Math.max(0, c.mou - dt * 2.2); c.topa = Math.max(0, c.topa - dt * 2.6); for (const l of c.llums) l.emissiveIntensity = c.topa > 0 ? (Math.sin(this.t * 45) > 0 ? 0.1 : 2.6) : 0.45 + c.mou * 2; }
    // El que va en totes direccions deixa un fil allà on ha passat, i el recull si torna enrere
    const f = this.fil; if (!f) return;
    const k = m.carros.findIndex((c) => Object.values(c.copia).some((v) => v[0]) && Object.values(c.copia).some((v) => v[1])), b = e.blocs[m.carros[k].parts[0].i], x = Math.round(b.x), y = Math.round(b.y), [ux, uy] = f.cells[f.cells.length - 1];
    if (x === ux && y === uy) return;
    const vell = f.cells.findIndex(([a, c]) => a === x && c === y);
    if (vell >= 0) { f.cells.length = vell + 1; for (const o of f.trams.splice(vell)) this.sala.remove(o); return; }
    if (Math.abs(x - ux) + Math.abs(y - uy) !== 1) return;
    f.cells.push([x, y]); const o = this.caixa(x === ux ? 0.07 : 1.07, y === uy ? 0.07 : 1.07, 0.03, f.mat, (x + ux) / 2 + 0.5, (y + uy) / 2 + 0.6, -FONS + 0.2); o.castShadow = false; f.trams.push(o);
  }
  /** Les plataformes que van soles: a cada punta, un topall amb un llum. El de la punta on s'espera fa pampallugues, més de pressa com menys falta. */
  private feTopalls(m: Mon): void {
    const M = this.mats;
    for (const l of new Set(m.plataformes.filter((p) => p.sola).map((p) => p.lletra))) {
      const k = m.plataformes.findIndex((p) => p.lletra === l), tots = m.plataformes.filter((p) => p.lletra === l), p = tots[0], a = p.llarg * (p.dx || p.dy), xs = tots.map((q) => q.x);
      for (const s of [-1, 1]) {
        const mat = new THREE.MeshStandardMaterial({ color: '#1a1206', emissive: '#ffb13d', emissiveIntensity: 0.1 }), g = new THREE.Group(), final = s === Math.sign(a);
        if (p.dx) { const x = s < 0 ? Math.min(...xs, ...xs.map((q) => q + a)) : Math.max(...xs, ...xs.map((q) => q + a)) + 1; g.position.set(x - s * 0.04, p.y - 0.02, 0.83); }
        else g.position.set(p.x + 0.5, s < 0 ? Math.min(p.y, p.y + a) + 0.1 : Math.max(p.y, p.y + a) + 0.9, -0.9);
        this.caixa(0.16, 0.26, 0.14, M.groc, 0, 0, 0, g, 0.02); const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), mat); b.position.set(0, p.dx ? 0.18 : 0, p.dx ? 0 : 0.1); g.add(b);
        this.sala.add(g); this.topalls.push({ mat, k, final });
      }
    }
  }

  /** Les sortides, i la porta per on ha entrat cadascuna. Si comencen de costat, han entrat per la mateixa. */
  private onSonLesPortes(m: Mon): Porta[] {
    const alt = (x: number, y: number) => altPorta(m, x, y);
    const ss = m.sortides.map(([x, y]) => ({ x: x + 0.5, y, alt: alt(x, y), surt: true })), es: Porta[] = [];
    for (const c of m.cossos()) { const q = es.find((p) => p.y === c.y && Math.abs(p.x - c.x) < 1.2); if (q) q.x = (q.x + c.x) / 2; else es.push({ x: c.x, y: c.y, alt: alt(c.x, c.y), surt: false }); }
    return [...ss, ...es];
  }

  /** Una porta, amb el passadís que hi ha darrere. La de sortida és oberta i amb llum; la d'entrada, tancada i a les fosques. */
  private fePorta(p: Porta): void {
    const M = this.mats, { x: X, y, alt, surt } = p, Z = -FONS;
    for (const s of [-1, 1]) { this.caixa(0.2, alt + 0.25, 0.16, M.ferro, X + s * 0.55, y + (alt + 0.25) / 2, Z + 0.06); this.caixa(0.1, alt + 0.09, 0.3, M.fosc, X + s * 0.5, y + (alt + 0.09) / 2, Z + 0.2); }
    this.caixa(1.3, 0.25, 0.16, M.ferro, X, y + alt + 0.125, Z + 0.06); this.caixa(1.14, 0.12, 0.34, M.fosc, X, y + alt + 0.06, Z + 0.2);
    // El passadís: el fons, els costats, el terra i el sostre, més foscos com més endavant
    const pla = (w: number, h: number, color: string, k: number, x: number, yy: number, z: number, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false })); o.position.set(x, yy, z); o.rotation.set(rx, ry, 0); this.sala.add(o); };
    const c = surt ? '#e9a85a' : '#1a2224', q = Math.PI / 2, zm = Z - PASSADIS / 2, ym = y + alt / 2;
    pla(MIG * 2, alt, c, 0.8, X, ym, Z - PASSADIS); for (const s of [-1, 1]) pla(PASSADIS, alt, c, 0.5, X + s * MIG, ym, zm, 0, -s * q);
    pla(MIG * 2, PASSADIS, c, 0.62, X, y, zm, -q); pla(MIG * 2, PASSADIS, c, 0.4, X, y + alt, zm, q);
    if (surt) {
      const v = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#8dff9a', emissiveIntensity: 2.5 }); this.caixa(0.34, 0.07, 0.05, v, X, y + alt + 0.06, Z + 0.39);
      const l = new THREE.PointLight('#ffb65c', 11, 6.5, 1.7); l.position.set(X, y + 0.8, -1.5); this.sala.add(l); p.llum = l;
      const terra = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), new THREE.MeshBasicMaterial({ color: '#ffb65c', transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false })); terra.rotation.x = -Math.PI / 2; terra.position.set(X, y + 0.012, -1.45); this.sala.add(terra);
    } else for (const s of [-1, 1]) {                                // dues fulles de ferro, que s'obren cap al passadís
      const f = new THREE.Group(); f.position.set(X + s * MIG, y, Z + 0.03); this.sala.add(f);
      this.caixa(MIG - 0.008, alt - 0.01, 0.05, M.ferro, -s * MIG / 2, alt / 2, 0, f);
      for (const k of [0.14, 0.5, 0.86]) this.caixa(MIG - 0.05, 0.05, 0.03, M.fosc, -s * MIG / 2, alt * k, 0.035, f);
      this.caixa(0.03, 0.2, 0.05, M.cantell, -s * (MIG - 0.07), alt * 0.5, 0.06, f); this.fulles.push({ o: f, s, p });
    }
  }

  /** El senyal de sortida, al tall de davant: hi és quan el pis de sobre tapa la porta, i la fletxa diu cap on és. */
  private feSenyal(x: number, y: number, cap: number): void {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const q = cv.getContext('2d')!; q.fillStyle = '#0c5a34'; q.fillRect(0, 0, 256, 128); q.strokeStyle = q.fillStyle = '#b6ffce'; q.lineWidth = 7; q.strokeRect(9, 9, 238, 110);
    q.lineWidth = 12; q.lineCap = q.lineJoin = 'round'; const tira = (...p: number[][]) => { q.beginPath(); p.forEach(([a, b]) => q.lineTo(a, b)); q.stroke(); };
    q.beginPath(); q.arc(92, 34, 10, 0, 7); q.fill(); tira([84, 54], [74, 78], [90, 88], [84, 106]); tira([74, 78], [60, 96], [42, 96]); tira([84, 56], [102, 66], [114, 56]); tira([82, 54], [62, 56], [54, 70]);      // algú que corre
    q.save(); q.translate(184, 62); q.rotate((-cap * Math.PI) / 2); tira([0, -32], [0, 32]); tira([-26, 8], [0, 34], [26, 8]); q.restore();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.caixa(0.92, 0.48, 0.1, this.mats.fosc, x, y, DAVANT + 0.05, this.sala, 0.03);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.42), new THREE.MeshBasicMaterial({ map: t, fog: false })); o.position.set(x, y, DAVANT + 0.105); this.sala.add(o);
  }

  /** Les posa darrere de la porta d'entrada, a punt de sortir-ne: ho fan quan es crida `creua()`. */
  aLaPorta(m: Mon): void { this.disposa(m, false); }
  /** Creuen la porta: la de sortida, o la d'entrada si abans s'ha cridat `aLaPorta`. Acaba quan ja es pot seguir. */
  creua(m: Mon): Promise<void> { if (!this.passa) this.disposa(m, true); const p = this.passa!; p.corre = true; return new Promise((ok) => { p.ok = ok; }); }
  /** Deixa córrer l'animació d'entrar, si n'hi ha cap a mig fer. */
  jaHiSon(m: Mon): void { const p = this.passa; if (!p) return; this.passa = null; this.posades(m); p.ok(); }
  get creuant(): boolean { return !!this.passa; }
  private disposa(m: Mon, endins: boolean): void {
    const qui = new Map<string, { porta: Porta; x0: number; tarda: number }>(), vistes = new Set<Porta>();
    for (const c of m.cossos()) { const y = m.mon(c.y, 1), porta = this.portes.filter((p) => p.surt === endins).sort((a, b) => Math.hypot(a.x - c.x, (a.y - y) * 3) - Math.hypot(b.x - c.x, (b.y - y) * 3))[0]; qui.set(c.qui, { porta, x0: c.x, tarda: vistes.has(porta) ? TORN : 0 }); vistes.add(porta); }
    this.passa = { endins, t: 0, corre: false, ok: () => {}, qui }; if (!endins) this.posades(m);
  }
  /** On és ara mateix qui creua una porta: x, z (cap al fons, negatiu) i quina part de l'animació ha fet. */
  private onEs(qui: string): { x: number; z: number; dx: number; dz: number } | null {
    const q = this.passa?.qui.get(qui); if (!q) return null;
    const { endins, t } = this.passa!, L = FONS + PASSADIS - 0.35, d = Math.min(L, Math.max(0, t - q.tarda - (endins ? 0.06 : 0.16)) * PAS);
    // (de costat només s'hi mou entre la porta i el lloc on es juga, mai dins del passadís)
    const z = endins ? -d : d - L, k = THREE.MathUtils.smoothstep(-z, 0.15, FONS - 0.5), mou = d > 0 && d < L, X = q.porta.x - q.x0;
    const u = THREE.MathUtils.clamp((-z - 0.15) / (FONS - 0.65), 0, 1), pend = (6 * u * (1 - u) * X) / (FONS - 0.65);
    return { x: q.x0 + X * k, z, dx: mou ? (endins ? pend : -pend) : 0, dz: endins ? -1 : 1 };
  }
  private posades(m: Mon): void { this.elles.forEach((q) => { const c = m.cossos().find((o) => o.qui === q.jo.qui)!; q.jo.teletransporta(this.estatDe(m, c)); }); }

  munta(m: Mon, num: number): void {
    this.ara = m;
    this.blocsAbans = [];
    const fixos = new Set<THREE.Material>([...Object.values(this.mats), ...Object.values(this.encesos), ...[...this.pells.values()].flatMap((p) => Object.values(p))]);
    this.sala.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); for (const x of [o.material].flat() as THREE.Material[]) if (!fixos.has(x)) { (x as Std).map?.image instanceof HTMLCanvasElement && (x as Std).map!.dispose(); x.dispose(); } } });
    this.sala.clear();
    this.escena.add(this.crit); this.blocs = []; this.aigues = []; this.rodes = []; this.activadors = []; this.plaques = []; this.llums = []; this.reixes = []; this.cables = []; this.caps = []; this.raigs = []; this.cadenes = []; this.penjats = []; this.gotes = []; this.bombetes = []; this.agulles = []; this.herbes = []; this.fulles = []; this.fusibles = []; this.topalls = []; this.taulers = []; this.carros = []; this.fil = null; this.canonades = []; this.passa = null; this.on = null; this.portes = this.onSonLesPortes(m);
    this.murs(m); this.vidres(m); this.fons(m, num); this.clauJuana = null; this.contrapesos = []; this.comportes = []; if (m.sala.casa) this.feCasa(m.sala.casa); this.peces(m); this.feCanonades(m); this.cablejat(m); m.e.blocs.forEach((b, i) => this.feBloc(b, i, m));
    for (const q of senyals(m)) if (q.on) this.feSenyal(...q.on); for (const p of Object.values(this.persones)) p.realca(this.amb.realca ?? 0);
    this.ajunta(); this.davant.munta(m, this.sala, this.amb.boira);
    if (this.juana) this.escena.remove(this.juana.p.grup); this.juana = null;
    if (m.sala.casa) { const p = this.persones.juana!, c = m.sala.casa, x = c.x0 + (c.x1 - c.x0) * 0.46 + 2.2; this.escena.add(p.grup); p.grup.visible = true; p.trepitja = p.sona = p.calla = () => {}; this.juana = { p, x, meta: x, casa: c, volta: 4, feina: 0, tapa: this.feFacana(c), vista: false }; p.teletransporta(this.gestJuana()); }
    for (const b of m.sala.basses) {
      const g = new THREE.BoxGeometry(b.x1 - b.x0 - 0.01, 1, FONS + DAVANT - 0.03); g.translate(0, 0.5, 0);
      const u = { t: { value: 0 }, nivell: { value: 0 }, fons: { value: 0 }, mou: { value: 0 } };
      const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: AIGUA_V, fragmentShader: AIGUA_F, transparent: true, depthWrite: false })); o.position.set((b.x0 + b.x1) / 2, 0, (DAVANT - FONS) / 2); o.renderOrder = 3; this.sala.add(o);
      this.aigues.push({ m: o, u });
    }
    for (let i = 0; i < 10; i++) {
      const fa = (op: number) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); o.visible = false; o.renderOrder = 4; this.sala.add(o); return o; };
      this.raigs.push({ nucli: fa(0.95), halo: fa(0.2) });
    }
    for (const q of this.elles) this.escena.remove(q.suport);
    this.elles = m.cossos().map((c) => { const suport = new THREE.Group(), jo = this.persones[c.qui]!; jo.grup.visible = true; suport.add(jo.grup); this.escena.add(suport); return { jo, suport, fons: m.e.penja ? ZB : 0, bloc: -1, sota: -1, vy: 0, baixa: 0, resta: 0, aparta: 0 }; });
    this.capgirada = 0; this.gest = 0; this.toca = null; this.marca.k = m.e.altra ? 2.5 : 0; for (const b of this.bufs) b.k = 1;
    this.posades(m); this.tria();
    this.darrera = null;
  }

  /** La façana de la casa, que la tapa fins que algú arriba al vidre: de fora només es veu que hi ha llum. */
  private feFacana(c: NonNullable<Mon['sala']['casa']>): (Std | THREE.MeshBasicMaterial)[] {
    const w = c.x1 - c.x0, z = DAVANT + 0.05, guix = this.guix.clone(), fusta = this.mats.fusta.clone(), vidre = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc064').multiplyScalar(1.25), fog: false }), g = new THREE.PlaneGeometry(w, 3), u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, (c.x0 + u.getX(i) * w) * 0.2, (c.y + u.getY(i) * 3) * 0.2); guix.color.multiplyScalar(0.55);
    const p = new THREE.Mesh(g, guix); p.position.set(c.x0 + w / 2, c.y + 1.5, z); p.receiveShadow = true; this.sala.add(p);
    for (const k of [0.22, 0.5, 0.78]) {
      const x = c.x0 + w * k, y = c.y + 1.55, q = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.15), vidre); q.position.set(x, y, z + 0.01); this.sala.add(q);
      for (const s of [-1, 1]) { this.caixa(0.1, 1.3, 0.1, fusta, x + s * 0.48, y, z + 0.04); this.caixa(1.06, 0.1, 0.1, fusta, x, y + s * 0.6, z + 0.04); this.caixa(0.46, 1.2, 0.05, fusta, x + s * 0.78, y, z + 0.05); }
      this.caixa(0.05, 1.15, 0.05, fusta, x, y, z + 0.03); this.caixa(0.9, 0.05, 0.05, fusta, x, y + 0.12, z + 0.03);
    }
    const ms = [guix, fusta, vidre]; for (const m of ms) m.transparent = true; return ms;
  }
  private gestJuana(): Parameters<Persona['anima']>[0] { const j = this.juana!, d = j.meta - j.x; return { prepara: false, espera: true, pes: 1, puja: null, x: j.x, y: j.casa.y, z: 0, rumb: null, cara: Math.abs(d) > 0.02 ? (d > 0 ? 1 : -1) : -1, terra: true, vy: 0, empeny: false, vora: null, girat: false, mal: '', mira: null, toca: j.feina > 0 && Math.abs(d) < 0.1 ? [j.casa.x0 + 1.25, j.casa.y + 0.95 + Math.sin(this.t * 7) * 0.08] : null }; }
  /** Han picat al vidre. */
  hanPicat(): void { if (this.juana) { this.juana.feina = 0.8; this.juana.vista = true; } }
  /** La Juana va amunt i avall de la casa, i quan hi ha algú al vidre s'hi acosta. */
  private mouJuana(m: Mon, dt: number): void {
    const j = this.juana; if (!j) return; const e = m.e, c = j.casa, aprop = Math.abs(e.x - c.x0) < 2.6 && e.y > c.y - 0.8 && e.y < c.y + 1.3; j.volta -= dt;
    if (aprop) j.meta = c.x0 + 0.02; else if (j.volta < 0) { j.volta = 5 + Math.random() * 6; j.meta = c.x0 + 2 + Math.random() * (c.x1 - c.x0 - 4); }
    if (aprop) j.vista = true; const op = j.tapa[0].opacity; if (op > 0.001 || !j.vista) for (const q of j.tapa) { q.opacity = Math.max(0, Math.min(1, op + (j.vista ? -dt * 0.9 : dt))); q.visible = q.opacity > 0.01; }
    if (j.feina > 0) { j.feina = m.aiguaQuieta() ? j.feina - dt : Math.max(j.feina, 0.3); j.meta = c.x0 + 1.15; }      // (li han picat: va a la clau i la gira)
    const d = j.meta - j.x, v = Math.min(j.feina > 0 ? 3.2 : aprop ? 1.5 : 0.9, Math.abs(d) * 3 + 0.2) * dt; j.x = Math.abs(d) <= v ? j.meta : j.x + Math.sign(d) * v; j.p.anima(this.gestJuana(), dt); j.p.grup.position.z = -0.15;
  }

  /** Les peces quietes del mateix material es fonen en una sola malla: moltes menys crides a la gràfica. */
  private ombres: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  /** L'ombra de sota: de cadascuna i de cada caixa, al terra que té a sota. A l'aire, diu on caurà. */
  private ombreja(m: Mon): void {
    const e = m.e, coses = [...this.elles.map((q) => { const c = m.cossos().find((o) => o.qui === q.jo.qui)!; return { x: c.x + q.jo.despl + q.aparta, y: c.y, w: 0.78, d: 0.62, z: q.suport.position.z, jo: -1, o: c.penja ? 0.45 : 0.8 }; }), ...e.blocs.map((b, i) => ({ x: b.x + 0.5, y: b.y, w: 1.3, d: 1.65, z: 0, jo: i, o: b.material === 'plat' ? 0 : 0.6 }))];
    while (this.ombres.length < coses.length) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.taca, color: '#000', transparent: true, depthWrite: false, fog: false })); o.renderOrder = 2; this.escena.add(o); this.ombres.push(o); }
    this.ombres.forEach((o, n) => {
      const c = coses[n]; o.visible = !!c && c.o > 0 && !this.passa; if (!o.visible) return;
      let t = 0; for (let y = Math.floor(c.y + 0.05) - 1; y >= 0; y--) if (m.massis(Math.floor(c.x), y)) { t = y + 1; break; }
      e.blocs.forEach((b, i) => { if (i !== c.jo && c.x > b.x && c.x < b.x + 1 && b.y + 1 <= c.y + 0.1) t = Math.max(t, b.y + 1); });
      const alt = Math.max(0, c.y - t), k = 1 + Math.min(0.5, alt * 0.12); o.position.set(c.x, m.mon(t, 0) + (e.girat ? -0.022 : 0.022), c.z); o.rotation.x = e.girat ? Math.PI / 2 : -Math.PI / 2; o.scale.set(c.w * k, c.d * k, 1); o.material.opacity = c.o * Math.max(0.3, 1 - alt * 0.22);
    });
  }
  private ajunta(): void {
    const fixos = new Set<THREE.Material>(Object.values(this.mats)), grups = new Map<string, THREE.Mesh[]>(), mobils = new Set<THREE.Object3D>(this.cadenes.map((c) => c.m));
    for (const o of [...this.sala.children]) if (o instanceof THREE.Mesh && fixos.has(o.material as THREE.Material) && !mobils.has(o)) {
      if (!o.visible) { this.sala.remove(o); o.geometry.dispose(); continue; }
      const k = `${(o.material as THREE.Material).uuid}|${o.castShadow}|${!!o.geometry.attributes.color}`; grups.set(k, [...(grups.get(k) ?? []), o]);
    }
    for (const os of grups.values()) {
      if (os.length < 2) continue;
      const gs = os.map((o) => { o.updateMatrix(); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n); g.clearGroups(); return g; });
      const junt = new THREE.Mesh(mergeGeometries(gs), os[0].material); junt.castShadow = os[0].castShadow; junt.receiveShadow = true;
      for (const o of os) { this.sala.remove(o); o.geometry.dispose(); } for (const g of gs) g.dispose(); this.sala.add(junt);
    }
  }

  /** Si és quieta a tocar del buit: de quin costat és i a quina distància té el cantell (negativa: el centre del cos ja és a fora). */
  private voraDe(m: Mon, e: Cos): Gest['vora'] {
    if (!e.terra || e.ajupida || e.vx || e.empeny || e.puja || e.prepara || e.duu >= 0 || m.e.mal) return null;
    const hiHa = (x: number) => m.massis(Math.floor(x), Math.floor(e.y - 0.5)) || m.e.blocs.some((b) => x >= b.x && x <= b.x + 1 && Math.abs(b.y + 1 - e.y) < 0.2);
    for (const s of [1, -1] as const) {
      if (hiHa(e.x + s * 0.14) || hiHa(e.x + s * 0.25) || !hiHa(e.x - s * 0.24) || m.massis(Math.floor(e.x + s * 0.4), Math.floor(e.y + 0.3))) continue;
      let d = 0.14; while (d > -0.25 && !hiHa(e.x + s * d)) d -= 0.01;
      return { s, d };
    }
    return null;
  }
  private blocsAbans: number[] = [];      // on era cada bloc (x) a la imatge d'abans: qui va sobre una plataforma no camina
  /** Té un buit al davant? (agenollada, li dona la mà a qui hi ha a baix) */
  private aLaVora(m: Mon, e: Cos): boolean { const c = Math.floor(e.x) + e.cara, y = Math.floor(e.y + 0.01); return !m.massis(c, y) && !m.massis(c, y - 1) && !m.e.blocs.some((b) => Math.abs(b.x - c) < 0.5 && Math.abs(b.y + 1 - e.y) < 0.3); }
  /** Enfilant-se amb l'altra agenollada a dalt, a la vora: s'agafen de la mà i la de dalt l'estira. Per a totes dues, on són les mans
   *  (k: quant s'hi agafen; estira: quant tira enrere la de dalt; tira: és la de dalt). */
  private agafa(m: Mon, e: Cos): Gest['agafa'] {
    const o = m.cossos().find((q) => q !== e && q.qui !== 'juana'), [puja, dalt] = e.puja ? [e, o] : [o, e];
    const p = puja?.puja; if (!p || !dalt?.ajupida || p.xm !== undefined) return undefined;
    const b = p.bloc >= 0 ? m.e.blocs[p.bloc] : null, x1 = p.x1 + (b?.x ?? 0), y1 = p.y1 + (b?.y ?? 0), dir = x1 > p.x0 ? 1 : -1;
    if (y1 - p.y0 < 1.35 || Math.abs(dalt.y - y1) > 0.12 || Math.abs(dalt.x - x1) > 1.2) return undefined;
    const ent = THREE.MathUtils.smoothstep, k = ent(p.k, 0, 0.1) * (1 - ent(p.k, 0.7, 0.9));
    const ap = e === dalt ? 0 : this.elles.find((q) => q.jo.qui === dalt.qui)?.aparta ?? 0;      // (on són les mans de la de dalt, que recula)
    return { x: x1 - dir * 0.36 + ap, y: THREE.MathUtils.clamp(puja!.y + 1.02, y1 + 0.02, y1 + 0.42), k, estira: ent(p.k, 0.3, 0.7) * k, tira: e === dalt };
  }
  private estatDe(m: Mon, e: Cos) {
    const jo = e === m.e, ma = jo ? m.aMa() : null, p = e.puja, b = p && p.bloc >= 0 ? m.e.blocs[p.bloc] : null, dir = p ? (p.x1 + (b?.x ?? 0) > p.x0 ? 1 : -1) : 1;
    let mira: [number, number] | null = ma ? [ma.x + 0.5, ma.y + 0.6] : null;
    if (!mira) { const r = [...this.rodes, ...this.activadors].filter((q) => Math.abs(q.x - e.x) < 3 && Math.abs(q.y - e.y) < 2.5)[0]; if (r) mira = [r.x, r.y]; }
    const creua = this.onEs(e.qui), s = m.e.girat ? -1 : 1;
    if (creua) return { prepara: false, espera: false, pes: 1, puja: null, x: creua.x, y: e.y, z: creua.z * s, rumb: Math.atan2(creua.dx, creua.dz * s), cara: e.cara, terra: true, vy: 0, fusible: e.fusible, empeny: false, vora: null, girat: m.e.girat, mal: '' as const, mira: null, toca: null };
    return {
      z: 0, rumb: null, prepara: e.prepara > 0, espera: !jo, pes: e.duu >= 0 ? MATERIALS[m.e.blocs[e.duu].material].pes : 1,
      puja: p && { k: p.k, x: p.x1 + (b?.x ?? 0) - dir * 0.29, y: p.y1 + (b?.y ?? 0), alt: p.y1 + (b?.y ?? 0) - p.y0 },
      duta: e.sobre >= 0 ? m.e.blocs[e.sobre].x - (this.blocsAbans[e.sobre] ?? m.e.blocs[e.sobre].x) : 0,
      x: e.x, y: e.y, cara: e.cara, terra: e.terra, vy: e.vy, ajupida: e.ajupida ? (this.aLaVora(m, e) ? 'ma' as const : 'escala' as const) : undefined, penja: e.penja ? MANS : 0, fusible: e.fusible, empeny: e.empeny > 0.04 && e.terra, vora: this.voraDe(m, e), girat: m.e.girat, mal: m.e.mal, mira, toca: e.aguanta ? this.mansVolant(m, e) : jo && this.gest > 0 ? this.toca : null, ambdues: e.aguanta, agafa: this.agafa(m, e) };
  }
  private mansVolant(m: Mon, e: Cos): [number, number] | null { const v = m.volant(e); return v && [v.x + 0.5 + e.cara * 0.1, v.y + 0.75 + Math.sin(this.t * 2.2) * 0.03]; }
  /** Quant pot baixar una caixa que sura abans de tocar el que té a sota; 0 si no sura. */
  private aire(m: Mon, i: number): number {
    const bs = m.e.blocs, b = bs[i], n = m.aigua(b.x + 0.5, b.y);
    if (!MATERIALS[b.material].sura || b.desti !== null || n === null || n <= b.y + 0.1) return 0;
    let terra = 0; for (let y = Math.floor(b.y + 1e-4) - 1; y >= 0; y--) if (m.massis(b.x, y)) { terra = y + 1; break; }
    for (const c of bs) if (c !== b && c.y < b.y && Math.abs(c.x - b.x) < 0.99) terra = Math.max(terra, c.y + 1);
    return b.y - terra > 0.02 ? b.y - terra : 0;
  }
  /** Les caixes que suren cedeixen amb qui hi va a sobre, com una molla a l'aigua; i qui hi va a sobre, amb elles. */
  private cedeixen(m: Mon, dt: number): void {
    const bs = m.e.blocs, pes = bs.map(() => 0), tomba = bs.map(() => 0), aires = bs.map((_, i) => this.aire(m, i));
    const sota = this.elles.map((q) => {
      const c = m.cossos().find((o) => o.qui === q.jo.qui)!, p = c.puja;
      if (p) { const k = THREE.MathUtils.smoothstep(p.k, 0.1, 0.7); if (p.bloc >= 0) { pes[p.bloc] += k; tomba[p.bloc] += k * THREE.MathUtils.clamp(c.x - bs[p.bloc].x - 0.5, -0.5, 0.5); } q.bloc = -1; q.vy = 0; return { i: p.bloc, x: c.x, k }; }
      // (entre dues caixes, compta la que té sota el mig del cos)
      const mig = c.terra ? bs.findIndex((b) => c.x >= b.x && c.x < b.x + 1 && Math.abs(b.y + 1 - c.y) < 0.05) : -1, i = !c.terra ? -1 : mig >= 0 ? mig : c.sobre;
      if (i >= 0) {
        const x = THREE.MathUtils.clamp(c.x - bs[i].x - 0.5, -0.5, 0.5); pes[i]++; tomba[i] += x;
        if (i !== q.bloc) { const cop = Math.min(1.3, 0.2 + Math.max(0, -q.vy) * 0.2); this.blocs[i].sura.vy -= cop; this.blocs[i].sura.va -= cop * x; }
      } else if (q.bloc >= 0 && c.vy > 2) this.blocs[q.bloc].sura.vy -= 0.5;      // (en saltar, l'empeny avall)
      q.bloc = i; q.vy = c.vy; return { i, x: c.x, k: 1 };
    });
    bs.forEach((b, i) => {
      const s = this.blocs[i].sura, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, aire = aires[i];
      if (!aire) { s.y *= Math.exp(-dt * 14); s.a = this.blocs[i].o.rotation.z * (m.e.girat ? -1 : 1); s.vy = s.va = 0; return; }   // (si cau a l'aigua tombada, s'hi redreça)
      // (encaixada entre parets o amb una altra caixa al costat, no es pot inclinar tant)
      const y = Math.floor(b.y + 0.5), just = [-1, 1].some((d) => m.massis(Math.round(b.x) + d, y) || bs.some((c) => Math.abs(c.x - b.x - d) < 0.1 && Math.abs(c.y - b.y) < 0.9));
      const max = just ? TOMBA_MAX * 0.6 : TOMBA_MAX, A = THREE.MathUtils.clamp(-tomba[i] * TOMBA, -max, max), Y = -CEDEIX * Math.min(1.5, pes[i]);
      for (let q = 0; q < n; q++) {
        s.vy += ((Y - s.y) * 60 - s.vy * 3.6) * h; s.y += s.vy * h; if (s.y < -aire) { s.y = -aire; s.vy = 0; }
        s.va += ((A - s.a) * 75 - s.va * 4) * h; s.a += s.va * h; if (Math.abs(s.a) > max * 1.3) { s.a = Math.sign(s.a) * max * 1.3; s.va = 0; }
      }
    });
    this.elles.forEach((q, j) => {
      const { i, x, k } = sota[j]; let ara = 0;
      if (i >= 0) { const o = this.moviment(i, aires[i] > 0); ara = k * (o.y + THREE.MathUtils.clamp(x - bs[i].x - 0.5, -0.5, 0.5) * (aires[i] ? Math.sin(o.a) : 0)); }
      // (si canvia de lloc, hi passa de seguida però sense cap salt; si no, hi va enganxada)
      if (q.sota !== i) { q.resta = q.baixa - ara; q.sota = i; } else q.resta *= Math.exp(-dt * 24);
      q.baixa = ara + q.resta;
    });
  }
  /** On es dibuixa una caixa respecte d'on és: el que cedeix i, si sura, el vaivé de l'aigua. */
  private moviment(i: number, sura: boolean): { y: number; a: number } {
    const s = this.blocs[i].sura; return { y: s.y + (sura ? Math.sin(this.t * 2 + i) * 0.015 : 0), a: s.a + (sura ? Math.sin(this.t * 1.4 + i) * 0.014 : 0) };
  }
  /** Ha fet anar una roda o una palanca: la mà hi va. */
  haTocat(x: number, y: number): void { this.gest = 0.45; this.toca = [x + 0.5, y + 0.55]; }
  /** Ara es porta l'altra. */
  haCanviat(): void { encenMarca(this.marca); }
  /** Una mica de pols a terra: `quant`, de 0 a 1. */
  polseguera(x: number, y: number, quant: number, ample = 0.5): void {
    for (let i = 0; i < Math.ceil(2 + quant * 5); i++) {
      const b = this.bufs.find((q) => q.k >= 1); if (!b) return; const s = Math.random() < 0.5 ? -1 : 1;
      b.k = 0; b.dura = 0.5 + Math.random() * 0.5; b.mida = 0.16 + quant * 0.3; b.op = 0.05 + quant * 0.17; b.vx = s * (0.3 + Math.random() * 0.9) * (0.4 + quant); b.vy = 0.1 + Math.random() * 0.35 * quant; b.o.visible = true; b.o.position.set(x + s * ample * Math.random(), y + 0.06, 0.2 + Math.random() * 0.5); (b.o.material as THREE.SpriteMaterial).opacity = 0;
    }
  }
  cop(q: number): void { this.sacseja = Math.max(this.sacseja, q); }

  pinta(m: Mon, dt: number): void {
    this.pase.scene = this.escena; this.pase.camera = this.cam;
    const e = m.e; this.t += dt; this.gest = Math.max(0, this.gest - dt);
    const corrent = m.corrent(), raigs = m.raigs(corrent), actives = m.actives(corrent, raigs);
    this.cedeixen(m, dt); const avall = e.girat ? -1 : 1;
    e.blocs.forEach((b, i) => {
      const { o, coure } = this.blocs[i], sura = this.aire(m, i) > 0, mou = this.moviment(i, sura);
      o.position.set(b.x + 0.5, m.mon(b.y, 1) + 0.5 + avall * mou.y, 0);
      // (passat el cantell, la caixa es tomba una mica abans de caure; i en arrencar, s'inclina)
      const s = Math.sign(b.vx), mig = b.desti !== null ? 1 - Math.abs(b.desti - b.x) : 0, buit = b.desti !== null && b.material !== 'plat' && !m.massis(b.desti, Math.floor(b.y - 0.5)) && !e.blocs.some((c) => c !== b && Math.abs(c.x - b.desti!) < 0.5 && Math.abs(c.y + 1 - b.y) < 0.3);
      const tomba = buit ? -s * Math.max(0, mig - 0.5) * 0.2 : b.desti !== null ? -s * 0.012 * Math.min(1, Math.abs(b.vx)) + Math.sin(this.t * 37 + i) * 0.003 : 0;
      if (sura) o.rotation.z = avall * mou.a; else o.rotation.z += (tomba - o.rotation.z) * Math.min(1, dt * (b.vy < -1 ? 5 : 16));
      o.position.y -= Math.abs(o.rotation.z) * (buit ? 0.35 : 0);
      if (coure) { const viu = b.desti === null && corrent.has(Math.round(m.mon(b.y, 1)) * W + Math.round(b.x)); coure.emissiveIntensity = viu ? 0.5 + Math.random() * 0.12 : 0; }
    });
    for (const c of this.cadenes) { const b = e.blocs[c.i], y0 = b.y + 0.9, y1 = H - 0.5; c.m.position.set(b.x + 0.5 + c.m.userData.s * 0.42, (y0 + y1) / 2, -0.95); c.m.scale.y = y1 - y0; }
    m.sala.basses.forEach((_, i) => {
      const fons = m.terraDe(i);
      const { m: o, u } = this.aigues[i], alt = e.nivells[i] - fons; o.visible = alt > 0.02; o.position.y = fons; o.scale.y = Math.max(0.01, alt);
      u.t.value = this.t; u.nivell.value = e.nivells[i]; u.fons.value = fons; u.mou.value += ((m.aiguaQuieta() ? 0 : 1) - u.mou.value) * Math.min(1, dt * 3);
    });
    if (!m.aiguaQuieta()) this.gir += dt * 4.5;
    const ma = m.aMa(), quiet = !!ma && m.llesta(ma), suau = 1 - Math.exp(-dt * 10);
    for (const r of this.rodes) {
      const p = m.sala.peces[r.lletra], prop = ma && quiet && ma.x + 0.5 === r.x && ma.y + 0.5 === r.y;
      if (r.tipus === 'roda') { const tap = p.tipus === 'roda' && p.tap, buit = tap && p.mou.every((id) => { const i = m.sala.basses.findIndex((b) => b.id === id); return e.fases[i] === m.sala.basses[i].nivells.length - 1; }); if (buit) r.mat.color.set('#4b5053'); else if (tap) r.mat.color.set('#2f86a0');      // (un tap que ja no té res a buidar es veu gris)
        r.o.rotation.z = -this.gir; r.mat.emissive.set(tap ? '#20b4ff' : '#ff4a20'); r.mat.emissiveIntensity = prop ? 0.5 + Math.sin(this.t * 5) * 0.25 : 0; }
      else if (r.tipus === 'truca') r.mat.emissiveIntensity = prop ? 1.4 + Math.sin(this.t * 5) * 0.8 : 0;
      else if (r.tipus === 'volant') { const on = m.aguantat(r.lletra); r.o.rotation.z += ((on ? -2.6 : 0) - r.o.rotation.z) * (1 - Math.exp(-dt * (on ? 3 : 6))); r.mat.emissiveIntensity = on ? 0.55 : prop ? 0.4 + Math.sin(this.t * 5) * 0.25 : 0; }
      else if (p.tipus === 'comporta') { const on = p.buida.every((id) => e.buidades.includes(id)); r.o.rotation.z += ((on ? -7 : 0) - r.o.rotation.z) * (1 - Math.exp(-dt * 2)); r.mat.emissiveIntensity = prop ? 0.5 + Math.sin(this.t * 5) * 0.25 : 0; }
      else if (p.tipus === 'clau') { r.o.rotation.z += ((e.claus.includes(r.lletra) ? Math.PI / 2 : 0) - r.o.rotation.z) * suau; r.mat.emissiveIntensity = prop ? 0.35 + Math.sin(this.t * 5) * 0.2 : 0; }
      else if (p.tipus === 'palanca') { const on = p.gravetat ? e.girat : p.mou ? e.mogudes.includes(p.mou[0]) : e.apagats.includes(p.commuta![0]); r.o.rotation.z += ((on ? -0.65 : 0.65) - r.o.rotation.z) * suau; r.mat.emissiveIntensity = prop ? 3 + Math.sin(this.t * 5) * 1.6 : 1.1; }
    }
    for (const ac of this.activadors) animaActivador(ac, e.girat ? Math.PI : 0, !!ma && quiet && ma.x + 0.5 === ac.x && ma.y + 0.5 === ac.y, this.t, dt);
    this.canonades.forEach((c, i) => { const l = [...new Set(m.comandaments.filter((f) => m.sala.peces[f.lletra].tipus === 'clau').map((f) => f.lletra))][i], on = e.claus.includes(l); c.emissiveIntensity += ((on ? (m.aiguaQuieta() ? 0.16 : 0.6 + Math.sin(this.t * 9) * 0.2) : 0) - c.emissiveIntensity) * suau; });
    for (const c of this.contrapesos) c.o.position.y += (c.y + (m.aguantat(c.lletra) ? 0.75 : 0) - c.o.position.y) * (1 - Math.exp(-dt * 3.5));
    for (const c of this.comportes) { const on = c.buida.every((id) => e.buidades.includes(id)); c.o.position.y += (c.y + (on ? c.puja : 0) - c.o.position.y) * (1 - Math.exp(-dt * 1.8)); c.led.emissive.set(on ? '#8dff9a' : '#ff3a26'); }
    this.mouJuana(m, dt); this.mouPantografs(m, dt);
    { const j = e.juana, f = this.crit, v = j && j.meta !== null ? 1 : 0; if (j && v) f.position.set(j.meta!, m.mon(j.y, 0) + 0.03, 0); f.material.opacity += (v * 0.8 - f.material.opacity) * (1 - Math.exp(-dt * 8)); f.visible = !!j && f.material.opacity > 0.02; f.scale.setScalar(1 + Math.sin(this.t * 6) * 0.08); }
    for (const q of this.fusibles) {
      const ple = e.fusibles[q.i], viu = corrent.has(q.f.y * W + q.f.x), prop = !!ma && quiet && ma.x === q.f.x && ma.y === q.f.y; q.o.visible = ple;
      q.cos.emissiveIntensity = (viu ? 2.1 + Math.sin(this.t * 23) * 0.15 : 0.5) + (prop ? 0.8 + Math.sin(this.t * 5) * 0.7 : 0); q.led.emissiveIntensity = prop ? 3 + Math.sin(this.t * 5) * 2 : viu ? 2.4 : 0.08;
    }
    for (const q of this.topalls) {
      const p = m.plataformes[q.k], va = !p.motors.length || p.motors.some((f) => corrent.has(f.y * W + f.x)), final = e.mogudes.includes(p.lletra), mou = e.avanc[q.k] !== (final ? p.llarg : 0), falta = p.sola! - e.rellotge[q.k];
      q.mat.emissiveIntensity = mou ? (q.final === final ? 3.4 : 0.15) : q.final !== final || !va ? 0.1 : Math.sin(this.t * 1.5 + (falta < 1 ? this.t * 16 : this.t * 5)) > 0 ? 3.4 : 0.4;
    }
    for (const p of this.plaques) p.o.position.y += (p.y - (actives.has(p.f as never) ? 0.055 * p.signe : 0) - p.o.position.y) * suau;
    for (const l of this.llums) { const on = actives.has(l.f as never); l.mat.emissive.set(on ? l.color : '#ff5640'); l.mat.emissiveIntensity = on ? 3 : 0.9; }
    const tocades = new Set<string>();
    for (const r of this.reixes) {
      const oberta = e.obertes.includes(r.lletra), fins = oberta && m.encallades.has(r.lletra) ? this.finsOn(m, r) : null, y = r.y + (oberta ? fins ?? r.puja : 0), o = r.o.position;
      if (fins === null) { o.y += (y - o.y) * (1 - Math.exp(-dt * 6)); r.topa = false; }
      else if (o.y > y) { o.y = Math.max(y, o.y - dt * 5); if (o.y === y && !r.topa) { r.topa = true; if (!tocades.has(r.lletra + r.x)) { tocades.add(r.lletra + r.x); this.sona('reixa', r.x + 0.5); this.cop(0.35); } } }      // (baixa de cop i hi topa)
      else o.y += (y - o.y) * (1 - Math.exp(-dt * 10));
      if (r.led) { const on = e.obertes.includes(r.lletra); r.led.emissive.set(on ? '#8dff9a' : '#ff5640'); r.led.emissiveIntensity = on ? 3 : 1.3; } }
    const encesos = new Set<number>(); for (const c of this.cables) { const on = corrent.has(c.k); c.m.material = on ? this.encesos.cableOn : this.encesos.cableOff; if (on) encesos.add(c.k); }
    this.halos(this.enlluerna + (THREE.MathUtils.clamp((encesos.size - 6) / 18, 0, 1) - this.enlluerna) * (1 - Math.exp(-dt * 8)));
    this.encesos.cableOn.emissiveIntensity = 2.2 + Math.sin(this.t * 23) * 0.25;
    let k = 0; const vius = new Set(m.fixes.filter((f) => { const p = m.sala.peces[f.lletra]; return p.tipus === 'raig' && !e.apagats.includes(f.lletra) && (!p.corrent || corrent.has(f.y * W + f.x)); }).map((f) => f.lletra));
    for (const c of this.caps) c.mat.emissiveIntensity = vius.has(c.lletra) ? 4 : 0.05;
    for (const r of raigs) for (const s of r.trams) {
      const q = this.raigs[k++]; if (!q) break;
      const l = Math.hypot(s.x1 - s.x0, s.y1 - s.y0), cam = r.mena === 'camera';
      for (const [o, g] of [[q.nucli, cam ? 0.035 : 0.06], [q.halo, cam ? 0.8 : 0.32]] as const) {
        o.visible = l > 0.02; o.position.set((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, 0); o.rotation.z = Math.atan2(s.y1 - s.y0, s.x1 - s.x0); o.scale.set(l, g, 1);
        (o.material as THREE.MeshBasicMaterial).color.set(cam ? '#ff3a26' : '#ffe3a0').multiplyScalar(o === q.nucli ? (cam ? 1.3 : 2.2) : 1);
      }
      (q.halo.material as THREE.MeshBasicMaterial).opacity = cam ? 0.15 + Math.sin(this.t * 3) * 0.025 : 0.22;
    }
    for (; k < this.raigs.length; k++) this.raigs[k].nucli.visible = this.raigs[k].halo.visible = false;
    for (const g of this.gotes) {                                    // cau, i allà on toca (el bassal, o l'aigua si n'hi ha) fa una ona
      const q = (this.t * 0.45 + g.f) % 1, n = m.aigua(g.x, g.y1), moll = n !== null && n > g.y1 + 0.03, y = moll ? Math.min(n, g.y0) : g.y1, k = (q - 0.455) / 0.3;
      g.o.position.y = g.y0 - (g.y0 - y) * Math.min(1, q * 2.2) ** 2; g.o.visible = q < 0.455; g.bassal.visible = !moll;
      g.ona.visible = k > 0 && k < 1; g.ona.position.y = y + 0.014; g.ona.scale.setScalar(Math.max(0.01, g.ona.userData.r * (moll ? 1.7 : 1) * (0.15 + 0.85 * k))); g.ona.material.opacity = 0.5 * (1 - k) ** 1.5;
    }
    for (const p of this.penjats) p.o.rotation.z = Math.sin(this.t * 0.9 + p.f) * 0.05;
    for (const b of this.bufs) { if (b.k >= 1) { b.o.visible = false; continue; } b.k += dt / b.dura; b.vx *= 1 - dt * 3; b.o.position.x += b.vx * dt; b.o.position.y += b.vy * dt; b.o.scale.setScalar(b.mida * (0.5 + b.k * 1.6)); b.o.material.opacity = b.op * Math.sin(Math.min(1, b.k) ** 0.6 * Math.PI); }
    animaMarca(this.marca, !!e.altra && !this.passa, e.x + this.persones[e.qui]!.despl, m.mon(e.y, 0.9) + 0.45, 0, e.girat ? -1 : 1, 0.1, this.t, dt);
    for (const h of this.herbes) h.o.rotation.z = Math.sin(this.t * 0.7 + h.f) * 0.035 + Math.sin(this.t * 1.9 + h.f * 2) * 0.012;
    this.agulles.forEach((a, i) => { a.rotation.z = a.userData.z + Math.sin(this.t * 1.3 + i) * 0.12 + (m.quiet() ? 0 : Math.sin(this.t * 31 + i) * 0.16); });
    this.vida.pinta(this.t, dt);
    const passa = this.passa; if (passa?.corre) passa.t += dt;
    if (passa?.endins) for (const p of this.portes) if (p.llum) p.llum.intensity = 11 * Math.min(1, ...[...passa.qui].filter(([, q]) => q.porta === p).map(([n]) => 0.06 + (Math.abs(this.onEs(n)!.z + 1.5) / 1.5) ** 2));   // (que no l'enlluerni quan hi passa per sota)
    for (const f of this.fulles) {                                   // s'obren de seguida, i es tanquen quan la darrera ja és a fora
      const hi = passa && !passa.endins ? [...passa.qui].filter(([, q]) => q.porta === f.p).map(([n]) => this.onEs(n)!.z) : [], obert = passa?.corre && hi.length && Math.min(...hi) < -FONS + 0.75;
      f.o.rotation.y += ((obert ? f.s * 1.45 : 0) - f.o.rotation.y) * (1 - Math.exp(-dt * (obert ? 16 : 11)));
    }
    // La jugadora: el grup de suport és qui la posa cap per avall
    this.capgirada += ((e.girat ? 1 : 0) - this.capgirada) * (1 - Math.exp(-dt * 7));
    for (const q of this.elles) {
      const { jo, suport, baixa } = q;
      const c = m.cossos().find((o) => o.qui === jo.qui)!, mig = 0.45, g = this.estatDe(m, c);
      q.fons += ((c.penja ? ZB : 0) - q.fons) * (1 - Math.exp(-dt * (c.penja ? 18 : 9)));     // (la barra és una mica endins: s'hi acosta en agafar-s'hi)
      const o = m.cossos().find((q2) => q2 !== c && q2.qui !== 'juana'), dx = o ? Math.abs(o.x - c.x) : 9;
      const aparta = c.ajupida && o && Math.abs(o.y - c.y) < 1.3 && dx < 0.9 && this.aLaVora(m, c) ? -c.cara * Math.min(m.massis(Math.floor(c.x - c.cara * 1.0), Math.floor(c.y + 0.3)) ? 0.25 : 0.6, 0.9 - dx) : 0;      // (si té paret al darrere, poc)
      q.aparta += (aparta - q.aparta) * (1 - Math.exp(-dt * 6));
      jo.anima(g, dt);
      jo.grup.position.set(0, -mig, 0); suport.position.set(g.x + jo.despl + q.aparta, m.mon(c.y, 0.9) + mig + avall * baixa, m.e.girat ? -g.z : g.z + q.fons); suport.rotation.x = this.capgirada * Math.PI;
    }
    this.blocsAbans = m.e.blocs.map((b) => b.x);
    if (passa?.corre) {
      const on = [...passa.qui.keys()].map((n) => this.onEs(n)!.z);
      if (passa.endins ? on.every((z) => z < -FONS + 0.3) : on.every((z) => z > -0.001)) { if (!passa.endins) this.passa = null; passa.ok(); }
    }
    // (girada sobre l'eix x, l'esquerra i la dreta no canvien; només s'ha de mirar del revés endavant i enrere)
    const p = this.pols.geometry.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, (p.getX(i) + dt * 0.05 * Math.sin(i) + W) % W); p.setY(i, (p.getY(i) - dt * (0.04 + (i % 5) * 0.01) * (1 - 2 * this.capgirada) + H) % H); } p.needsUpdate = true;
    // La càmera respira una mica i segueix a poc a poc. No es gira mai: es mou l'ull, i el tall de davant es queda on és (vegeu src/camera.ts)
    this.sacseja = Math.max(0, this.sacseja - dt * 1.6); const s = this.sacseja * this.sacseja * 0.12 * moviment(), meta = ull(onEs(m), e.x, m.mon(e.y, 0.9));
    this.on ??= meta; this.on.forEach((v, i) => { this.on![i] = v + (meta[i] - v) * (1 - Math.exp(-dt * 2.2)); });
    const { w, h, d, ox, oy } = this.marc, cx = W / 2 + ox + (Math.random() - 0.5) * s, cy = H / 2 + oy + (Math.random() - 0.5) * s, ux = this.on[0] + Math.sin(this.t * 0.23) * 0.12, uy = this.on[1] + Math.sin(this.t * 0.31) * 0.06, n = this.cam.near / d;
    this.cam.position.set(ux, uy, this.d); this.cam.rotation.set(0, 0, 0);
    this.cam.projectionMatrix.makePerspective((cx - w / 2 - ux) * n, (cx + w / 2 - ux) * n, (cy + h / 2 - uy) * n, (cy - h / 2 - uy) * n, this.cam.near, this.cam.far, this.cam.coordinateSystem); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    this.davant.pinta(this.t); this.ombreja(m);
    if (this.lupa) { this.cam.updateProjectionMatrix(); this.cam.position.set(e.x, m.mon(e.y, 0.9) + 0.75, this.lupa); this.cam.lookAt(e.x, m.mon(e.y, 0.9) + 0.55, 0); }
    this.mal += ((e.mal ? 1 : 0) - this.mal) * (1 - Math.exp(-dt * 9)); this.grau.uniforms.t.value = this.t % 10; this.grau.uniforms.mal.value = this.mal;
    this.dibuixa(dt);
  }
}

/** Al mòbil: l'enquadrament de la sala m, tan a prop com es pugui (en píxels per casella), sense que els botons, el nom de la sala ni les
 *  vores de la pantalla (la càmera del mòbil, les cantonades) tapin cap casella que no sigui paret massissa. Si la gravetat es pot girar,
 *  també val per a la sala capgirada. Tan centrada com es pugui. */
function enquadra(m: Mon, w: number, h: number): { w: number; h: number; d: number; ox: number; oy: number } | null {
  const M = 4;                                       // (un marge, en píxels)
  const tapen = [...document.querySelectorAll('#tactil button, #dalt button')].map((b) => b.getBoundingClientRect()).filter((b) => b.width);
  const nom = document.createRange(); nom.selectNodeContents(document.getElementById('nom')!); const rn = nom.getBoundingClientRect(); if (rn.width) tapen.push(rn);
  const sg = document.getElementById('segur')!.getBoundingClientRect(), x0 = sg.left + M, x1 = (sg.width ? sg.right : w) - M, y0 = sg.top + M, y1 = (sg.height ? sg.bottom : h) - M;
  const gira = Object.values(m.sala.peces).some((p) => p.tipus === 'palanca' && p.gravetat);
  const cs: [number, number][] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.tiles[y][x] !== '#') { cs.push([x, y]); if (gira) cs.push([x, H - 1 - y]); }
  if (!cs.length) return null;
  const bx0 = Math.min(...cs.map((c) => c[0])), bx1 = Math.max(...cs.map((c) => c[0])) + 1, by0 = Math.min(...cs.map((c) => c[1])), by1 = Math.max(...cs.map((c) => c[1])) + 1;
  /** On ha de començar el tros que es veu (L: l'esquerra, T: dalt, en caselles) perquè a k píxels per casella no es tapi res; o null. */
  const prova = (k: number): [number, number] | null => {
    const fw = w / k, fh = h / k;
    const Lmin = bx1 - x1 / k, Lmax = bx0 - x0 / k, Tmin = by1 + y0 / k, Tmax = by0 + y1 / k;
    if (Lmin > Lmax || Tmin > Tmax) return null;
    const ordena = (a: number, b: number, mig: number) => { const c = Math.min(b, Math.max(a, mig)), v = [c]; for (let i = 1; i < 400; i++) { const p = c - i * 0.05, q = c + i * 0.05; if (p < a && q > b) break; if (p >= a) v.push(p); if (q <= b) v.push(q); } return v; };
    const Ls = ordena(Lmin, Lmax, (W - fw) / 2), Ts = ordena(Tmin, Tmax, (H + fh) / 2);      // (primer, la sala centrada)
    for (const T of Ts) for (const L of Ls) {
      if (cs.every(([x, y]) => { const a = (x - L) * k, b = (T - y - 1) * k; return !tapen.some((r) => a < r.right + M && a + k > r.left - M && b < r.bottom + M && b + k > r.top - M); })) return [L, T];
    }
    return null;
  };
  let lo = 0, hi = Math.min((x1 - x0) / (bx1 - bx0), (y1 - y0) / (by1 - by0)), on: [number, number] | null = null;
  for (let i = 0; i < 14; i++) { const k = (lo + hi) / 2, p = prova(k); if (p) { lo = k; on = p; } else hi = k; }
  if (!on) return null;
  const fw = w / lo, fh = h / lo;
  return { w: fw, h: fh, d: quadre(16 / 9).d, ox: on[0] + fw / 2 - W / 2, oy: on[1] - fh / 2 - H / 2 };
}
