/**
 * L'Iri i la Vet: el model és a public/models i els moviments es calculen aquí, sense animacions gravades. Així els peus
 * toquen on toca (el pas va amb el que avança de debò), les mans van a la caixa o a la palanca, i la trena penja.
 * Quan fa una estona que no fa res, fa una de les seves (GESTOS): l'Iri xiula, es toca la trena, s'estira, guaita; la Vet es
 * posa bé les ulleres, llança la clau anglesa, taloneja, es frega el clatell. I totes dues mouen el coll i creuen els braços.
 * Si l'espera és llarga, s'asseuen una estona, s'aixequen, fan uns quants gestos dretes i tornen a seure.
 * Unitats del cos: alçada 1 (ESCALA el porta a les caselles). Al model, +Z és endavant i +Y amunt.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ESCALA = 0.93;
export interface Gest {
  x: number; y: number; z: number; cara: 1 | -1; terra: boolean; vy: number; empeny: boolean; girat: boolean;
  mal: '' | 'aigua' | 'caiguda' | 'vista'; mira: [number, number] | null; toca: [number, number] | null;
  ambdues?: boolean;                                                // hi té totes dues mans (un volant)
  prepara: boolean; pes: number;                                    // s'ajup per saltar; quant pesa el que empeny
  puja: { k: number; x: number; y: number; alt: number } | null;    // enfilant-se: quina part, la vora on s'agafa i quant puja
  vora: { s: 1 | -1; d: number } | null;                            // quieta a tocar del buit: de quin costat és, i on té el cantell
  rumb: number | null;                                              // si creua una porta, cap on va (0, cap a qui juga; π, cap al fons)
  duta?: number;                                                    // quant l'ha moguda de costat el que trepitja: això no ho ha caminat
  neda?: number;                                                    // a l'aigua: 0, s'hi aguanta dreta; 1, avança estirada (el cos sencer, el tomba qui ho dibuixa)
  sostre?: boolean;                                                 // té el sostre arran del cap: cap gest amb els braços enlaire
  espera: boolean;                                                  // és la que s'espera: fa gestos més sovint
  penja?: number;                                                   // penjada d'una barra: a quina alçada la té, des dels peus
  escala?: number;                                                  // pujant una escala de mà: on té els peus, en esglaons (un cada quart de casella; un enter, arran d'un). Ho fa servir l'Orbital Aqua
  ajupida?: 'escala' | 'ma';                                        // agenollada: fa d'esglaó, o allarga la mà cap avall
  fusible?: boolean;                                                // en porta un a la mà
  actua?: Posat | null;                                             // en una escena: el posat que li toca, o cap (null); així no fa cap gest a l'atzar
  agafa?: { x: number; y: number; k: number; estira: number; tira: boolean };   // enfilant-se amb ajuda: on s'agafen les mans; la de dalt tira enrere
}
type Bra = [endavant: number, plega: number, obre: number, endins?: number];
export interface Posat { E?: Bra; D?: Bra; cap?: [amunt: number, gir: number, tomba?: number]; tronc?: [number, number]; puntes?: number; taloneja?: number; seu?: number; peus?: [esquerre: number, dret: number]; boca?: number; clau?: number; trena?: number }
interface Gestet { dura: number; so?: string; fa: (s: number, u: number, dura: number) => Posat }
const { sin, cos, PI, abs, max, min } = Math;
const MALUCS: Bra = [-0.5, 1.75, 0.62, 1.15], BUTXACA: Bra = [-0.12, 0.42, 0.2, 0.5];
/** De 0 a 1, suau, entre els instants a i b. */
const entre = (s: number, a: number, b: number) => THREE.MathUtils.smoothstep(s, a, b);
const barreja = (a: Bra, b: Bra, k: number): Bra => [0, 1, 2, 3].map((i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * k) as Bra;
/** Asseguda: s'ajup i, ja a terra, estira una cama i després l'altra; per aixecar-se les recull i puja amb el cos endavant. `dura` canvia cada cop. */
const SEU: Gestet = { dura: 20, fa: (s, _u, dura) => {
  const q = dura - s, seu = min(entre(s, 0, 1.1), entre(q, 0.4, 1.6)), peu = (t: number) => min(entre(s, 0.4 + t, 0.95 + t), entre(q, 0.75 + t, 1.3 + t));
  const peus: [number, number] = [peu(0.25), peu(0)], a = (peus[0] + peus[1]) / 2, esforc = sin(PI * seu) * 0.5 + (seu - a) * 0.3;
  const braE = barreja([0.75 * seu, 0.16 + 0.4 * seu, 0.1, 0.2 * seu], [0.72, 0.72, 0.1, 0.6], a), braD = barreja([0.7 * seu, 0.16 + 0.45 * seu, 0.1, 0.2 * seu], [0.66, 0.8, 0.1, 0.6], a);
  return { seu, peus, E: braE, D: braD, tronc: [-esforc, 0], cap: [(sin(s * 0.35) * 0.12 - 0.05) * a, sin(s * 0.22) * 0.7 * a] };
} };
/** El cap fa la volta cap a una banda i després cap a l'altra. */
const voltaCap = (s: number, u: number): [number, number, number] => { const k = min(entre(u, 0, 0.12), entre(1 - u, 0, 0.12)), a = sin(PI * u) * 2.2 * PI; return [-0.1 - 0.34 * Math.cos(a) * k, sin(s * 0.9) * 0.12 * k, sin(a) * 0.42 * k]; };
const CREUA_E: Bra = [0.42, 1.62, 0.04, 1.25], CREUA_D: Bra = [0.62, 1.5, 0.04, 1.25];
/** Els gestos de cadascuna: `s`, segons que fa que dura; `u`, quina part (0..1). */
const GESTOS: Record<string, Record<string, Gestet>> = {
  iri: {
    xiula: { dura: 7.4, so: 'xiula', fa: (s) => ({ E: MALUCS, D: MALUCS, cap: [0.16, 0.25 + sin(s * 1.6) * 0.18, sin(s * 3.1) * 0.06], boca: 1, taloneja: max(0, sin(s * 6.5)) * 0.5 }) },
    trena: { dura: 4.6, fa: (s) => ({ D: [0.72 + sin(s * 5) * 0.06, 2.1 + sin(s * 5 + 1) * 0.1, 0.12, 0.45], E: [0.5 + sin(s * 5 + 2) * 0.05, 1.8, 0.08, 0.8], cap: [-0.34, 0.5, 0.18], trena: 1 }) },
    estira: { dura: 3.6, fa: (s, u) => { const k = sin(PI * min(1, u * 1.15)); return { E: [0.4 + 2.55 * k, 0.5 - 0.2 * k, 0.1 + 0.16 * k], D: [0.4 + 2.5 * k, 0.55 - 0.2 * k, 0.1 + 0.16 * k], cap: [0.45 * k, 0], tronc: [0.22 * k, sin(s * 1.8) * 0.1 * k], puntes: k }; } },
    guaita: { dura: 4.2, fa: (s) => ({ D: [1.95, 2.0, 0.3, 0.75], E: BUTXACA, cap: [0.05, sin(s * 1.5) * 1.1], tronc: [-0.12, 0] }) },
    coll: { dura: 5.2, fa: (s, u) => ({ E: MALUCS, D: MALUCS, cap: voltaCap(s, u) }) },
    creua: { dura: 8.5, fa: (s) => ({ E: CREUA_E, D: CREUA_D, cap: [0.04, sin(s * 0.8) * 0.6, 0.1], taloneja: s > 2 && s < 6.5 ? max(0, sin(s * 8)) * 0.45 : 0 }) },
  },
  vet: {
    ulleres: { dura: 3.4, fa: (s) => { const t = sin(s * 9) * 0.07 * (s < 2.4 ? 1 : 0); return { E: [2.0 + t, 2.05, 0.02, 0.3], D: [2.0 - t, 2.05, 0.02, 0.3], cap: [-0.1 + t * 0.6, 0.1, t] }; } },
    clau: { dura: 5.4, so: 'clau', fa: (s) => { const v = (s % 1.35) / 1.35, puja = v < 0.12 ? sin((v / 0.12) * PI) * 0.22 : v > 0.8 ? -sin(((v - 0.8) / 0.2) * PI) * 0.14 : 0; return { D: [0.42 + puja, 1.35 + puja, 0.1, 0.15], E: BUTXACA, clau: v < 0.12 || v > 0.82 ? 0.001 : (v - 0.12) / 0.7, cap: [v > 0.12 && v < 0.8 ? 0.1 + sin(((v - 0.12) / 0.7) * PI) * 0.25 : -0.12, 0.15] }; } },
    taloneja: { dura: 7.6, so: 'taralleja', fa: (s) => ({ E: BUTXACA, D: BUTXACA, puntes: max(0, sin(s * 2.6)) * 0.55, tronc: [sin(s * 2.6) * -0.05, 0], cap: [0.12, sin(s * 0.9) * 0.5, sin(s * 2.6) * 0.07], boca: 0.35 }) },
    clatell: { dura: 4, fa: (s) => ({ D: [2.35, 2.35, 0.5, 0.2], E: MALUCS, cap: [-0.28 + sin(s * 2.4) * 0.16, cos2(s), sin(s * 2.4) * 0.22], tronc: [0.06, 0] }) },
    estira: { dura: 4.4, fa: (_s, u) => { const k = sin(PI * u), amunt = entre(u, 0.3, 0.6); return { E: [0.3 + 1.2 * k + 1.3 * k * amunt, 0.5 - 0.35 * k, 0.06 + 0.1 * amunt, 0.2 * k], D: [0.3 + 1.2 * k + 1.35 * k * amunt, 0.5 - 0.35 * k, 0.06 + 0.1 * amunt, 0.2 * k], cap: [k * (-0.3 + 0.65 * amunt), 0], tronc: [k * (-0.2 + 0.38 * amunt), 0], puntes: k * amunt * 0.6 }; } },
    coll: { dura: 5.8, fa: (s, u) => ({ E: BUTXACA, D: BUTXACA, cap: voltaCap(s, u) }) },
    creua: { dura: 9.5, fa: (s) => ({ E: CREUA_D, D: CREUA_E, cap: [-0.08 + sin(s * 0.7) * 0.12, 0.15 + sin(s * 0.5) * 0.5, -0.08], tronc: [0.06, 0] }) },
  },
};
/** Els gestos que passen per sobre del cap. */
const AMUNT = new Set(['estira', 'clau', 'guaita', 'clatell']);
GESTOS.juana = { ulleres: GESTOS.vet.ulleres, clatell: GESTOS.vet.clatell, coll: GESTOS.iri.coll, creua: GESTOS.iri.creua, guaita: GESTOS.iri.guaita };
function cos2(s: number): number { return Math.cos(s * 2.4) * 0.35; }
type Os = { os: THREE.Bone; repos: THREE.Quaternion; pare: THREE.Quaternion; inv: THREE.Quaternion };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const X1 = new THREE.Vector3(), D = new THREE.Quaternion(), T = new THREE.Quaternion();
const ESGLAO = 0.25;                                               // (a l'escala de mà, d'un esglaó a l'altre)
const MALUC = 0.49, TURMELL = 0.065, CUIXA = 0.221, CAMA = 0.206, BRAC = 0.1475, AVANT = 0.175;
const PASSA_MANS = 0.3;                // quant avança cada mà (del cos)
const suau = (a: number, b: number, v: number, dt: number) => a + (b - a) * (1 - Math.exp(-v * dt));

/** Els dos angles d'una cadena de dos ossos (davant és positiu) perquè la punta arribi a (endavant, avall). */
function dosOssos(f: number, b: number, l1: number, l2: number, plega: 1 | -1): [number, number] {
  const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(f, b)));
  const a = Math.acos(THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const k = Math.PI - Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  return [Math.atan2(f, b) + plega * a, -plega * k];
}

/** Un fusible: igual a la mà que a la caixa. El cos és `children[0]`. */
export function feFusible(radi: number, llarg: number): THREE.Group {
  const g = new THREE.Group(), b = (r: number, h: number, y: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), m); o.position.y = y; o.castShadow = true; g.add(o); };
  const coure = new THREE.MeshStandardMaterial({ color: '#d98a4a', metalness: 0.8, roughness: 0.35, emissive: '#7a3c12', emissiveIntensity: 0.5 });
  b(radi, llarg * 0.62, 0, new THREE.MeshStandardMaterial({ color: '#4aa8ff', roughness: 0.35, emissive: '#2f8cff', emissiveIntensity: 0.7 }));
  for (const s of [-1, 1]) { b(radi * 1.12, llarg * 0.2, s * llarg * 0.4, coure); b(radi * 0.5, llarg * 0.16, s * llarg * 0.56, coure); }
  return g;
}

export class Persona {
  grup = new THREE.Group();
  private cos = new THREE.Group();
  private ossos = new Map<string, Os>();
  private fase = 0; private t = 0; private gir = Math.PI / 2; private cap = 0; private quieta = 0;
  private corre = 0; private gambada = 0; private push = 0; private aire = 0; private cau = 0; /** Quanta estona fa que és a l'aire. */ private enAire = 0; private ajup = 0; private balanc = 0; private ma = 0; private salta = 0; private ofega = 0; private agen = 0; private allarga = 0; private alto = 0; private vora = 0;
  private xAbans = 0; private zAbans = 0; private vel = 0; private terraAbans = true; private vyAbans = 0;
  private prep = 0; private puja = 0; private esforc = 0; private acc = 0; private ultimaPuja: Gest['puja'] = null; private buit = { s: 1, d: 0.14 }; private voraT = 0;
  /** Quant s'ha fet enrere per no caure: el dibuix es mou cap al cantell, i les regles no ho saben. */
  despl = 0;
  private gest: Gestet | null = null; private gestT = 0; private gestNom = ''; private g = 0; private proxim = 4; private p: Posat = {};
  private dura = 1; private seura = 45; private despres = '';       // quant dura el gest d'ara, quan toca seure, i el gest que farà en aixecar-se
  private static fent = new Map<string, { nom: string; t: number }>();      // què fa cadascuna, per no fer el mateix alhora
  private parpella = 2; private tancat = 0; private clau: THREE.Group | null = null;
  /** Ha posat un peu a terra (amb quina força), o fa un gest que se sent: ho escolta el so. */
  trepitja: (quant: number) => void = () => {};
  sona: (gest: string) => void = () => {};
  calla: () => void = () => {};
  // Penjada: quant hi és, el balanceig (angle i velocitat), quant cedeixen els braços, i per on van les mans
  private esc = 0; private escU = 0; private neda = 0; private crol = 0; private brac = 0; private penja = 0; private pendol = 0; private pendolV = 0; private cedeix = 0; private cedeixV = 0; private mans = 0; private barra = 1; private fusible: THREE.Group | null = null;
  private trena = [0, 0, 0, 0]; private trenaV = [0, 0, 0, 0];

  private pells = new Set<THREE.MeshStandardMaterial>();
  /** A les sales fosques fa una mica més de claror, perquè es trobi de seguida (`k`, de 0 a 1). Sense contorn: descartat (1290). */
  realca(k: number): void { for (const m of this.pells) m.emissiveIntensity = 0.16 + 0.5 * k; }

  private constructor(gltf: THREE.Group, public qui: string) {
    this.cos.add(gltf); this.cos.scale.setScalar(ESCALA); this.grup.add(this.cos);
    gltf.updateMatrixWorld(true);
    gltf.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        // (una mica de claror pròpia: no s'ha de perdre mai a l'ombra)
        const m = o.material as THREE.MeshStandardMaterial; m.emissive.copy(m.color); m.emissiveIntensity = 0.16; this.pells.add(m);
      }
      if (!(o instanceof THREE.Bone)) return;
      const pare = o.parent!.getWorldQuaternion(new THREE.Quaternion());
      this.ossos.set(o.name, { os: o, repos: o.quaternion.clone(), pare, inv: pare.clone().invert() });
    });
  }
  static async carrega(qui: string): Promise<Persona> { const p = new Persona((await new GLTFLoader().loadAsync(`models/${qui}.glb`)).scene, qui); if (qui === 'vet') { p.feClau(); p.feFusible(); } return p; }

  /** La clau anglesa de la Vet: només es veu quan la treu. */
  private feClau(): void {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#aab4b8', metalness: 0.7, roughness: 0.35, emissive: '#6a7478', emissiveIntensity: 0.25 });
    const b = (w: number, h: number, x: number, y: number, r = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.016), m); o.position.set(x, y, 0); o.rotation.z = r; o.castShadow = true; g.add(o); };
    b(0.022, 0.15, 0, 0); b(0.05, 0.02, 0, 0.078); b(0.016, 0.034, -0.02, 0.098); b(0.016, 0.034, 0.02, 0.098); b(0.034, 0.03, 0, -0.078);
    g.visible = false; this.clau = g; this.cos.add(g);
  }
  /** El fusible que porta la Vet: un tub de ceràmica blau amb els caps de coure, prou gros perquè es vegi de lluny. */
  private feFusible(): void {
    const g = feFusible(0.052, 0.2); g.visible = false; this.fusible = g; this.cos.add(g);
  }
  /** Fa un gest ara mateix (per a les proves). */
  fesGest(nom: string): void { this.comenca(nom); this.quieta = 5; }
  private comenca(nom: string): void {
    this.gest = nom === 'seu' ? SEU : GESTOS[this.qui][nom]; this.gestNom = nom; this.gestT = 0;
    this.dura = nom === 'seu' ? 14 + Math.random() * 16 : this.gest.dura; if (this.gest.so) this.sona(this.gest.so);
  }
  static gestos(qui: string): string[] { return [...Object.keys(GESTOS[qui]), 'seu']; }

  /** Gira un os respecte del seu repòs, amb els eixos del model: endavant (X), de costat (Z) i sobre si mateix (Y). */
  private posa(nom: string, endavant: number, costat = 0, volta = 0): void {
    const o = this.ossos.get(nom); if (!o) return;
    D.setFromAxisAngle(X, -endavant);
    if (costat) D.multiply(T.setFromAxisAngle(Z, costat));
    if (volta) D.multiply(T.setFromAxisAngle(Y, volta));
    o.os.quaternion.copy(o.inv).multiply(D).multiply(o.pare).multiply(o.repos);
  }

  teletransporta(g: Gest): void { this.xAbans = g.x; this.zAbans = g.z; this.vel = 0; this.despl = this.voraT = 0; this.gir = g.rumb ?? (g.cara * Math.PI) / 2; this.terraAbans = g.terra; this.ajup = 0; this.puja = 0; this.gest = null; this.g = 0; this.quieta = 0; this.proxim = 3 + Math.random() * 3; Persona.fent.clear(); this.pendol = this.pendolV = this.cedeix = this.cedeixV = 0; this.penja = g.penja ? 1 : 0; }

  anima(g: Gest, dt: number): void {
    if (dt <= 0) return;
    this.t += dt;
    const dx = g.rumb === null ? g.x - this.xAbans - (g.duta ?? 0) : Math.hypot(g.x - this.xAbans, g.z - this.zAbans) * g.cara; this.xAbans = g.x; this.zAbans = g.z; const velAbans = this.vel;
    this.vel = suau(this.vel, Math.abs(dx) > 1 || g.puja ? 0 : dx / dt, 26, dt);
    this.acc = suau(this.acc, g.terra ? THREE.MathUtils.clamp(((this.vel - velAbans) / dt) * g.cara, -22, 22) : 0, 12, dt);
    const v = Math.abs(this.vel), mou = g.terra && v > 0.25 && !g.vora && g.neda === undefined;          // (a la vora d'una plataforma que es mou, no camina)
    if (g.terra && !this.terraAbans && g.neda === undefined) this.ajup = this.puja > 0.3 ? 0.5 : min(1.5, 0.3 + abs(this.vyAbans) * 0.13);
    if (!g.terra && this.terraAbans && g.vy > 2) this.salta = this.salta > 0.5 ? 0 : 1;
    if (g.puja) this.ultimaPuja = g.puja; if (g.escala !== undefined) this.escU = g.escala;
    const a = (k: 'prep' | 'puja' | 'esforc' | 'g' | 'corre' | 'gambada' | 'push' | 'aire' | 'cau' | 'balanc' | 'ma' | 'ofega' | 'alto' | 'vora' | 'penja' | 'agen' | 'allarga' | 'esc' | 'neda' | 'crol', meta: number, r = 16) => { this[k] = suau(this[k], meta, r, dt); return this[k]; };
    const corre = a('corre', mou && !g.empeny ? Math.min(1, v / 2.6) : 0), gambada = a('gambada', mou && !g.empeny ? Math.sqrt(Math.min(1, v / 2.6)) : 0), push = a('push', g.empeny ? 1 : 0, 13);
    const penja = this.pesa(g, velAbans, dt), esc = a('esc', g.escala !== undefined ? 1 : 0, 14), aire = a('aire', g.terra || g.puja || g.penja || g.escala !== undefined ? 0 : 1, 20), cau = a('cau', !g.terra && !g.puja && !g.penja && g.escala === undefined && g.vy < -1 ? 1 : 0, 9), ofega = a('ofega', g.mal === 'aigua' ? 1 : 0, 6), alto = a('alto', g.mal === 'vista' ? 1 : 0, 14);
    // Caient d'alt: passat mig segon, cames i braços es mouen, buscant l'equilibri (els salts no hi arriben)
    this.enAire = g.terra || g.puja || g.penja || g.escala !== undefined || g.neda !== undefined ? 0 : this.enAire + dt; const vola = THREE.MathUtils.smoothstep(this.enAire, 0.4, 0.8) * cau * aire, vf = this.enAire * 6.5;
    // Nedant: el crol va amb el que avança (en arrencar, una mà ja és al davant); quieta, pedala i rema amb les mans
    const neda = a('neda', g.neda !== undefined ? 1 : 0, 10), crol = a('crol', g.neda ?? 0, 7), flota = neda * (1 - crol); this.brac = crol < 0.04 ? 0.02 : (this.brac + (v * dt) / 1.75) % 1;
    const ma = a('ma', g.toca && g.terra ? 1 : 0, 14), vora = a('vora', g.vora && !g.ajupida ? 1 : 0, 10), agen = a('agen', g.ajupida ? 1 : 0, g.ajupida ? 13 : 10), allarga = a('allarga', g.ajupida === 'ma' ? 1 : 0, 10);
    // A la vora: se'n va cap al buit, es fa enrere fins que torna a tenir els peus a lloc i, al cap d'un parell de segons, es calma
    if (g.vora) { this.buit = g.vora; this.voraT = vora < 0.05 ? 0 : this.voraT + dt; }
    const cap = this.buit.s === g.cara ? 1 : -1, recula = g.vora ? this.buit.s * min(0, g.vora.d - 0.02) : 0, desplAbans = this.despl;
    this.despl = suau(this.despl, recula, g.vora ? (this.voraT < 0.1 ? 2 : 8) : 20, dt);
    this.terraAbans = g.terra; this.vyAbans = g.vy;
    const nervis = 1 - THREE.MathUtils.smoothstep(this.voraT, 1.5, 2.4), passet = min(1, abs(this.despl - desplAbans) / dt / 0.9) * vora;
    const tomba2 = vora * cap * (0.4 * Math.exp(-this.voraT * 7) - (0.14 + 0.12 * nervis) * (1 - Math.exp(-this.voraT * 7)) + nervis * sin(this.voraT * 7.5) * 0.18 * Math.exp(-this.voraT * 0.8));
    const cantell = cap * (this.buit.d - this.despl * this.buit.s) / ESCALA;       // (on és el cantell respecte del cos, cap endavant)
    const peuE = cap > 0 ? min(0.1, cantell) : max(0.1, cantell + 0.19), peuD = cap > 0 ? min(-0.06, peuE - 0.15) : max(-0.06, cantell + 0.05);
    this.ajup = suau(this.ajup, g.mal === 'caiguda' ? 1.5 : 0, g.mal === 'caiguda' ? 20 : 7, dt);
    const prep = a('prep', g.prepara ? 1 : 0, g.prepara ? 24 : 12), puja = a('puja', g.puja ? 1 : 0, g.puja ? 30 : 16);
    const ag = g.agafa, tira = ag?.tira ? ag.estira : 0, abocada = ag?.tira ? ag.k - ag.estira : 0;                         // (la de dalt s'aboca per agafar-la i, en estirar, es tira enrere)
    const esforc = a('esforc', g.empeny ? (v < 0.3 ? 1 : 0.45 + 0.25 * g.pes) : 0, 8);                     // (el primer cop, i si pesa, hi posa tot el cos)
    this.quieta = mou || g.neda !== undefined || !g.terra || g.empeny || g.prepara || g.ajupida || g.mal ? 0 : this.quieta + dt;
    this.triaGest(g, dt);
    const gg = this.g, P = this.p;
    const repos = Math.min(1, this.quieta * 2) * (1 - ma), faseAbans = this.fase;
    this.fase = (this.fase + (v * dt) / ESCALA / (push > 0.5 ? 0.62 : 1.34 * max(0.3, gambada))) % 1;      // (a poc a poc, passes més curtes: el peu de terra no llisca)
    if ((gambada > 0.45 || push > 0.5) && g.terra && Math.floor(faseAbans * 2) !== Math.floor(this.fase * 2)) this.trepitja(push > 0.5 ? 0.6 : corre);
    const f = this.fase * Math.PI * 2, respira = Math.sin(this.t * 1.9), seu = gg * (P.seu ?? 0), puntes = gg * (P.puntes ?? 0);

    // --- Maluc: puja i baixa amb el pas, s'ajup en caure a terra ---
    const baixa = corre * (0.032 + 0.022 * Math.cos(f * 2 + 0.6)) + push * 0.055 + this.ajup * 0.13 + aire * 0.01 + repos * (0.006 + 0.003 * respira) + vora * (0.008 + 0.022 * nervis) + alto * 0.02
      + prep * 0.10 + esforc * push * 0.035 + seu * 0.405 - puntes * 0.035 + puja * this.enPuja(0.62, 1) * 0.12 * (1 - seu) + this.cedeix * penja + agen * 0.235;
    const inclina = corre * 0.2 + push * 0.34 + tomba2 + this.ajup * 0.4 + aire * (0.12 - cau * 0.2) + vola * sin(vf * 0.5) * 0.07 - alto * 0.08 + ma * 0.12
      + THREE.MathUtils.clamp(this.acc * 0.013, -0.2, 0.2) * (1 - push) + prep * 0.5 + esforc * push * 0.17 + puja * (0.25 + 0.75 * this.enPuja(0.3, 0.8)) + seu * 0.1 - gg * (P.tronc?.[0] ?? 0) + agen * 1.12 - tira * 0.8 + abocada * 0.3;
    this.grup.position.set(g.x, g.y, 0);
    // (penjada, tot el cos fa de pèndol, agafat per les mans)
    const ang = this.pendol * penja, H = this.barra; this.cos.rotation.x = ang;
    this.cos.position.set(0, H - (H + baixa * ESCALA) * cos(ang), -(H + baixa * ESCALA) * sin(ang));
    // --- Cames ---
    const cama = (n: 'E' | 'D', fase: number) => {
      const p = ((fase % 1) + 1) % 1; let fx: number, h: number, peu: number;
      if (p < 0.34) { const k = p / 0.34; fx = 0.21 - 0.455 * k; h = Math.max(0, k - 0.72) * 0.2; peu = k < 0.2 ? 0.25 * (1 - k * 5) : -Math.max(0, k - 0.6) * 1.6; }
      else { const k = (p - 0.34) / 0.66, s = k * k * (3 - 2 * k); fx = -0.245 + 0.455 * s; h = 0.056 + 0.17 * Math.sin(Math.PI * Math.min(1, k * 1.12)) * (1 - k * 0.45); peu = -0.65 * (1 - k) + 0.28 * k; if (k > 0.85) h *= (1 - k) / 0.15; }
      // empenyent: passos curts i ferms, amb els peus enrere
      const q = p < 0.6 ? p / 0.6 : (p - 0.6) / 0.4, pf = p < 0.6 ? -0.02 - 0.30 * q : -0.32 + 0.30 * q, ph = p < 0.6 ? 0 : 0.05 * Math.sin(Math.PI * q);
      const davant = (n === 'E') === (this.salta > 0.5);
      const ax = davant ? 0.16 - cau * 0.10 : -0.15 - cau * 0.02, ah = davant ? 0.20 - cau * 0.13 : 0.07;
      const ix = n === 'E' ? 0.03 : -0.035;                        // quieta, un peu una mica avançat
      let x = ix * (1 - gambada) + fx * gambada, y = h * gambada, r = peu * gambada;
      x += (pf - x) * push; y += (ph - y) * push; r += (-0.25 - r) * push;
      x += ((n === 'E' ? peuE : peuD) - x) * vora; y *= 1 - vora; y += passet * (n === 'E' ? 0.05 : 0.02);
      x += (ax - x) * aire; y += (ah - y) * aire; r += (-0.5 - r) * aire;
      if (vola > 0.01) { const q = vf + (davant ? 0 : PI); x += (sin(q) * 0.13 + (davant ? 0.02 : 0.1)) * vola; y += (0.05 + cos(q) * 0.05) * vola; r += sin(q) * 0.2 * vola; }
      // ajupida per saltar, asseguda, de puntetes, o marcant el compàs amb un peu
      r += (n === 'D' ? gg * (P.taloneja ?? 0) : 0) - puntes * 0.55; if (puntes) y += puntes * 0.035;
      const est = gg * (P.peus?.[n === 'E' ? 0 : 1] ?? 0);
      x += ((n === 'E' ? 0.33 : 0.27) - x) * est; r += (0.1 - r) * est; y += sin(PI * est) * 0.03 * seu;
      if (puja > 0.01 && this.ultimaPuja) {                         // enfilant-se: un genoll busca la vora i l'altra cama empeny des de sota
        const u = this.ultimaPuja, vy = (u.y - g.y) / ESCALA, k = u.k, meu = n === 'D', gr = Math.sin(this.t * 13 + (meu ? 0 : 2)) * 0.05 * (1 - k);
        const puny = THREE.MathUtils.smoothstep(k, meu ? 0.3 : 0.62, meu ? 0.58 : 0.9), vx = THREE.MathUtils.clamp(((u.x - g.x) * g.cara) / ESCALA + 0.1, 0.02, 0.3);
        x += ((0.06 + gr) * (1 - puny) + vx * puny - x) * puja; y += ((0.1 + gr) * (1 - puny) + max(0, vy) * puny - y) * puja; r += (-0.6 * (1 - puny) - r) * puja;
      }
      if (penja > 0.01) {                                           // les cames pengen, fluixes, i van una mica tard; avançant, pedalen
        const s = n === 'E' ? 1 : -1, pd = sin(this.mans * 2 * PI) * s * min(1, v / 1.2) * 0.07;
        x += (0.015 + s * 0.02 + pd - this.pendolV * 0.035 - x) * penja; y += (0.035 + abs(pd) * 0.5 + (s > 0 ? 0.03 : 0) - y) * penja; r += (-0.75 - r) * penja;
      }
      if (esc > 0.01) { const l = this.esglao(n === 'E' ? 0 : 1); x += (0.13 - x) * esc; y += (l / ESCALA - y) * esc; r += (0.05 - r) * esc; }     // (a l'escala de mà: cada peu, d'esglaó en esglaó)
      if (agen > 0.01) { const dr = n === 'D'; x += ((dr ? -0.2 : 0.15) - x) * agen; y += ((dr ? 0.02 : 0) - y) * agen; r += ((dr ? -1.1 : 0) - r) * agen; }      // (un genoll a terra)
      if (neda > 0.01) {                                            // (batuda de peus, amb les puntes estirades; o a poc a poc, com si pedalés)
        const s = n === 'E' ? 0 : PI, b = this.brac * 6 * PI + s, q = this.t * 4.2 + s;
        x += (sin(b) * 0.1 * crol + (0.05 + cos(q) * 0.1) * (1 - crol) - x) * neda; y += ((0.025 + max(0, cos(b)) * 0.03) * crol + (0.085 + sin(q) * 0.055) * (1 - crol) - y) * neda; r += (-1.15 * crol - 0.6 * (1 - crol) - r) * neda;
      }
      const xut = ofega * Math.sin(this.t * 14 + (n === 'E' ? 0 : Math.PI)) * 0.12;
      const [c, g2] = dosOssos(x + xut, MALUC - TURMELL - baixa - y, CUIXA, CAMA, 1);
      const obre = (n === 'E' ? 1 : -1) * (0.05 + this.ajup * 0.15) * (1 - corre);
      this.posa('cuixa' + n, c, obre); this.posa('cama' + n, g2); this.posa('peu' + n, -(c + g2) + r);
    };
    cama('E', this.fase); cama('D', this.fase + 0.5);
    // --- Tronc: s'inclina i gira en contra de les cames ---
    const gira = Math.sin(f) * 0.2 * corre + Math.sin(f) * 0.06 * push + sin(this.brac * 2 * PI) * 0.4 * crol;
    this.posa('maluc', -inclina * 0.25, 0, -gira * 0.5); 
    for (const n of ['E', 'D'] as const) { const o = this.ossos.get('cuixa' + n)!; D.setFromAxisAngle(X, -inclina * 0.25); T.copy(o.inv).multiply(D).multiply(o.pare); o.os.quaternion.premultiply(T); }
    this.posa('tronc', -inclina * 0.45 + repos * 0.012 * respira, 0, gira * 0.7);
    this.posa('pit', -inclina * 0.4 - repos * 0.02 * respira - push * 0.06, 0, gira * 0.8);
    // --- Cap: mira endavant, o cap al que li crida l'atenció ---
    const inc = inclina * 1.1;
    let mirada = 0, amunt = 0;
    if (g.mira && repos > 0.2) { const mx = (g.mira[0] - g.x) * g.cara, my = g.mira[1] - g.y - 0.8; mirada = mx < -0.2 ? 1.0 : 0; amunt = THREE.MathUtils.clamp(Math.atan2(my, Math.abs(mx) + 0.4), -0.6, 0.6); }
    if (this.quieta > 2.5 && g.actua === undefined) { mirada += Math.sin(this.t * 0.5) * 0.55 + Math.sin(this.t * 1.13) * 0.2; amunt += Math.sin(this.t * 0.33) * 0.15; }
    if (g.vora && cap > 0) { amunt += (-0.4 - amunt) * nervis; mirada *= 1 - nervis; }                                        // (mira avall)
    const pc = P.cap ?? [0, 0, 0]; mirada += (pc[1] - mirada) * gg; amunt += (pc[0] - amunt) * gg; const tomba = (pc[2] ?? 0) * gg;
    this.cap = suau(this.cap, mirada, 5, dt);
    this.balanc = suau(this.balanc, amunt, 6, dt);
    this.posa('coll', crol * 0.5 + inc * 0.35 + this.balanc * 0.3, tomba * 0.5, this.cap * 0.35 * g.cara);
    this.posa('cap', crol * 0.5 + inc * 0.5 + this.balanc * 0.6 - cau * 0.3 - push * 0.15 + esforc * push * 0.22 - puja * 0.55 - agen * 0.5 * (1 - allarga) + corre * 0.03 * Math.cos(f * 2), tomba * 0.7, this.cap * 0.55 * g.cara);
    // --- Braços ---
    const espatlla = 0.775 - baixa, alS = Math.sin(inclina * 0.85) * 0.3;
    const brac = (n: 'E' | 'D') => {
      const s = n === 'E' ? 1 : -1, osc = -Math.sin(f + (n === 'E' ? 0 : Math.PI) + 0.5);
      let b = repos * 0.03 * respira + 0.03 + corre * (osc * 0.75 - 0.1), c = 0.16 + corre * (1.25 + osc * 0.3), o = 0.07 + corre * 0.07;
      const mescla = (k: number, B: number, C: number, O: number) => { b += (B - b) * k; c += (C - c) * k; o += (O - o) * k; };
      mescla(aire, 0.75 + cau * 0.9 + s * 0.25, 0.85 - cau * 0.35, 0.3 + cau * 0.45);
      if (vola > 0.01) { const q = vf * 0.85 + s * 1.4; b += (sin(q) * 0.5 - 0.15) * vola; c += (0.2 + cos(q) * 0.25) * vola; o += cos(q) * 0.3 * vola; }
      mescla(Math.min(1, this.ajup), 0.35 + max(0, this.ajup - 0.8) * 0.5, 0.9 - max(0, this.ajup - 0.8) * 0.7, 0.3);
      mescla(prep, -0.75, 0.25, 0.12);                              // braços enrere, per agafar embranzida
      mescla(max(0, -this.acc / 22) * corre * 0.6, 0.25, 0.8, 0.35);
      mescla(vora * (0.25 + 0.75 * nervis), 0.35 + Math.sin(this.voraT * 9 + s * 1.3) * 1.15 * nervis, 0.3, 0.95 + Math.cos(this.voraT * 9 + s * 1.3) * 0.45 * nervis);
      if (push > 0.01) { const [B, C] = dosOssos(0.262 - alS, espatlla - 0.64 - push * 0.02, BRAC, AVANT, -1); mescla(push, B + inclina, C, 0.02); }
      if (puja > 0.01 && this.ultimaPuja) {                         // les mans a la vora fins que hi té el cos a sobre
        const u = this.ultimaPuja, [B, C] = dosOssos(THREE.MathUtils.clamp(((u.x - g.x) * g.cara) / ESCALA + 0.04 - alS, 0.02, 0.3), espatlla - (u.y - g.y) / ESCALA - 0.02, BRAC, AVANT, -1); mescla(puja * (1 - THREE.MathUtils.smoothstep(u.k, 0.72, 0.95)), B + inclina, C, 0.06);
      }
      if (ma > 0.01 && (n === 'D' || g.ambdues) && g.toca) { const [B, C] = dosOssos(THREE.MathUtils.clamp(((g.toca[0] - g.x) * g.cara) / ESCALA, 0.08, 0.32), espatlla - (g.toca[1] - g.y) / ESCALA, BRAC, AVANT, -1); mescla(ma, B + inclina, C, 0.05); }
      if (penja > 0.01) {                                           // una mà aguanta mentre l'altra busca el lloc següent
        const p = (this.mans + (n === 'E' ? 0 : 0.5)) % 1, k = min(1, v / 0.8), q = p < 0.58 ? 0.5 - p / 0.58 : (p - 0.58) / 0.42 - 0.5, alt = p < 0.58 ? 0 : sin((PI * (p - 0.58)) / 0.42) * 0.045;
        const on = q * PASSA_MANS * k + (n === 'E' ? 0.05 : -0.05) * (1 - k);
        const [B, C] = dosOssos(on, espatlla - this.barra / ESCALA - this.cedeix * penja + alt * k, BRAC, AVANT, -1); mescla(penja * (n === 'D' ? 1 - ma : 1), B + inclina, C, 0.03);          // (si amb la dreta toca una palanca, aguanta amb l'altra)
      }
      if (esc > 0.01) { const [B, C] = dosOssos(0.27, espatlla - (this.esglao(n === 'E' ? 1 : 0) + 3 * ESGLAO) / ESCALA, BRAC, AVANT, -1); mescla(esc, B + inclina, C, 0.1); }      // (i cada mà, tres esglaons més amunt, amb el peu de l'altre costat)
      if (neda > 0.01) {                                            // (la mà entra al davant, tira per sota fins al maluc i torna per fora de l'aigua; amb el fusible, aquell braç el porta al davant)
        const p = (this.brac + (n === 'E' ? 0 : 0.5)) % 1, sota = p < 0.55, B = sota ? PI - PI * (p / 0.55) : -PI * ((p - 0.55) / 0.45), q = this.t * 3.4 + (s > 0 ? 0 : 0.5);
        mescla(flota, 0.8 + sin(q) * 0.16, 0.6, 0.5 + cos(q) * 0.28);
        if (g.fusible && n === 'D') mescla(neda, 1.75 + 1.05 * crol, 0.75 - 0.6 * crol, 0.1); else mescla(crol, B, sota ? 0.15 + sin(PI * (p / 0.55)) * 0.7 : 0.15 + sin((PI * (p - 0.55)) / 0.45) * 0.45, sota ? 0.08 : 0.22);
      }
      if (g.fusible && n === 'D' && !g.empeny && !g.puja && neda < 0.5) mescla(1 - max(prep, ma, aire, vora) * 0.8, 0.12 + corre * osc * 0.25, 1.25, 0.12);     // (el porta davant, a la vista)
      if (agen > 0.01) mescla(agen, inclina + (n === 'D' ? 0.55 + 0.1 * allarga : 0.35), 0.35 - 0.25 * (n === 'D' ? allarga : 0), 0.08);      // (les mans, al genoll de davant; o la dreta, cap avall)
      if (ag && ag.k > 0.01 && (ag.tira || n === 'D')) {              // agafades de la mà: la de baix, amb una; la de dalt, amb totes dues
        const [B, C] = dosOssos(THREE.MathUtils.clamp(((ag.x - g.x) * g.cara) / ESCALA - alS, -0.05, 0.42), espatlla - (ag.y - g.y) / ESCALA, BRAC, AVANT, -1); mescla(ag.k, B + inclina, C, ag.tira ? 0.1 : 0.04);
      }
      mescla(ofega, 2.5 + Math.sin(this.t * 10 + s) * 0.4, 0.5, 0.3);
      mescla(alto, 2.2, 1.3, 0.45);
      const q = P[n]; let endins = 0; if (q && gg > 0.001) { mescla(gg, q[0], q[1], q[2]); endins = (q[3] ?? 0) * gg; }
      this.posa('brac' + n, b, s * o, -s * endins); this.posa('avant' + n, c); this.posa('ma' + n, push * 1.2 + ma * -0.3, 0, s * push * 1.5);      // (empenyent, el palmell pla contra la caixa i els dits amunt: gira l'avantbraç i doblega el canell enrere)
    };
    brac('E'); brac('D');
    // --- Girar-se: per davant, de cara a qui juga ---
    let meta = g.rumb ?? g.cara * (Math.PI / 2 - (g.vora ? 0.38 : repos * 0.42 + gg * 0.3 + penja * (1 - min(1, v)) * 0.45 + flota * 0.5) * (g.girat ? -1 : 1));
    if (g.rumb !== null) { const d = meta - this.gir - Math.sign(this.gir) * 0.01; meta -= 2 * PI * Math.round(d / (2 * PI)); }   // (per la banda més curta)
    this.gir = suau(this.gir, meta, g.rumb !== null ? 16 : g.terra ? 11 : 7, dt);
    this.grup.rotation.set(0, this.gir, 0);
    // --- La trena: quatre trossos que pengen i van tard ---
    const empenta = THREE.MathUtils.clamp(v * 0.28 - g.vy * 0.07, -0.5, 1.3);
    for (let i = 0; i < 4; i++) {
      const obj = i ? this.trena[i - 1] : -empenta - inclina * 0.3 + gg * (P.trena ?? 0) * 0.5;
      this.trenaV[i] += ((obj - this.trena[i]) * (150 - i * 22) - this.trenaV[i] * 13) * dt;
      this.trena[i] += this.trenaV[i] * dt;
      this.posa(`trena${i + 1}`, (i ? this.trena[i] - this.trena[i - 1] : this.trena[0]) * (i ? 1 : 0.75), Math.sin(f) * 0.07 * corre);
    }
    // --- Els ulls i la boca ---
    this.parpella -= dt; if (this.parpella < 0) { this.tancat = 0.15; this.parpella = Math.random() < 0.2 ? 0.28 : 1.8 + Math.random() * 3.6; }
    this.tancat = max(0, this.tancat - dt);
    const ulls = this.ossos.get('ulls')?.os, boca = this.ossos.get('boca')?.os, rodona = gg * (P.boca ?? 0);
    if (ulls) ulls.scale.y = this.tancat > 0 || ofega > 0.5 ? 0.12 : 1 - 0.45 * max(esforc * push, puja * 0.6) + alto * 0.35;
    if (boca) boca.scale.set(1 - rodona * 0.55, 1 + rodona * 1.7 + max(alto, ofega, cau * 0.4) * 2.4 + esforc * push * 0.5, 1 + rodona * 0.8);
    if (this.fusible) {
      this.fusible.visible = !!g.fusible;
      if (g.fusible) { this.grup.updateMatrixWorld(true); this.ossos.get('maD')!.os.getWorldPosition(X1); this.cos.worldToLocal(X1); this.fusible.position.copy(X1); this.fusible.position.y += 0.03; this.fusible.position.z += 0.03; this.fusible.rotation.set(0.25, 0, -0.35); }
    }
    // --- La clau: a la mà, o fent tombs a l'aire ---
    if (this.clau) {
      const vol = P.clau ?? 0, te = P.clau !== undefined && gg > 0.5; this.clau.visible = te;
      if (te) { const m = this.ossos.get('maD')!.os; this.grup.updateMatrixWorld(true); m.getWorldPosition(X1); this.cos.worldToLocal(X1); this.clau.position.copy(X1); this.clau.position.y += 0.05 + (vol > 0.01 ? 4 * vol * (1 - vol) * 0.42 : 0); this.clau.rotation.set(0, PI / 2, vol > 0.01 ? vol * PI * 4 : 0); }
    }
  }
  /** A l'escala de mà: a quina alçada té un peu (`o` = 0) o l'altre (1), sobre els seus peus. Es queda en un esglaó mentre el cos en puja
   *  un, i llavors passa al de dos més amunt. */
  private esglao(o: number): number { const c = (this.escU + o) / 2, f = c - Math.floor(c), k = f < 0.5 ? 0 : (f - 0.5) * 2, s = k * k * (3 - 2 * k); return ESGLAO * (-2 * f + 2 * s + 1) + Math.sin(PI * s) * 0.05; }
  /** Penjada: el cos es gronxa segons com hi ha arribat i com avança, i els braços cedeixen amb el pes. Torna quant hi és (0..1). */
  private pesa(g: Gest, velAbans: number, dt: number): number {
    if (g.penja) {
      if (this.penja < 0.05) { this.pendol = 0; this.pendolV = THREE.MathUtils.clamp(-this.vel * g.cara * 0.9, -3, 3); this.cedeix = 0.01; this.cedeixV = 0.25; this.barra = g.penja; this.mans = 0; }
      const abans = this.mans; this.mans = (this.mans + (abs(this.vel) * dt) / ESCALA / (PASSA_MANS * 1.72)) % 1;
      if (Math.floor(abans * 2) !== Math.floor(this.mans * 2)) { this.cedeixV += 0.1; this.pendolV -= 0.35; }                // (cada cop que canvia de mà, el pes cau a l'altra)
    }
    this.penja = suau(this.penja, g.penja ? 1 : 0, g.penja ? 26 : 14, dt);
    const acc = THREE.MathUtils.clamp((this.vel - velAbans) / dt, -20, 20) * g.cara, n = Math.ceil(dt * 120), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.pendolV += (-this.pendol * 24 - this.pendolV * 1.7 + (g.penja ? acc * 0.35 : 0)) * h; this.pendol = THREE.MathUtils.clamp(this.pendol + this.pendolV * h, -0.75, 0.75);
      this.cedeixV += (-(this.cedeix - 0.014) * 190 - this.cedeixV * 9) * h; this.cedeix = THREE.MathUtils.clamp(this.cedeix + this.cedeixV * h, -0.02, 0.04);
    }
    return this.penja;
  }
  /** Quina part de l'enfilada, entre dos moments (0..1..): per ajupir-se just en arribar a dalt. */
  private enPuja(a: number, b: number): number { const k = this.ultimaPuja?.k ?? 0; return k < a || k > b ? 0 : sin(((k - a) / (b - a)) * PI); }

  private triaGest(g: Gest, dt: number): void {
    if (g.actua !== undefined) { this.gest = null; this.g = suau(this.g, g.actua ? 1 : 0, 11, dt); if (g.actua) this.p = g.actua; else if (this.g < 0.02) this.p = {}; return; }
    const altra = [...Persona.fent].find(([qui]) => qui !== this.qui)?.[1];
    if (this.quieta === 0 || g.vora || g.toca) {
      if (this.gest?.so) this.calla();
      this.gest = null; this.despres = ''; this.proxim = (g.espera ? 2 : 4) + Math.random() * 3; this.seura = this.quieta + (g.espera ? 22 : 42) + Math.random() * 8;
    } else if (this.gest) {
      this.gestT += dt;
      if (this.gestT > this.dura) {
        const seia = this.gest === SEU; this.gest = null; this.proxim = this.quieta + (seia ? 0.5 + Math.random() : 2.5 + Math.random() * 4);
        if (seia) { this.despres = Math.random() < 0.65 && !g.sostre ? 'estira' : 'coll'; this.seura = this.quieta + 28 + Math.random() * 30; }      // dreta una bona estona
      }
    } else if (this.quieta > this.seura) { if (altra?.nom === 'seu' && altra.t < 4) this.seura = this.quieta + 3 + Math.random() * 4; else this.comenca('seu'); }
    else if (this.quieta > this.proxim) {
      const noms = Object.keys(GESTOS[this.qui]).filter((n) => n !== this.gestNom && n !== altra?.nom && !(g.sostre && AMUNT.has(n)));
      this.comenca(noms.includes(this.despres) ? this.despres : noms[Math.floor(Math.random() * noms.length)]); this.despres = '';
    }
    if (this.gest) Persona.fent.set(this.qui, { nom: this.gestNom, t: this.gestT }); else Persona.fent.delete(this.qui);
    this.g = suau(this.g, this.gest && this.gestT < this.dura - 0.25 ? 1 : 0, this.gest ? 7 : 14, dt);
    if (this.gest) this.p = this.gest.fa(this.gestT, this.gestT / this.dura, this.dura); else if (this.g < 0.02) this.p = {};
  }
}
