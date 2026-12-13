/**
 * L'Iri i la Vet: el model és a public/models i els moviments es calculen aquí, sense animacions gravades. Així els peus
 * toquen on toca (el pas va amb el que avança de debò), les mans van a la caixa o a la palanca, i la trena penja.
 * Unitats del cos: alçada 1 (ESCALA el porta a les caselles). Al model, +Z és endavant i +Y amunt.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ESCALA = 0.93;
export interface Gest {
  x: number; y: number; cara: 1 | -1; terra: boolean; vy: number; empeny: boolean; vora: boolean; girat: boolean;
  mal: '' | 'aigua' | 'caiguda' | 'vista'; mira: [number, number] | null; toca: [number, number] | null;
}
type Os = { os: THREE.Bone; repos: THREE.Quaternion; pare: THREE.Quaternion; inv: THREE.Quaternion };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const D = new THREE.Quaternion(), T = new THREE.Quaternion();
const MALUC = 0.49, TURMELL = 0.065, CUIXA = 0.221, CAMA = 0.206, BRAC = 0.1475, AVANT = 0.175;
const suau = (a: number, b: number, v: number, dt: number) => a + (b - a) * (1 - Math.exp(-v * dt));

/** Els dos angles d'una cadena de dos ossos (davant és positiu) perquè la punta arribi a (endavant, avall). */
function dosOssos(f: number, b: number, l1: number, l2: number, plega: 1 | -1): [number, number] {
  const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(f, b)));
  const a = Math.acos(THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const k = Math.PI - Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  return [Math.atan2(f, b) + plega * a, -plega * k];
}

export class Persona {
  grup = new THREE.Group();
  private cos = new THREE.Group();
  private ossos = new Map<string, Os>();
  private fase = 0; private t = 0; private gir = Math.PI / 2; private cap = 0; private quieta = 0;
  private corre = 0; private push = 0; private aire = 0; private cau = 0; private ajup = 0; private balanc = 0; private ma = 0; private salta = 0; private ofega = 0; private alto = 0; private vora = 0;
  private xAbans = 0; private vel = 0; private terraAbans = true; private vyAbans = 0;
  private trena = [0, 0, 0, 0]; private trenaV = [0, 0, 0, 0];

  private constructor(gltf: THREE.Group) {
    this.cos.add(gltf); this.cos.scale.setScalar(ESCALA); this.grup.add(this.cos);
    gltf.updateMatrixWorld(true);
    gltf.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        // (una mica de claror pròpia: no s'ha de perdre mai a l'ombra)
        const m = o.material as THREE.MeshStandardMaterial; m.emissive.copy(m.color); m.emissiveIntensity = 0.16;
      }
      if (!(o instanceof THREE.Bone)) return;
      const pare = o.parent!.getWorldQuaternion(new THREE.Quaternion());
      this.ossos.set(o.name, { os: o, repos: o.quaternion.clone(), pare, inv: pare.clone().invert() });
    });
  }
  static async carrega(qui: string): Promise<Persona> { return new Persona((await new GLTFLoader().loadAsync(`models/${qui}.glb`)).scene); }

  /** Gira un os respecte del seu repòs, amb els eixos del model: endavant (X), de costat (Z) i sobre si mateix (Y). */
  private posa(nom: string, endavant: number, costat = 0, volta = 0): void {
    const o = this.ossos.get(nom); if (!o) return;
    D.setFromAxisAngle(X, -endavant);
    if (costat) D.multiply(T.setFromAxisAngle(Z, costat));
    if (volta) D.multiply(T.setFromAxisAngle(Y, volta));
    o.os.quaternion.copy(o.inv).multiply(D).multiply(o.pare).multiply(o.repos);
  }

  teletransporta(g: Gest): void { this.xAbans = g.x; this.vel = 0; this.gir = (g.cara * Math.PI) / 2; this.terraAbans = g.terra; this.ajup = 0; }

  anima(g: Gest, dt: number): void {
    if (dt <= 0) return;
    this.t += dt;
    const dx = g.x - this.xAbans; this.xAbans = g.x;
    this.vel = suau(this.vel, Math.abs(dx) > 1 ? 0 : dx / dt, 22, dt);
    const v = Math.abs(this.vel), mou = g.terra && v > 0.25;
    if (g.terra && !this.terraAbans) this.ajup = Math.min(1, 0.35 + Math.abs(this.vyAbans) * 0.07);
    if (!g.terra && this.terraAbans && g.vy > 2) this.salta = this.salta > 0.5 ? 0 : 1;
    this.terraAbans = g.terra; this.vyAbans = g.vy;
    const a = (k: 'corre' | 'push' | 'aire' | 'cau' | 'balanc' | 'ma' | 'ofega' | 'alto' | 'vora', meta: number, r = 16) => { this[k] = suau(this[k], meta, r, dt); return this[k]; };
    const corre = a('corre', mou && !g.empeny ? Math.min(1, v / 2.6) : 0), push = a('push', g.empeny ? 1 : 0, 13);
    const aire = a('aire', g.terra ? 0 : 1, 20), cau = a('cau', !g.terra && g.vy < -1 ? 1 : 0, 9), ofega = a('ofega', g.mal === 'aigua' ? 1 : 0, 6), alto = a('alto', g.mal === 'vista' ? 1 : 0, 14);
    const ma = a('ma', g.toca && g.terra ? 1 : 0, 14), vora = a('vora', g.vora ? 1 : 0, 10);
    this.ajup = suau(this.ajup, g.mal === 'caiguda' ? 1.5 : 0, g.mal === 'caiguda' ? 20 : 7, dt);
    this.quieta = mou || !g.terra || g.empeny ? 0 : this.quieta + dt;
    const repos = Math.min(1, this.quieta * 2) * (1 - ma);
    this.fase = (this.fase + (v * dt) / ESCALA / (push > 0.5 ? 0.62 : 1.34)) % 1;
    const f = this.fase * Math.PI * 2, respira = Math.sin(this.t * 1.9);

    // --- Maluc: puja i baixa amb el pas, s'ajup en caure a terra ---
    const baixa = corre * (0.032 + 0.022 * Math.cos(f * 2 + 0.6)) + push * 0.055 + this.ajup * 0.13 + aire * 0.01 + repos * (0.006 + 0.003 * respira) + vora * 0.03 + alto * 0.02;
    const inclina = corre * 0.2 + push * 0.4 - vora * 0.22 + this.ajup * 0.4 + aire * (0.12 - cau * 0.2) - alto * 0.08 + ma * 0.12;
    this.grup.position.set(g.x, g.y, 0);
    this.cos.position.y = -baixa * ESCALA;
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
      let x = ix * (1 - corre) + fx * corre, y = h * corre, r = peu * corre;
      x += (pf - x) * push; y += (ph - y) * push; r += (-0.25 - r) * push;
      x += ((n === 'E' ? 0.1 : -0.06) - x) * vora; y *= 1 - vora;
      x += (ax - x) * aire; y += (ah - y) * aire; r += (-0.5 - r) * aire;
      const xut = ofega * Math.sin(this.t * 14 + (n === 'E' ? 0 : Math.PI)) * 0.12;
      const [c, g2] = dosOssos(x + xut, MALUC - TURMELL - baixa - y, CUIXA, CAMA, 1);
      const obre = (n === 'E' ? 1 : -1) * (0.05 + this.ajup * 0.15) * (1 - corre);
      this.posa('cuixa' + n, c, obre); this.posa('cama' + n, g2); this.posa('peu' + n, -(c + g2) + r);
    };
    cama('E', this.fase); cama('D', this.fase + 0.5);
    // --- Tronc: s'inclina i gira en contra de les cames ---
    const gira = Math.sin(f) * 0.2 * corre + Math.sin(f) * 0.06 * push;
    this.posa('maluc', -inclina * 0.25, 0, -gira * 0.5); 
    for (const n of ['E', 'D'] as const) { const o = this.ossos.get('cuixa' + n)!; D.setFromAxisAngle(X, -inclina * 0.25); T.copy(o.inv).multiply(D).multiply(o.pare); o.os.quaternion.premultiply(T); }
    this.posa('tronc', -inclina * 0.45 + repos * 0.012 * respira, 0, gira * 0.7);
    this.posa('pit', -inclina * 0.4 - repos * 0.02 * respira - push * 0.06, 0, gira * 0.8);
    // --- Cap: mira endavant, o cap al que li crida l'atenció ---
    const inc = inclina * 1.1;
    let mirada = 0, amunt = 0;
    if (g.mira && repos > 0.2) { const mx = (g.mira[0] - g.x) * g.cara, my = g.mira[1] - g.y - 0.8; mirada = mx < -0.2 ? 1.0 : 0; amunt = THREE.MathUtils.clamp(Math.atan2(my, Math.abs(mx) + 0.4), -0.6, 0.6); }
    if (this.quieta > 5) { mirada += Math.sin(this.t * 0.5) * 0.55; amunt += Math.sin(this.t * 0.33) * 0.15; }
    this.cap = suau(this.cap, mirada, 5, dt);
    this.balanc = suau(this.balanc, amunt, 6, dt);
    this.posa('coll', inc * 0.35 + this.balanc * 0.3, 0, this.cap * 0.35 * g.cara);
    this.posa('cap', inc * 0.5 + this.balanc * 0.6 - cau * 0.3 - push * 0.15 + corre * 0.03 * Math.cos(f * 2), 0, this.cap * 0.55 * g.cara);
    // --- Braços ---
    const espatlla = 0.775 - baixa, alS = Math.sin(inclina * 0.85) * 0.3;
    const brac = (n: 'E' | 'D') => {
      const s = n === 'E' ? 1 : -1, osc = -Math.sin(f + (n === 'E' ? 0 : Math.PI) + 0.5);
      let b = repos * 0.03 * respira + 0.03 + corre * (osc * 0.75 - 0.1), c = 0.16 + corre * (1.25 + osc * 0.3), o = 0.07 + corre * 0.07;
      const mescla = (k: number, B: number, C: number, O: number) => { b += (B - b) * k; c += (C - c) * k; o += (O - o) * k; };
      mescla(aire, 0.75 + cau * 0.9 + s * 0.25, 0.85 - cau * 0.35, 0.3 + cau * 0.45);
      mescla(Math.min(1, this.ajup), 0.35, 0.9, 0.25);
      mescla(vora, 0.6 + Math.sin(this.t * 11 + s) * 0.5, 0.3, 1.1);
      if (push > 0.01) { const [B, C] = dosOssos(0.262 - alS, espatlla - 0.64 - push * 0.02, BRAC, AVANT, -1); mescla(push, B + inclina, C, 0.02); }
      if (ma > 0.01 && n === 'D' && g.toca) { const [B, C] = dosOssos(THREE.MathUtils.clamp(((g.toca[0] - g.x) * g.cara) / ESCALA, 0.08, 0.32), espatlla - (g.toca[1] - g.y) / ESCALA, BRAC, AVANT, -1); mescla(ma, B + inclina, C, 0.05); }
      mescla(ofega, 2.5 + Math.sin(this.t * 10 + s) * 0.4, 0.5, 0.3);
      mescla(alto, 2.2, 1.3, 0.45);
      this.posa('brac' + n, b, s * o); this.posa('avant' + n, c); this.posa('ma' + n, push * -1.1 + ma * -0.3);
    };
    brac('E'); brac('D');
    // --- Girar-se: per davant, de cara a qui juga ---
    const meta = g.cara * (Math.PI / 2 - repos * 0.42 * (g.vora ? 0 : g.girat ? -1 : 1));
    this.gir = suau(this.gir, meta, 15, dt);
    this.grup.rotation.set(0, this.gir, 0);
    // --- La trena: quatre trossos que pengen i van tard ---
    const empenta = THREE.MathUtils.clamp(v * 0.28 - g.vy * 0.07, -0.5, 1.3);
    for (let i = 0; i < 4; i++) {
      const obj = i ? this.trena[i - 1] : -empenta - inclina * 0.3;
      this.trenaV[i] += ((obj - this.trena[i]) * (150 - i * 22) - this.trenaV[i] * 13) * dt;
      this.trena[i] += this.trenaV[i] * dt;
      this.posa(`trena${i + 1}`, (i ? this.trena[i] - this.trena[i - 1] : this.trena[0]) * (i ? 1 : 0.75), Math.sin(f) * 0.07 * corre);
    }
  }
}
