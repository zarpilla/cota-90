/**
 * El que hi ha sota el poble, per a les escenes que hi passen (src/celler.ts, src/teulada.ts): el terra tallat amb un túnel que ve de la
 * presa i un celler sota la casa de la Juana, amb bótes, un prestatge, l'escala de la trapa i un sostre de taulons. Per les escletxes hi
 * entra la llum de dalt: la càlida, la de la finestra; la freda, la de la Draga.
 */
import * as THREE from 'three';
import { ajunta, atzar } from './acte.ts';

type Std = THREE.MeshStandardMaterial;
export const FONS = -3.95, SOSTRE_T = -2.35, CELLER = [4.3, 8.1], SOSTRE_C = -0.4, POU_X = 12.95;
const CALIDA = new THREE.Color('#ffbf70'), FREDA = new THREE.Color('#bff4ff');
interface Peces { extrudeix: (pts: number[][], forats: number[][][], d: number, m: THREE.Material | THREE.Material[], z: number) => THREE.Mesh; tall: Std; formigo: Std; pedra: Std; ferro: Std; taca: THREE.Texture; sol: THREE.Mesh; sec: THREE.Vector3 }

export class Soterrani {
  grup = new THREE.Group(); bombetes: { m: Std; l: THREE.PointLight }[] = [];
  private sol: THREE.Mesh; private sostre: Std; private llumC: THREE.PointLight; private color = { value: new THREE.Color() }; private gotes: THREE.Points; private gotDe: number[][] = [];

  constructor(private e: Peces) {
    const g = this.grup, r = atzar(53), fosc = new THREE.MeshStandardMaterial({ color: '#1c2224', roughness: 0.7, metalness: 0.5 }), fusta = new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.9 });
    const caixa = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D = g, ombra = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = ombra; o.receiveShadow = true; pare.add(o); return o; };
    const paret = (x0: number, x1: number, y0: number, y1: number, z: number, m: THREE.Material) => { const q = new THREE.PlaneGeometry(x1 - x0, y1 - y0), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x0 + u.getX(i) * (x1 - x0)) * 0.22, (y0 + u.getY(i) * (y1 - y0)) * 0.22); const o = new THREE.Mesh(q, m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); o.receiveShadow = true; g.add(o); return o; };
    const llum = (c: string, i: number) => new THREE.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: i });
    // --- El terra del poble, amb el túnel i el celler a dins ---
    this.sol = e.extrudeix([[-40, -12], [12.4, -12], [12.4, FONS], [CELLER[0], FONS], [CELLER[0], SOSTRE_C], [CELLER[1], SOSTRE_C], [CELLER[1], SOSTRE_T], [12.4, SOSTRE_T], [12.4, 0.1], [9, 0.22], [5, 0], [1, 0.25], [-5, 0.05], [-40, 0.3]], [], 3, [e.tall, e.tall], 1 - 3.02); this.sol.visible = false;
    paret(CELLER[1], POU_X, FONS, SOSTRE_T, -1.6, e.formigo); paret(CELLER[0], CELLER[1], FONS, SOSTRE_C, -1.95, e.pedra);
    // (el túnel: dues bombetes velles amb reixeta, i dos tubs)
    for (const x of [11.0, 9.0]) { const m = llum('#d8ecd8', 2.2); caixa(0.1, 0.12, 0.1, m, x, SOSTRE_T - 0.1, -1.2, g, false); caixa(0.16, 0.03, 0.16, fosc, x, SOSTRE_T - 0.03, -1.2); const l = new THREE.PointLight('#b9d0c8', 2.4, 3.2, 1.6); l.position.set(x, SOSTRE_T - 0.35, -0.6); g.add(l); this.bombetes.push({ m, l }); }
    for (let k = 0; k < 2; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, POU_X + 0.7 - CELLER[1], 8), e.ferro); c.rotation.z = Math.PI / 2; c.position.set((POU_X + 0.7 + CELLER[1]) / 2, SOSTRE_T - 0.2 - k * 0.12, -1.5); g.add(c); }
    // --- El celler: bótes, un prestatge, una escala fins a la trapa i el sostre de taulons ---
    for (const [x, y, rad] of [[4.75, FONS + 0.33, 0.33], [5.4, FONS + 0.33, 0.33], [5.07, FONS + 0.92, 0.3]] as const) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.75, 16), fusta); o.rotation.x = Math.PI / 2; o.position.set(x, y, -1.3); o.castShadow = o.receiveShadow = true; g.add(o); for (const dz of [-0.25, 0.25]) { const c = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.005, 0.015, 6, 20), fosc); c.position.set(x, y, -1.3 + dz); g.add(c); } }
    for (const y of [FONS + 1.2, FONS + 1.9]) caixa(1.2, 0.05, 0.35, fusta, 7.4, y, -1.72); for (let k = 0; k < 7; k++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.2 + r() * 0.1, 10), new THREE.MeshStandardMaterial({ color: ['#5c7a52', '#7a6040', '#9ab0a4'][k % 3], roughness: 0.3, transparent: true, opacity: 0.85 })); o.position.set(6.95 + k * 0.15, (k < 4 ? FONS + 1.2 : FONS + 1.9) + 0.13, -1.7); g.add(o); }
    const esc = new THREE.Group(); esc.position.set(7.3, FONS, -1.25); esc.rotation.z = 0.28; g.add(esc); for (const z of [-0.25, 0.25]) caixa(0.07, 3.6, 0.06, fusta, 0, 1.8, z, esc); for (let k = 0; k < 10; k++) caixa(0.05, 0.04, 0.5, fusta, 0, 0.3 + k * 0.36, 0, esc);
    this.sostre = llum('#ffbf70', 0); caixa(CELLER[1] - CELLER[0], 0.02, 2.9, this.sostre, (CELLER[0] + CELLER[1]) / 2, SOSTRE_C - 0.02, -0.5, g, false);
    for (let x = CELLER[0] + 0.05; x < CELLER[1]; x += 0.34) caixa(0.3, 0.05, 2.95, fusta, x + 0.15, SOSTRE_C - 0.06, -0.5, g, false); for (const x of [4.9, 6.1, 7.3]) caixa(0.14, 0.16, 2.95, fusta, x, SOSTRE_C - 0.16, -0.5);
    caixa(0.62, 0.04, 0.62, fusta, 6.37, SOSTRE_C - 0.1, -1.25, g, false);      // (la trapa)
    this.llumC = new THREE.PointLight('#ffb866', 0, 4.5, 1.5); this.llumC.position.set(6.3, SOSTRE_C - 0.5, -0.3); g.add(this.llumC);
    const freda = new THREE.PointLight('#7c98a0', 1.6, 5, 1.6); freda.position.set(6.8, FONS + 1.6, 0.6); g.add(freda);
    // (els feixos de llum que baixen de les escletxes, amb pols)
    const feix = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: this.color }, vertexShader: 'varying vec2 u; varying vec3 p; void main(){ u = uv; vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 c; varying vec2 u; varying vec3 p; void main(){ float a = .2 * pow(u.y, 1.4) * smoothstep(0., .35, u.x) * smoothstep(1., .65, u.x) * (.75 + .25 * sin(p.y * 9. + p.x * 20.)); gl_FragColor = vec4(c * a, 1.); }' });
    for (const [x, w, rz] of [[5.71, 0.09, 0.12], [6.05, 0.07, 0.1], [6.73, 0.12, 0.13], [7.07, 0.06, 0.09]] as const) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w * 3, SOSTRE_C - FONS).translate(0, -(SOSTRE_C - FONS) / 2, 0), feix); o.position.set(x, SOSTRE_C - 0.06, -0.55); o.rotation.z = rz; o.renderOrder = 8; g.add(o); }
    // (les gotes que cauen del sostre)
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3)); this.gotes = new THREE.Points(q, new THREE.PointsMaterial({ size: 0.045, map: e.taca, color: '#bfe6e6', transparent: true, opacity: 0.8, depthWrite: false })); this.gotes.frustumCulled = false; this.gotes.renderOrder = 8; g.add(this.gotes);
    for (let i = 0; i < 10; i++) this.gotDe.push([CELLER[0] + 0.4 + r() * (CELLER[1] - CELLER[0] - 0.8), -1.4 + r() * 2, r() * 3, 1.6 + r() * 1.6]);
    ajunta(g, []); g.visible = false;
  }

  /** Es veu, en lloc del terra de sempre (i la cara de l'aigua no tenyeix el tall), o torna a ser com era. */
  mostra(si: boolean): void { const { e } = this; this.grup.visible = this.sol.visible = si; e.sol.visible = !si; if (si) e.sec.set(-60, 12.45, -0.02); else e.sec.set(0, 0, -99); this.llum(0, 0); }
  /** Quanta llum entra per les escletxes: la càlida, de la finestra, i la freda, de la Draga. */
  llum(calida: number, freda: number): void {
    const c = this.color.value.copy(CALIDA).multiplyScalar(calida).add(FREDA.clone().multiplyScalar(freda)), k = Math.max(calida, freda);
    this.sostre.emissive.copy(c); this.sostre.emissiveIntensity = 3.2; this.llumC.color.copy(c).multiplyScalar(1 / Math.max(k, 0.001)); this.llumC.intensity = 9 * k;
  }
  /** Les gotes: `t`, el rellotge de l'escena; `mes`, quantes més en cauen (si alguna cosa ho sacseja). */
  goteja(t: number, si: boolean, mes = 1): void { const p = this.gotes.geometry.attributes.position; this.gotDe.forEach(([x, z, d, v], i) => { const s = (t * 0.55 * mes + d) % 2.2, y = SOSTRE_C - 0.08 - v * s * s; p.setXYZ(i, x, si && y > FONS ? y : -50, z); }); p.needsUpdate = true; }
}
