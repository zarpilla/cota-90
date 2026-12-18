/**
 * La portada: la Resclosa 90 tallada pel mig. S'hi arriba de vespre i, si algú s'hi queda mirant, s'hi fa de nit i de dia (src/cel.ts). A l'esquerra, l'embassament amb el poble a sota; al mig, la presa,
 * amb el moll de servei a dalt (la Vet) i la claveguera a baix (l'Iri). També és on passen l'obertura i el final del capítol.
 * Les mides són les del joc: una casella = 1. La càmera, com la de les sales (src/camera.ts): a un costat i amunt, sense girar-se; el tall
 * i el títol queden quiets, i tot el que hi ha darrere es desplaça quan la càmera es mou, sola o seguint el ratolí.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Persona } from './persona.ts';
import { T } from './text.ts';
import { Cel, VESPRE } from './cel.ts';
import { ANGLE } from './camera.ts';
import { Peixos } from './peixos.ts';
import { Rierol } from './rierol.ts';
import { Davant } from './davant.ts';
import type { Acte, Eines, Sala, Veu } from './acte.ts';
import { Alarma } from './alarma.ts';
import { Cop } from './cop.ts';
import { Reixes } from './reixes.ts';
import { Celler } from './celler.ts';
import { Teulada } from './teulada.ts';
import { Planol } from './planol.ts';
import { Moll } from './moll.ts';
import { Alba } from './alba.ts';
import { Inici } from './inici.ts';
import { Espelma } from './espelma.ts';
import { Encalla } from './encalla.ts';
import { Soterrani } from './soterrani.ts';
import type { Silueta } from './sim.ts';

type Std = THREE.MeshStandardMaterial;
type Pbr = (f: string, color: string, n?: number, extra?: THREE.MeshStandardMaterialParameters) => Promise<Std>;
export type Pla = 'portada' | 'moll' | 'claveguera' | 'fons' | 'presa' | 'prop' | 'maquines' | 'poble';
const NIVELL = 6.55, DAVANT = 1, TERRA = 1.2;                    // la pell de l'aigua; el tall, de cara; el terra de baix, fora de la presa
const PLANS: Record<Pla, [x: number, y: number, alt: number]> = {  // on mira la càmera i quantes caselles d'alçada hi caben
  portada: [9.8, 6.5, 13], moll: [11.2, 8.1, 6.6], claveguera: [16.2, 3.3, 6.6], fons: [5.6, 3.2, 6.8],
  presa: [13.8, 4.6, 5.2], prop: [6.4, 4.3, 6.6],              // (presa: la galeria de dins; prop: el fons, amb la Draga passant a tocar)
  maquines: [14.3, -1.25, 4.6], poble: [5.9, 1.25, 3.6],      // (maquines: la sala de sota la claveguera, on la Vet és sola; poble: l'Iri al carrer, davant la finestra encesa)
};
const ALBA = 6.7, pos = (o: THREE.Object3D) => ({ o, y: o.position.y });
const ULL = [-5, 2.7], AMPLE = 16 / 9;                            // quant se separa la càmera del mig, a la portada; a les escenes, en proporció
const TAN = Math.tan((ANGLE * Math.PI) / 360), LLUNY = PLANS.portada[2] / 2 / TAN;
/** El primer pla: el braç d'una grua, entre qui mira i la presa. Va enganxat a la banda dreta de la pantalla. */
const PRIMER: Silueta[] = [{ que: 'biga', de: [14.6, 13.1], a: [25, 11.9], gruix: 0.8, z: 5 }, { que: 'cadena', de: [17.7, 12.6], llarg: 2.3, z: 5 }];
/** S O S amb una bombeta: quant fa de llum (0..1) al cap d'aquests segons. */
const SOS = [1, 1, 1, 3, 3, 3, 1, 1, 1];
export const senyal = (s: number): number => { const U = 0.2, total = SOS.reduce((a, n) => a + n + 1, 0) + 6; let q = (s / U) % total; q -= 2; if (q < 0) return 0; for (const n of SOS) { if (q < n) return 1; q -= n + 1; if (q < 0) return 0; } return 0; };
const atzar = (l: number) => () => { l = (l * 1664525 + 1013904223) % 4294967296; return l / 4294967296; };
const ONES = `float o(vec2 q){ return sin(q.x * 2.1 + t * .8) * sin(q.y * 2.9 - t * .6) + .5 * sin(q.x * 5.3 - t * 1.4 + q.y * 3.1) + .25 * sin(q.x * 11. + t * 2. - q.y * 7.); }`;
const V = 'varying vec3 p; varying vec2 u; void main(){ u = uv; vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

/** Les escenes noves, d'un capítol al següent. */
export type NomActe = 'reixes' | 'cop' | 'celler' | 'teulada' | 'planol' | 'moll' | 'espelma' | 'encalla' | 'alba' | 'inici';

export class Portada {
  escena = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(ANGLE, 1, 1, 160);
  private t = 0; private cel!: Cel; private u = { t: { value: 0 }, vist: { value: 1 }, nivell: { value: NIVELL }, fosc: { value: 1 }, dia: { value: 0 } };
  private nocturns: ((k: number) => void)[] = []; private davant = new Davant(); private primer = new THREE.Group(); private siluetes: THREE.Material[] = []; private ratoli = [0, 0]; private gir = [0, 0];   // (nocturns: els llums que de dia s'apaguen)
  private reixa = new THREE.Group(); private oberta = 0; private meta = 0; private cau = 0; private tremola = 0; private passa = -4; private aTocar = false; private morse = -1;   // passa: quan ha començat a passar la Draga
  private nau = new THREE.Group(); private aMa: [x: number, y: number, gir: number, z: number] | null = null; private baixen: { o: THREE.Object3D; y: number }[] = []; private metaAigua = NIVELL;
  private ara = [...PLANS.portada]; private cap: Pla = 'portada'; private mous: ((t: number, dt: number) => void)[] = [];
  private sec = new THREE.Vector3(0, 0, -99); private sala = { quieta: false } as Sala; private llumFinestra: number | null = null;      // (on la cara de l'aigua no tenyeix el tall: x de, x a, i fins a quina alçada)
  private gent: { p: Persona; x: number; y: number; z: number; cara: 1 | -1 }[] = []; private tub!: Std; private llumGaleria!: THREE.PointLight;

  constructor(private persones: Partial<Record<'iri' | 'vet' | 'juana', Persona>>, entorn: THREE.Texture | null) {
    this.escena.environment = entorn; this.escena.environmentIntensity = 0.14;
    this.escena.background = new THREE.Color('#0b1a22'); this.escena.fog = new THREE.Fog('#17343d', 30, 66);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.ratoli = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]; });
  }

  async prepara(pbr: Pbr): Promise<void> {
    const r = atzar(41), E = this.escena;
    const [formigo, tall, pedra, guix, fusta, ferro] = await Promise.all([pbr('concrete_wall_004', '#9aa3a0', 1.2), pbr('dirty_concrete', '#b5b3a8', 1), pbr('old_stone_wall', '#7f9a92', 1.2), pbr('white_rough_plaster', '#7fa79c', 1), pbr('wood_planks_dirt', '#5d7a70', 1, { metalness: 0 }), pbr('rusty_metal_04', '#a7aaa6', 1)]);
    for (const m of [formigo, tall, pedra, guix]) { m.metalness = 0; m.metalnessMap = null; }
    const llis = (color: string, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const fosc = llis('#1c2224', 0.7, 0.5), teula = llis('#6b5a4c', 0.9), buit = llis('#08171a', 1), encesa = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc064').multiplyScalar(1.5), fog: false });
    const llum = (c: string, e: number) => new THREE.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: e });
    /** Una capsa amb la textura a escala del món. */
    const caixa = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D = E, e = 0.22) => {
      const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, q = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x, Y = p.getY(i) + y, Z = p.getZ(i) + z; if (Math.abs(n.getX(i)) > 0.5) q.setXY(i, Z * e, Y * e); else if (Math.abs(n.getY(i)) > 0.5) q.setXY(i, X * e, Z * e); else q.setXY(i, X * e, Y * e); }
      const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pare.add(o); return o;
    };
    const extrudeix = (pts: number[][], forats: number[][][], d: number, m: THREE.Material | THREE.Material[], z: number, e = 0.22) => {
      const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const f of forats) s.holes.push(new THREE.Path(f.map(([x, y]) => new THREE.Vector2(x, y))));
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * e, q.getY(i) * e);
      const o = new THREE.Mesh(g, m); o.position.z = z; o.castShadow = o.receiveShadow = true; E.add(o); return o;
    };
    const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffffffd0'); g.addColorStop(0.25, '#ffffff50'); g.addColorStop(1, '#ffffff00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const brilla = (c: string, mida: number, op: number, x: number, y: number, z: number) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); o.scale.setScalar(mida); o.position.set(x, y, z); E.add(o); return o; };

    /** Un llum que de dia s'apaga. Cada un té el seu moment, i s'encenen d'un en un. */
    let quants = 0; const nocturn = (fa: (k: number) => void) => { const i = quants++ % 9; this.nocturns.push((k) => fa(THREE.MathUtils.clamp((k - i * 0.09) * 9, 0, 1))); };
    const fanalet = (m: THREE.MeshStandardMaterial, h: THREE.Sprite, l?: THREE.PointLight) => { const e = m.emissiveIntensity, o = h.material.opacity, p = l?.intensity ?? 0; nocturn((k) => { m.emissiveIntensity = e * (0.04 + 0.96 * k); h.material.opacity = o * k; if (l) l.intensity = p * k; }); };

    // --- Els llums ---
    const sol = new THREE.SpotLight('#b9d6da', 2300, 80, 0.62, 0.9); sol.position.set(0, 20, 19); sol.target.position.set(9.5, 3, -4); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.04; sol.shadow.radius = 4; sol.shadow.camera.near = 8; sol.shadow.camera.far = 60;
    const contra = new THREE.DirectionalLight('#e89a6a', 0.55); contra.position.set(12, 7, -14);
    E.add(sol, sol.target, contra, new THREE.HemisphereLight('#6fa3ab', '#141a18', 0.62));

    // --- El cel, les muntanyes i els ocells, i el que canvia amb l'hora ---
    const cel = (this.cel = new Cel(E, atzar(12))), hemi = E.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
    this.mous.push((t) => {
      const n = cel.nums; sol.color.copy(cel.focus); sol.intensity = n.focus; sol.position.x = cel.costat(); hemi.color.copy(cel.hemi); hemi.intensity = n.hemi; contra.color.copy(cel.contra); contra.intensity = n.contra;
      contra.position.x = 12 + (cel.sol.x - 17) * 0.3 * cel.sol.z; (E.fog as THREE.Fog).color.copy(cel.boira); E.environmentIntensity = 0.1 + n.dia * 0.22; this.u.dia.value = n.dia; for (const f of this.nocturns) f(n.llums); this.davant.pinta(t);
    });

    // --- La presa, tallada ---
    const galeria = [[12.85, 3.5], [14.8, 3.5], [14.8, 5.55], [12.85, 5.55]];
    const sala = [[12.9, -2.4], [15.8, -2.4], [15.8, -0.3], [12.9, -0.3]];
    const presa = extrudeix([[12.4, -11], [12.4, 8], [14.5, 8], [14.5, 6.9], [16.12, 2.45], [14.1, 2.45], [14.1, TERRA], [16.6, TERRA], [21.05, -11]], [galeria, sala], 34, [tall, formigo], DAVANT - 34);
    for (const [x, y, w, h, c] of [[13.82, 4.52, 2.1, 2.2, '#f0b068'], [15.2, 1.8, 2.4, 1.4, '#3a4a44']] as const) { caixa(w, h, 0.1, formigo, x, y, c === '#3a4a44' ? -1.7 : -3); if (c !== '#3a4a44') { const l = new THREE.PointLight(c, 13, 6, 1.6); l.position.set(x - 0.15, y + 0.7, -0.7); E.add(l); this.llumGaleria = l; } }
    // (a la galeria: una escala, canonades i un llum)
    for (const x of [14.35, 14.6]) caixa(0.04, 2.1, 0.04, fosc, x, 4.53, -2.6); for (let k = 0; k < 13; k++) caixa(0.25, 0.025, 0.03, fosc, 14.475, 3.6 + k * 0.155, -2.6);
    this.tub = llum('#ffd9a0', 4); caixa(0.5, 0.05, 0.12, this.tub, 13.65, 5.49, -0.8).castShadow = false; for (const y of [5.15, 5.3]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.95, 10), ferro); c.rotation.z = Math.PI / 2; c.position.set(13.82, y, -2.8); E.add(c); }
    // (la corona: baranes i fanals que s'allunyen, i la caseta del moll)
    caixa(2.3, 0.14, 34.1, formigo, 13.45, 8.05, DAVANT - 17);
    for (const x of [12.45, 14.45]) { for (const y of [8.4, 8.75]) caixa(0.035, 0.035, 34, fosc, x, y, DAVANT - 17.1); for (let z = 0.8; z > -32; z -= 1.4) if (!(x < 13 && z > -0.9)) caixa(0.04, 0.7, 0.04, fosc, x, 8.45, z); }
    for (let k = 0; k < 6; k++) { const z = -4.4 - k * 5; caixa(0.06, 1.9, 0.06, fosc, 14.3, 9.05, z); caixa(0.5, 0.05, 0.14, fosc, 14.1, 10, z); const m = llum('#ffc98a', 5); caixa(0.34, 0.04, 0.1, m, 14, 9.96, z).castShadow = false; fanalet(m, brilla('#ffb668', 1.7, 0.5, 14, 9.9, z)); }
    // (la sala de les màquines, sota la claveguera: armaris amb llumetes i una taula on una màquina dibuixa plànols sola. A la portada no es veu)
    caixa(2.9, 2.1, 0.1, formigo, 14.35, -1.35, -3); const leds = ['#7dffb0', '#ffb347', '#9fd8ff'].map((c) => llum(c, 3));
    for (const [k, x] of [13.3, 14.0].entries()) { caixa(0.6, 1.5, 0.5, fosc, x, -1.65, -2.65); caixa(0.5, 0.3, 0.02, buit, x, -1.25, -2.39).castShadow = false; for (let i = 0; i < 4; i++) caixa(0.05, 0.05, 0.02, leds[(i + k) % 3], x - 0.18 + i * 0.12, -1.55, -2.39).castShadow = false; }
    this.mous.push((t) => !this.sala.quieta && leds.forEach((m, i) => { m.emissiveIntensity = Math.sin(t * (1.3 + i * 0.7) + i * 2) > 0.2 ? 3 : 0.3; }));
    caixa(1.1, 0.06, 0.8, fosc, 15.15, -1.6, -1.7); for (const x of [14.65, 15.65]) for (const z of [-2.05, -1.35]) caixa(0.05, 0.77, 0.05, fosc, x, -2.0, z); const paper = caixa(0.9, 0.012, 0.6, llis('#d9d3c2', 0.9), 15.15, -1.565, -1.7);
    const carro = caixa(0.05, 0.07, 0.72, llis('#3a4446', 0.5, 0.6), 15.15, -1.5, -1.7); this.mous.push((t) => { if (!this.sala.quieta) carro.position.x = 15.15 + Math.sin(t * 0.8) * 0.36; });
    for (const y of [-0.5, -0.65]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.85, 10), ferro); c.rotation.z = Math.PI / 2; c.position.set(14.35, y, -2.8); E.add(c); }
    const tubS = llum('#cfe6dc', 4); caixa(0.5, 0.05, 0.12, tubS, 14.1, -0.36, -0.8).castShadow = false; const freda = new THREE.PointLight('#a9cfc4', 12, 6, 1.6); freda.position.set(14.2, -0.75, -0.6); E.add(freda);
    Object.assign(this.sala, { carro, paper, leds, tub: tubS, llum: freda });
    caixa(1.25, 1.75, 1.5, formigo, 13.65, 8.99, -1.1); caixa(1.5, 0.1, 1.8, fosc, 13.62, 9.9, -1.1);
    const obert = encesa.clone(); caixa(0.05, 1.25, 0.72, obert, 13.02, 8.76, -0.95).castShadow = false; caixa(0.1, 0.06, 0.86, fosc, 13.0, 9.42, -0.95); const porta = new THREE.PointLight('#ffb65c', 16, 6, 1.6); porta.position.set(12.5, 9, -0.4); E.add(porta); nocturn((k) => { obert.color.copy(encesa.color).multiplyScalar(0.16 + 0.84 * k); porta.intensity = 16 * k; });
    // (el moll: reixeta, potes i un fanal)
    for (let k = 0; k < 17; k++) caixa(0.07, 0.05, 1.7, ferro, 10.05 + k * 0.146, 7.24, 0); for (const z of [-0.85, 0, 0.85]) caixa(2.45, 0.1, 0.06, ferro, 11.2, 7.2, z);
    for (const x of [10.1, 11.4]) for (const z of [-0.8, 0.8]) caixa(0.1, 9, 0.1, fosc, x, 2.75, z);
    for (let k = 0; k < 4; k++) caixa(0.3, 0.06, 1.2, ferro, 12.1 + k * 0.12, 7.36 + k * 0.19, -0.1);
    caixa(0.05, 1.5, 0.05, fosc, 10.15, 7.95, -0.75); const mf = llum('#ffc070', 5); caixa(0.16, 0.2, 0.16, mf, 10.15, 8.75, -0.75).castShadow = false; const hf = brilla('#ffb668', 1.5, 0.55, 10.15, 8.75, -0.6), fanal = new THREE.PointLight('#ffb768', 13, 6, 1.7); fanal.position.set(10.2, 8.7, -0.2); E.add(fanal); fanalet(mf, hf, fanal);
    // (el rètol, pintat al tall)
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const q = cv.getContext('2d')!; q.fillStyle = '#e4dcc8'; q.textAlign = 'center'; q.font = '300px "Saira Stencil One"'; q.fillText('90', 256, 290); q.font = '700 70px "Saira Condensed"'; q.fillText(T.empresa.toUpperCase(), 256, 400);
    q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1500; i++) { q.globalAlpha = r() * 0.5; q.beginPath(); q.arc(r() * 512, r() * 512, r() * 5, 0, 7); q.fill(); }
    const ret = new THREE.CanvasTexture(cv); ret.colorSpace = THREE.SRGBColorSpace; const rt = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshStandardMaterial({ map: ret, transparent: true, opacity: 0.75, roughness: 1, depthWrite: false })); rt.position.set(13.5, 6.55, DAVANT + 0.01); E.add(rt); this.mous.push(() => { rt.material.color.setScalar(1 - this.cel.nums.dia * 0.5); });      // (de dia, a ple sol, enlluernaria)

    // --- La banda seca: el terra, la claveguera i la reixa ---
    const roca = [[16.6, TERRA], [21, TERRA], [21.7, TERRA + 0.2], [23.2, TERRA + 0.9], [25, TERRA + 0.7], [28, TERRA + 2.2], [40, TERRA + 4], [40, -12], [16.2, -12], [16.2, 0]]; extrudeix(roca, [], 30, pedra, DAVANT - 30.02, 0.16);      // (a l'esquerra, la presa la tapa; així no omple la sala de les màquines)
    const rierol = new Rierol(E, TERRA, new THREE.Vector3(18.95, TERRA + 1.46, -1.2), pedra, cel, this.u, atzar(31));
    for (let k = 0; k < 26; k++) { const s = 0.12 + r() * 0.4, x = 17.2 + r() * 8, z = -1.4 - r() * 9, o = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), pedra); o.position.set(x, TERRA + s * 0.3 + (x > 21.7 ? 0.4 : 0), z); o.rotation.set(r() * 6, r() * 6, 0); o.castShadow = o.receiveShadow = true; if (!rierol.mulla(x, z, s)) E.add(o); }
    this.reixa.position.set(16.2, 0, 0); for (let z = -1.5; z < DAVANT; z += 0.28) caixa(0.07, 1.25, 0.07, ferro, 0, 0, z, this.reixa); for (const y of [-0.4, 0.1, 0.5]) caixa(0.12, 0.08, 2.6, ferro, 0, y, -0.3, this.reixa); E.add(this.reixa);
    caixa(0.06, 1.6, 0.06, fosc, 19.25, TERRA + 0.8, -1.2); caixa(0.4, 0.05, 0.05, fosc, 19.1, TERRA + 1.6, -1.2); const mb = llum('#ffb057', 6); caixa(0.15, 0.2, 0.15, mb, 18.95, TERRA + 1.46, -1.2).castShadow = false; const hb = brilla('#ffa94f', 1.8, 0.55, 18.95, TERRA + 1.46, -1.0);
    const baix = new THREE.PointLight('#ffb057', 24, 8, 1.6); baix.position.set(18.7, TERRA + 1.5, -0.5); E.add(baix); let kb = 1; fanalet(mb, hb); nocturn((k) => { kb = k; }); this.mous.push((t) => { baix.intensity = (24 + Math.sin(t * 9) * 0.8 + Math.sin(t * 5.3) * 0.8) * kb; });

    // --- El poble ---
    const fons = new THREE.PlaneGeometry(50, 34, 50, 24); { const p = fons.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.5) * 0.2 + Math.sin(p.getY(i) * 0.7 + p.getX(i) * 0.3) * 0.22 + r() * 0.1); const u = fons.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 10, u.getY(i) * 7); fons.computeVertexNormals(); }
    const terra = new THREE.Mesh(fons, pedra); terra.rotation.x = -Math.PI / 2; terra.position.set(-12.6, 0.1, DAVANT - 17); terra.receiveShadow = true; E.add(terra);
    const tallPoble = extrudeix([[-40, -12], [12.4, -12], [12.4, 0.1], [9, 0.22], [5, 0], [1, 0.25], [-5, 0.05], [-40, 0.3]], [], 3, [tall, tall], DAVANT - 3.02);      // (dos materials iguals: així no s'ajunta, i una escena el pot amagar)
    const lluny = new THREE.Mesh(new THREE.PlaneGeometry(90, 14), new THREE.ShaderMaterial({ fog: false, uniforms: { a: { value: cel.aigua }, b: { value: cel.fonda } }, vertexShader: V, fragmentShader: 'uniform vec3 a, b; varying vec3 p; varying vec2 u; void main(){ gl_FragColor = vec4(mix(b, a * .95, smoothstep(-1., 6.5, p.y)), 1.); }' })); lluny.position.set(-33, NIVELL - 7.05, -27); E.add(lluny); this.baixen.push(pos(lluny));
    const finestra = encesa.clone();
    const casa = (x: number, z: number, w: number, h: number, d: number, llumeta = -1) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = (r() - 0.5) * 0.35; E.add(g); const m = r() < 0.55 ? guix : pedra;
      caixa(w, h, d, m, 0, h / 2, 0, g); const t = w * 0.32, f = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, t]].map(([a, b]) => new THREE.Vector2(a, b))); const s = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: d, bevelEnabled: false }), m); s.position.set(0, h, -d / 2); s.castShadow = true; g.add(s);
      const l = Math.hypot(w / 2, t) + 0.16, a = Math.atan2(t, w / 2); for (const c of [-1, 1]) { const v = caixa(l, 0.07, d + 0.3, teula, 0, 0, 0, g); v.position.set((c * w) / 4 + c * 0.03, h + t / 2 + 0.03, 0); v.rotation.z = -c * a; for (let k = 0; k < Math.floor(d / 0.28); k++) { const b = caixa(l, 0.05, 0.1, teula, 0, 0, 0, g); b.position.set(v.position.x, v.position.y + 0.05, -d / 2 + 0.1 + k * 0.28); b.rotation.z = -c * a; b.castShadow = false; } }
      if (r() < 0.6) caixa(0.24, 0.7, 0.24, pedra, w * 0.25, h + t * 0.8, 0, g);
      const nx = Math.max(1, Math.floor(w / 0.85)), ny = Math.max(1, Math.floor(h / 1.15)); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const X = -w / 2 + (w * (i + 0.5)) / nx, Y = 0.7 + j * 1.1, on = llumeta === i + j * nx; if (j === 0 && i === 0) { caixa(0.46, 0.95, 0.06, fusta, X, 0.48, d / 2, g); continue; }
        caixa(0.34, 0.5, 0.05, on ? finestra : buit, X, Y, d / 2, g).castShadow = false; caixa(0.46, 0.05, 0.12, pedra, X, Y - 0.28, d / 2 + 0.02, g); for (const c of [-1, 1]) caixa(0.17, 0.52, 0.04, fusta, X + c * 0.26, Y, d / 2 + 0.04, g); if (on) { const b = brilla('#ffb45a', 1.7, 0.6, 0, 0, 0); g.add(b); b.position.set(X, Y, d / 2 + 0.2); const l = new THREE.PointLight('#ffb45a', 4, 4, 1.6); g.add(l); l.position.set(X, Y, d / 2 + 0.6); this.mous.push((t) => { const k = this.llumFinestra ?? (this.morse < 0 ? 1 : senyal(t - this.morse)); finestra.color.copy(encesa.color).multiplyScalar(0.06 + 0.94 * k); (b.material as THREE.SpriteMaterial).opacity = (0.45 + Math.sin(t * 2.3) * 0.05 + Math.sin(t * 7.1) * 0.03) * k; l.intensity = 4 * k; }); } }
    };
    for (const [x, z, w, h, d, l] of [[-9.5, -4, 2.4, 2.2, 2, -1], [-6.4, -3, 2.2, 2.8, 2, -1], [-3.4, -4.6, 2.6, 2.3, 2.2, -1], [-0.6, -2.7, 2.1, 2.5, 1.9, -1], [2.1, -4.2, 2.5, 3.2, 2.2, -1], [4.9, -2.6, 2.3, 2.3, 1.9, 1], [10.6, -3.4, 2.2, 2.4, 2, -1], [-8, -9, 2.8, 3, 2.2, -1], [-2, -9.4, 3, 2.7, 2.2, -1], [1.4, -10.5, 2.6, 3.4, 2, -1], [4.6, -9, 2.9, 3, 2.2, -1], [10.9, -9.5, 2.8, 3.1, 2.2, -1], [-5, -14, 3, 3.6, 2, -1], [3.4, -15, 3, 3.5, 2, -1], [7, -14.5, 3, 3, 2, -1]] as const) casa(x, z, w, h, d, l);
    // (la torre del poble: la Kessel hi va posar un respirador a dalt, que és l'única cosa que surt de l'aigua)
    { const x = 9.2, z = -5.4, y0 = 6.1, y1 = 7.75; caixa(1.5, 6, 1.5, pedra, x, 3, z); caixa(1.7, 0.14, 1.7, formigo, x, 5.05, z); caixa(1.74, 0.16, 1.74, formigo, x, 6.06, z); caixa(2.6, 3, 4, guix, x + 0.4, 1.5, z - 2.6); caixa(2.8, 0.1, 4.1, teula, x + 0.4, 3.05, z - 2.6);
      for (const y of [1.8, 3.6]) caixa(0.22, 0.6, 0.05, buit, x, y, z + 0.76).castShadow = false;
      caixa(1.16, y1 - y0, 1.16, buit, x, (y0 + y1) / 2, z).castShadow = false; for (const a of [-1, 1]) for (const b of [-1, 1]) caixa(0.13, y1 - y0, 0.13, ferro, x + a * 0.67, (y0 + y1) / 2, z + b * 0.67);
      for (let k = 0; k < 7; k++) { const y = y0 + 0.24 + k * 0.2; for (const c of [-1, 1]) { const f = caixa(1.24, 0.03, 0.2, ferro, x, y, z + c * 0.66); f.rotation.x = c * 0.75; const l = caixa(0.2, 0.03, 1.24, ferro, x + c * 0.66, y, z); l.rotation.z = -c * 0.75; } }
      caixa(1.8, 0.1, 1.8, ferro, x, y1 + 0.05, z); caixa(1.3, 0.14, 1.3, fosc, x, y1 + 0.16, z); caixa(0.04, 0.42, 0.04, fosc, x - 0.55, y1 + 0.4, z + 0.4);
      const v = llum('#ff5a3a', 4); caixa(0.1, 0.1, 0.1, v, x - 0.55, y1 + 0.64, z + 0.4).castShadow = false; const h = brilla('#ff5436', 0.9, 0.5, x - 0.55, y1 + 0.64, z + 0.5); this.mous.push((t) => { const k = Math.max(0, Math.sin(t * 1.6)) ** 2; v.emissiveIntensity = 0.5 + k * 4; h.material.opacity = k * 0.55; }); }

    // --- L'aigua ---
    const pell = new THREE.Mesh(new THREE.PlaneGeometry(64, 30), new THREE.ShaderMaterial({ uniforms: { ...this.u, alt: { value: cel.baix }, fonda: { value: cel.aigua }, sol: { value: cel.sol }, lluna: { value: cel.lluna } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: V, fragmentShader: `uniform float t, fosc, dia; uniform vec3 alt, fonda, sol, lluna; varying vec3 p; varying vec2 u; ${ONES}
      float rastre(vec3 s, float r, float ample){ float x = cameraPosition.x + (s.x - cameraPosition.x) * (cameraPosition.z - p.z) / (cameraPosition.z + 46.); return s.z * exp(-abs(p.x - x + r * .5) * ample) * (.15 + pow(max(0., r * .75), 2.)); }      // (el que el sol i la lluna deixen a l'aigua)
      void main(){ float lluny = smoothstep(1., -28., p.z); float r = o(vec2(p.x * 1.2, p.z * 2.6)); vec3 c = mix(fonda * .5, alt * (.82 - .34 * dia), lluny * .8 + .08 * r);
        float f = exp(-abs(p.x - 10.2 + r * .25) * 1.5) * smoothstep(-9., 0., p.z); for (int k = 0; k < 5; k++) f += .45 * exp(-abs(p.x - 11.6 + float(k) * .18 + r * .35) * 2.2) * exp(-abs(p.z + 4.4 + float(k) * 5.) * .35);
        c += f * fosc * vec3(.9, .55, .25) * (.4 + .6 * max(0., r)); c += rastre(sol, r, .55) * vec3(1., .62, .34) * .8 + rastre(lluna, r, .9) * vec3(.5, .65, .8) * .7; c += pow(max(0., r * .62), 7.) * .3; gl_FragColor = vec4(c, .86); }` })); pell.rotation.x = -Math.PI / 2; pell.position.set(12.39 - 32, NIVELL, DAVANT - 15); pell.renderOrder = 3; E.add(pell); this.baixen.push(pos(pell));
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(64, 16), new THREE.ShaderMaterial({ uniforms: { ...this.u, a: { value: cel.aigua }, b: { value: cel.fonda }, sec: { value: this.sec } }, transparent: true, depthWrite: false, vertexShader: V, fragmentShader: `uniform float t, dia, nivell; uniform vec3 a, b, sec; varying vec3 p; varying vec2 u;
      float ca(vec2 q){ float a = abs(sin(q.x * 1.6 + sin(q.y * 1.3 + t * .5) * 1.4)), b = abs(sin(q.y * 1.9 + sin(q.x * 1.4 - t * .4) * 1.5)); return pow(1. - min(a, b), 10.); }
      void main(){ float on = sin(p.x * 2.3 + t * 1.1) * .03 + sin(p.x * 5.1 - t * 1.7) * .015, d = nivell + on - p.y; if (d < 0. || (p.x > sec.x && p.x < sec.y && p.y < sec.z)) discard; float k = clamp(d / 7., 0., 1.);
        vec3 c = mix(a, b, k); c += (.6 + dia) * ca(p.xy + vec2(0., t * .04)) * .055 * (1. - k) * vec3(.55, 1., .95);
        float raig = pow(max(0., sin(p.x * .9 + p.y * .55 + sin(t * .13) * .6) * sin(p.x * .37 + p.y * .22 - t * .07)), 3.); c += raig * (.08 + .2 * dia) * (1. - k * .8) * vec3(.6, 1., .95);
        float v = smoothstep(.075, .0, d); gl_FragColor = vec4(c + v * (a + .12) * 1.6, mix(.3, .6, k) + v * .5); }` })); cara.position.set(12.39 - 32, NIVELL + 0.1 - 8, DAVANT); cara.renderOrder = 5; E.add(cara);

    // --- El títol: el nom a sobre de l'aigua i el subtítol a sota ---
    // (text, lletra, dins de l'aigua, amplada, x, i quant baixa des de la superfície)
    for (const [text, lletra, dins, AM, X, baixa] of [[T.titol.toUpperCase(), '"Saira Stencil One"', 0, 8.45, -0.85, 0], [T.subtitol, '"Saira Condensed"', 1, 5.2, -0.85, 0.25]] as const) {
      const c = document.createElement('canvas'); c.width = 2048; const x = c.getContext('2d')!; const estil = lletra.includes('Stencil') ? '' : '700 '; x.font = `${estil}400px ${lletra}`; const m0 = x.measureText(text), mida = (400 * 2030) / m0.width; x.font = `${estil}${mida}px ${lletra}`; const m = x.measureText(text), a = m.actualBoundingBoxAscent, b = m.actualBoundingBoxDescent; c.height = Math.ceil(a + b + 24);
      x.font = `${estil}${mida}px ${lletra}`; x.fillStyle = '#fff'; x.fillText(text, 9, a + 12); const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; const alt = (AM * c.height) / 2048;
      const o = new THREE.Mesh(new THREE.PlaneGeometry(AM, alt), new THREE.ShaderMaterial({ uniforms: { ...this.u, m: { value: tex } }, transparent: true, depthWrite: false, vertexShader: V, fragmentShader: `uniform sampler2D m; uniform float t, vist, dia; varying vec3 p; varying vec2 u;
        void main(){ vec2 q = u; ${dins ? 'q.x += sin(p.y * 5. + t * 1.1) * .0035; q.y += sin(p.x * 3. + t * .9) * .008;' : ''} float a = texture2D(m, q).a; vec3 c = ${dins ? 'mix(vec3(.34, .68, .64), vec3(.6, .82, .77), u.y)' : 'mix(vec3(.62, .52, .38), vec3(.74, .66, .53), u.y)'}; c = mix(c, ${dins ? 'vec3(1.22, 1.28, 1.2)' : 'vec3(.93, .93, .86)'}, dia * .85); gl_FragColor = vec4(c, a * vist * ${dins ? '.92' : '1.'}); }` }));
      o.position.set(X + AM / 2, dins ? NIVELL - baixa - alt / 2 : NIVELL + 0.1 + alt / 2, DAVANT + (dins ? -0.02 : 0.03)); o.renderOrder = dins ? 4 : 6; E.add(o);
    }

    // --- El que es mou: peixos, bombolles i una cosa molt grossa al fons ---
    const mar = new THREE.Group(); E.add(mar); const peixos = new Peixos(mar as unknown as THREE.Scene, atzar(23)); this.mous.push((t) => { mar.visible = bo.visible = this.u.nivell.value > NIVELL - 0.4; if (mar.visible) peixos.pinta(t); });
    const bg = new THREE.BufferGeometry(), bp = new Float32Array(60 * 3), bf = [...Array(60)].map(() => [r(), r(), r()]); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); const bo = new THREE.Points(bg, new THREE.PointsMaterial({ size: 0.07, map: halo, color: '#bff2ea', transparent: true, opacity: 0.6, depthWrite: false })); bo.frustumCulled = false; E.add(bo);
    this.mous.push((t) => { bf.forEach(([a, b, c], i) => { const k = (t * (0.05 + c * 0.05) + a) % 1; bp.set([[-3.2, 3.4, 9.6][i % 3] + (b - 0.5) * 0.5 + Math.sin(t + i) * 0.07, 0.3 + k * (NIVELL - 0.4), -1.2 - c * 2], i * 3); }); bg.attributes.position.needsUpdate = true; });
    const draga = new THREE.Group(), md = new THREE.MeshBasicMaterial({ color: '#04191d', fog: false, transparent: true, opacity: 0.9 }); const sil = (pts: number[][]) => { const o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), md); draga.add(o); };
    sil([[-3.6, 0], [-3, 0.9], [0.8, 1.1], [1.4, 1.7], [2.4, 1.7], [2.8, 0.9], [3.6, 0.5], [3.4, -0.5], [-3, -0.6]]); sil([[3.2, 0.3], [4.8, -0.9], [5.3, -0.6], [5.6, -1.5], [4.7, -1.6], [4.4, -1.1], [3, -0.2]]); sil([[-2.6, -0.5], [-2.2, -1.2], [1.8, -1.2], [2.2, -0.5]]); draga.scale.setScalar(1.25); E.add(draga);
    const ull = brilla('#cffff0', 2.4, 0.8, 0, 0, 0); draga.add(ull); ull.position.set(3.1, 0.6, 0.1); this.mous.push((t) => { const k = ((t - this.passa + 70) % 70) / (this.aTocar ? 22 : 34); draga.visible = k < 1 && mar.visible; draga.position.z = this.aTocar ? -6.9 : -17; draga.position.x = -20 + k * 32; draga.position.y = (this.aTocar ? 5 : 4.1) + Math.sin(t * 0.4) * 0.15; if (draga.position.x > 8) (ull.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.8 - (draga.position.x - 8) * 0.25); else (ull.material as THREE.SpriteMaterial).opacity = 0.8; md.opacity = Math.min(0.9, Math.max(0, (13 - draga.position.x) * 0.3)); });
    // --- El primer pla ---
    const [cx, cy] = PLANS.portada; for (const s of PRIMER) this.siluetes.push(this.davant.posa(s, this.primer, '#17343d', LLUNY, ([x, y], z) => { const k = (LLUNY + DAVANT - z) / LLUNY; return [cx + ULL[0] + (x - cx - ULL[0]) * k, cy + ULL[1] + (y - cy - ULL[1]) * k]; }));
    E.add(this.primer); this.ajunta(); this.feNau(llis, brilla);
    const eines: Eines = { escena: E, presa, extrudeix, tall, formigo, ferro, pedra, taca: halo, iri: this.persones.iri!, vet: this.persones.vet!, tub: this.tub, llumGaleria: this.llumGaleria, rierol: rierol.des, reixa: this.reixa, sala: this.sala, alarma: new Alarma(ferro, halo), sol: tallPoble, sec: this.sec, morse: (si) => { this.morse = si ? this.t : -1; }, finestra: (k) => { this.llumFinestra = k; }, nivell: (n) => { this.u.nivell.value = this.metaAigua = n ?? NIVELL; }, juana: this.persones.juana!, hora: (h) => { this.cel.historia = this.cel.hora = h ?? VESPRE; }, nau: (on) => { this.aMa = on; this.nau.visible = !!on; }, soterrani: null as unknown as Soterrani,
      contorn: [[[12.4, -11], [12.4, 8], [14.5, 8], [14.5, 6.9], [16.12, 2.45], [15.75, 2.45], [15.75, TERRA], [16.6, TERRA], [21.05, -11]], galeria, sala] };
    eines.soterrani = new Soterrani(eines); E.add(eines.alarma.grup, eines.soterrani.grup); this.actes = { reixes: new Reixes(eines), cop: new Cop(eines), celler: new Celler(eines), teulada: new Teulada(eines), planol: new Planol(eines), moll: new Moll(eines), espelma: new Espelma(eines), encalla: new Encalla(eines), alba: new Alba(eines), inici: new Inici(eines) };
  }

  /** La Cantimplora: rodona i plana com el que diu el nom, amb el tap a dalt i la cabina al morro. Només ve al final. */
  private feNau(llis: (c: string, r?: number, m?: number) => Std, brilla: (c: string, mida: number, op: number, x: number, y: number, z: number) => THREE.Sprite): void {
    const g = this.nau, verd = llis('#5f7a5a', 0.55, 0.45), fosc = llis('#2a3230', 0.6, 0.6), llauto = llis('#b98a45', 0.35, 0.7), vidre = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd08a').multiplyScalar(1.3), fog: false });
    const posa = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
    posa(new THREE.SphereGeometry(1, 40, 26), verd, 0, 0, 0).scale.set(1.75, 0.95, 0.75); posa(new THREE.TorusGeometry(1, 0.05, 10, 56), fosc, 0, 0, 0).scale.set(1.76, 0.96, 1); posa(new THREE.BoxGeometry(0.9, 0.3, 0.5), fosc, 0, -0.95, 0); posa(new THREE.BoxGeometry(0.75, 0.55, 0.1), fosc, -2.0, 0.12, 0, 0, 0.35);
    posa(new THREE.CylinderGeometry(0.24, 0.34, 0.4, 24), fosc, 0.55, 0.98, 0, 0, -0.2); posa(new THREE.CylinderGeometry(0.31, 0.31, 0.2, 24), llauto, 0.6, 1.22, 0, 0, -0.2);
    for (const [x, z] of [[-0.75, 0.66], [-0.25, 0.73], [0.25, 0.73]]) { posa(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 24), fosc, x, 0.12, z, Math.PI / 2); posa(new THREE.CircleGeometry(0.11, 24), vidre, x, 0.12, z + 0.06); }
    posa(new THREE.SphereGeometry(0.42, 24, 16), vidre, 1.22, 0.16, 0.3).scale.set(1, 0.75, 0.9);      // (la cabina, al morro)
    for (const s of [-1, 1]) { posa(new THREE.CylinderGeometry(0.2, 0.28, 0.5, 20), fosc, s * 1.25, -0.72, 0, 0, s * 0.2); const b = brilla('#9fe8ff', 1.1, 0.7, 0, 0, 0); g.add(b); b.position.set(s * 1.3, -1.05, 0.1); posa(new THREE.BoxGeometry(0.06, 0.5, 0.06), fosc, s * 0.5, -1.2, 0, 0, s * 0.2); }
    const l = new THREE.PointLight('#ffd9a0', 5, 7, 1.6); l.position.set(2.2, -0.6, 1.2); g.add(l); g.visible = false; this.escena.add(g); this.mous.push((t) => { const a = this.aMa; if (a) { g.position.set(a[0], a[1], a[3]); g.rotation.z = a[2]; } else { g.position.set(7.7, 8.9 + Math.sin(t * 0.9) * 0.08, -1.6); g.rotation.z = Math.sin(t * 0.7) * 0.02; } });
  }
  /** Quanta aigua hi ha a la presa en començar una escena (null: plena, com sempre), i si ja es fa de dia. */
  comesta(nivell: number | null = null, alba = false): void { this.u.nivell.value = this.metaAigua = nivell ?? NIVELL; this.cel.historia = alba ? ALBA : VESPRE; if (alba) this.cel.hora = ALBA; this.nau.visible = false; }
  buida(): void { this.metaAigua = -0.3; }
  /** Totes tres, al moll, i la Cantimplora que les ha vingut a buscar. */
  moll(): void { this.nau.visible = true; this.aGaleria = []; this.fora.clear(); this.posa([['vet', 10.75, 7.27, -1], ['juana', 11.35, 7.27, -1], ['iri', 11.95, 7.27, -1]]); }

  /** Tot el que no es mou i és del mateix material, en una sola malla. */
  private ajunta(): void {
    this.escena.updateMatrixWorld(true); const grups = new Map<string, THREE.Mesh[]>();
    this.escena.traverse((o) => { if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial) || o.material.transparent) return; for (let q = o.parent; q; q = q.parent) if (q === this.reixa) return; const k = `${o.material.uuid}|${o.castShadow}`; grups.set(k, [...(grups.get(k) ?? []), o]); });
    for (const os of grups.values()) {
      if (os.length < 2) continue;
      const gs = os.map((o) => { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld); g.clearGroups(); return g; });
      const j = new THREE.Mesh(mergeGeometries(gs), os[0].material); j.castShadow = os[0].castShadow; j.receiveShadow = true; for (const o of os) { o.removeFromParent(); o.geometry.dispose(); } for (const g of gs) g.dispose(); this.escena.add(j);
    }
  }

  private actes!: Record<NomActe, Acte>; private enActe: Acte | null = null; private fiActe: () => void = () => {};
  /** Una escena sencera, que porta la càmera i les persones pel seu compte. Torna quan s'acaba, o quan es crida `treuActe()`. */
  acte(nom: NomActe, veu: Veu): Promise<void> { const a = this.actes[nom]; this.cap = 'fons'; this.passa = this.t - 36; this.posa([]); this.enActe = a; a.entra(veu); this.ara = a.camera(); return new Promise((ok) => { this.fiActe = ok; }); }
  /** (quan ja és fosc) */
  treuActe(): void { this.enActe?.surt(); this.enActe = null; }
  acabaActe(): void { const a = this.enActe; if (a) a.t = Math.max(a.t, a.dura); this.fiActe(); }      // (si se la salten, queda en el darrer pla: al final, és on surten els crèdits)

  /** Posa-ho tot com toca: la reixa amunt o avall, i qui es veu a fora. */
  entra(oberta: boolean, iri = true, vet = true): void {
    this.treuActe();
    this.morse = -1; this.llumFinestra = null;
    this.oberta = this.meta = oberta ? 1 : 0; this.cau = 0; this.aGaleria = []; this.fora.clear(); this.posa([...(vet ? [['vet', 11.35, 7.27, 1] as const] : []), ...(iri ? [['iri', 18, TERRA, -1] as const] : [])]);
  }
  /** Qui es veu, i on. Les altres surten de l'escena. */
  private posa(qui: (readonly ['iri' | 'vet' | 'juana', x: number, y: number, cara: 1 | -1, z?: number])[]): void {
    for (const p of Object.values(this.persones)) if (p.grup.parent === this.escena) p.grup.removeFromParent();
    this.gent = qui.map(([q, x, y, cara, z = 0]) => { const p = this.persones[q]!, g = { p, x, y, cara, z }; this.escena.add(p.grup); p.grup.visible = true; p.trepitja = p.sona = p.calla = () => {}; p.teletransporta(this.gest(g)); return g; });
  }
  /** Qui hi ha a la galeria de la presa. Mentre estan separades, la de la Vet no és la de l'Iri: té la llum més freda. */
  galeria(qui: ('iri' | 'vet')[]): void {
    for (const q of qui) this.fora.delete(q); this.aGaleria = qui; this.recol();
    const freda = qui.length === 1 && qui[0] === 'vet'; this.tub.emissive.set(freda ? '#cfe6dc' : '#ffd9a0'); this.llumGaleria.color.set(freda ? '#a9cfc4' : '#f0b068');
  }
  /** Lluny de la galeria: l'Iri al poble i la Vet a la sala de les màquines. Hi són tota l'escena, i es veuen des dels plans que les agafen. */
  lluny(q: 'iri' | 'vet'): void { if (this.fora.has(q)) return; this.fora.add(q); this.aGaleria = this.aGaleria.filter((x) => x !== q); this.recol(); }
  private aGaleria: ('iri' | 'vet')[] = []; private fora = new Set<'iri' | 'vet'>();
  private recol(): void {
    const Y = 3.5, Z = -1.1, g = this.aGaleria, a = (q: 'iri' | 'vet', x: number, y: number, cara: 1 | -1, z: number) => [q, x, y, cara, z] as const;
    this.posa([...(g.length > 1 ? [a('iri', 13.5, Y, 1, Z), a('vet', 14.15, Y, -1, Z)] : g[0] === 'vet' ? [a('vet', 14, Y, -1, Z)] : g[0] === 'iri' ? [a('iri', 13.6, Y, 1, Z)] : []),
      ...[...this.fora].map((q) => (q === 'iri' ? a('iri', 6.5, 0.32, -1, -0.9) : a('vet', 14.2, -2.4, 1, -1)))]);
  }
  private gest(g: { x: number; y: number; cara: 1 | -1 }) { return { prepara: false, espera: false, pes: 1, puja: null, x: g.x, y: g.y, z: 0, rumb: null, cara: g.cara, terra: true, vy: 0, empeny: false, vora: null, girat: false, mal: '', mira: null, toca: null } as Parameters<Persona['anima']>[0]; }
  mira(p: Pla, alMoment = false): void { this.cap = p; if (p === 'fons' || p === 'prop') { this.passa = this.t - (p === 'prop' ? 9.8 : 20); this.aTocar = p === 'prop'; } if (alMoment) { this.ara = [...PLANS[p]]; this.cel.comenca(); } }
  /** Canvia de pla de cop, sense lliscar (darrere d'un fos a negre). */
  talla(p: Pla): void { this.mira(p); this.ara = [...PLANS[p]]; }
  /** Tot tremola una estona (la Draga, que passa). */
  sacseja(segons: number): void { this.tremola = segons; }
  /** La finestra encesa fa pampallugues: tres de curtes, tres de llargues, tres de curtes, i torna a començar. */
  falla(): void { this.morse = this.t; }
  obre(si: boolean): void { this.meta = si ? 1 : 0; this.cau = 0; if (!si) this.tremola = 0; }

  pinta(dt: number, aspecte: number): void {
    const t = (this.t += dt); this.u.t.value = t; this.u.vist.value += ((this.cap === 'portada' ? 1 : 0) - this.u.vist.value) * Math.min(1, dt * 5);
    if (this.meta) this.oberta = Math.min(1, this.oberta + dt * 0.8); else if (this.oberta > 0) { this.cau += dt * 16; this.oberta = Math.max(0, this.oberta - this.cau * dt); if (!this.oberta) this.tremola = 0.5; }
    this.reixa.position.y = TERRA + 0.63 + this.oberta * 1.12; this.tremola = Math.max(0, this.tremola - dt);
    this.cel.passa(t, dt, this.cap === 'portada'); this.u.fosc.value = this.cel.nums.llums;
    { const d = this.metaAigua - this.u.nivell.value; this.u.nivell.value += Math.sign(d) * Math.min(Math.abs(d), dt * 0.9); for (const q of this.baixen) q.o.position.y = q.y + this.u.nivell.value - NIVELL; }
    for (const m of this.mous) m(t, dt); for (const g of this.gent) { g.p.anima(this.gest(g), dt); g.p.grup.position.z = g.z; }
    const k = 1 - Math.exp(-dt * 2.2); PLANS[this.cap].forEach((v, i) => { this.ara[i] += (v - this.ara[i]) * k; });
    const a = this.enActe; if (a) { a.pas(a.t < a.dura + 2 ? dt : 0); this.ara = a.camera(); if (a.t >= a.dura) this.fiActe(); }
    const [x, y, alt] = this.ara, h = Math.max(alt, (alt * 1.74) / aspecte), w = h * aspecte, d = h / 2 / TAN, s = Math.min(0.5, this.tremola) * 0.06, e = alt / PLANS.portada[2];
    // (la càmera va i ve a poc a poc, i segueix una mica el ratolí; el tall no es mou de lloc)
    const meta = [Math.sin(t * 0.11) * 1.3 + this.ratoli[0] * 1.5, Math.sin(t * 0.073) * 0.35 + this.ratoli[1] * 0.6]; this.gir.forEach((v, i) => { this.gir[i] = v + (meta[i] - v) * (1 - Math.exp(-dt * 1.8)); });
    const cx = x + (Math.random() - 0.5) * s, cy = y + (Math.random() - 0.5) * s, ux = x + (ULL[0] * (a ? a.ull() : 1) + this.gir[0] * (a ? 0.35 : 1)) * e, uy = y + (ULL[1] + this.gir[1]) * e, n = this.cam.near / d;
    this.cam.aspect = aspecte; this.cam.position.set(ux, uy, d + DAVANT); this.cam.rotation.set(0, 0, 0);
    this.cam.projectionMatrix.makePerspective((cx - w / 2 - ux) * n, (cx + w / 2 - ux) * n, (cy + h / 2 - uy) * n, (cy - h / 2 - uy) * n, this.cam.near, this.cam.far, this.cam.coordinateSystem); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    this.primer.position.x = w / 2 - (PLANS.portada[2] * AMPLE) / 2; this.primer.visible = this.u.vist.value > 0.01; for (const m of this.siluetes) m.opacity = this.u.vist.value;
    const f = this.escena.fog as THREE.Fog; f.near = d + 1; f.far = d + 46;
  }
}
