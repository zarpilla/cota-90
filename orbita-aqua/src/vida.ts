/**
 * El que es mou a cada sala sense que ningú hi faci res, com a la 90 (src/vida.ts): cables i eines que pengen, vapor, gotes, ventiladors,
 * pantalles i, per fora, naus i trossos de gel. Cada tram diu què hi ha i on al camp `vida`. No toca mai les regles del joc.
 *
 * El que penja, el que cau i el vapor van amb la gravetat del tram, com els llums: en girar-la, se'n van tots cap a l'altra banda.
 */
import * as THREE from 'three';
import { fesPantalla, fesVentilador } from '@resclosa/comu.ts';
import { AVALL, type G, type Mon } from './mon.ts';

const { sin, min, max, hypot, random, PI } = Math;
/** `a`: on és, en [columna, fila] del mapa (amb decimals). `k`: la mida, o la llargada del que penja. */
export interface Cosa { que: 'llum' | 'cable' | 'eina' | 'gotes' | 'vapor' | 'ventilador' | 'pantalla' | 'nau' | 'satellit' | 'gel' | 'manega'; a: [number, number]; k?: number }
export type SoVida = 'espurna' | 'vapor' | 'brunzit';
interface Eines {
  mats: Record<'ferro' | 'acer' | 'fosc' | 'groc', THREE.Material>; halo: THREE.Texture; fons: number;
  /** Una espurna o un esquitx que surt de (x, y, z) i cau cap on toca. */ espurna: (x: number, y: number, z: number, vx: number, vy: number, g: G) => void; esquitx: (x: number, y: number, z: number, vx: number, vy: number, g: G) => void;
  sona: (que: SoVida) => void;
  /** El llum que penja més a prop de (x, y). */ llum: (x: number, y: number) => { e: number; aire: number };
}
/** El que sap cada cosa a cada fotograma. `ax`, `ay`: cap on cau tot (0, 0 si no hi ha gravetat). */
interface Ara { t: number; dt: number; g: G; /** És a la sala on és (o no: es veu, però no se sent). */ aqui: boolean; ax: number; ay: number; ull: THREE.Vector3 }
type Viu = (a: Ara) => void;

/** Una corda que penja de (x, y): nusos units per trams iguals, que cauen cap on toca i no entren a les parets. */
class Corda {
  p: number[][]; o: THREE.InstancedMesh; private l: number; private resta = 0; private f = random() * 9;
  private static M = new THREE.Matrix4(); private static Q = new THREE.Quaternion(); private static V = new THREE.Vector3(); private static S = new THREE.Vector3(1, 1, 1); private static D = new THREE.Vector3(); private static Y = new THREE.Vector3(0, 1, 0);
  constructor(private m: Mon, private x: number, private y: number, private z: number, llarg: number, gruix: number, mat: THREE.Material, g: G) {
    const n = max(4, Math.round(llarg / 0.13)), D = g < 0 ? [0.6, -0.8] : AVALL[g]; this.l = llarg / n; this.p = [...Array(n + 1)].map((_, i) => { const px = x + D[0] * i * this.l, py = y + D[1] * i * this.l; return [px, py, px, py]; });
    this.o = new THREE.InstancedMesh(new THREE.CapsuleGeometry(gruix, this.l, 3, 7), mat, n); this.o.castShadow = true; this.o.frustumCulled = false; this.dibuixa();
  }
  mou({ t, dt, ax, ay }: Ara): void {
    const h = 1 / 120; this.resta = min(0.05, this.resta + dt);
    for (; this.resta >= h; this.resta -= h) {
      // (un corrent d'aire, que no deixa que s'aturi mai i, si la gravetat gira mitja volta, la fa caure d'una banda)
      const v = (sin(t * 0.9 + this.f) + sin(t * 1.7 + this.f * 2) * 0.5) * 0.9;
      for (let i = 1; i < this.p.length; i++) { const q = this.p[i], vx = (q[0] - q[2]) * 0.992, vy = (q[1] - q[3]) * 0.992; q[2] = q[0]; q[3] = q[1]; const nx = q[0] + vx + (ax * 15 + (ay ? v : v * 0.25)) * h * h, ny = q[1] + vy + (ay * 15 + (ax ? v : !ay ? sin(t * 0.6 + i * 0.3) * 0.25 : 0)) * h * h; if (!this.m.ple(nx, ny)) { q[0] = nx; q[1] = ny; } }
      for (let k = 0; k < 14; k++) for (let i = 1; i < this.p.length; i++) { const a = this.p[i - 1], b = this.p[i], dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy) || 1e-6, f = (d - this.l) / d; if (i === 1) { b[0] -= dx * f; b[1] -= dy * f; } else { a[0] += dx * f * 0.5; a[1] += dy * f * 0.5; b[0] -= dx * f * 0.5; b[1] -= dy * f * 0.5; } }
      this.p[0][0] = this.x; this.p[0][1] = this.y;
    }
    this.dibuixa();
  }
  /** La punta, i cap on mira l'últim tram. */
  punta(): [number, number, number] { const n = this.p.length, a = this.p[n - 2], b = this.p[n - 1]; return [b[0], b[1], Math.atan2(b[1] - a[1], b[0] - a[0])]; }
  private dibuixa(): void { const { M, Q, V, S, D, Y } = Corda; for (let i = 1; i < this.p.length; i++) { const a = this.p[i - 1], b = this.p[i]; D.set(b[0] - a[0], b[1] - a[1], 0).normalize(); Q.setFromUnitVectors(Y, D); V.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, this.z); this.o.setMatrixAt(i - 1, M.compose(V, Q, S)); } this.o.instanceMatrix.needsUpdate = true; }
}

const malla = (g: THREE.BufferGeometry, m: THREE.Material, pare: THREE.Object3D, x = 0, y = 0, z = 0, ombra = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = ombra; pare.add(o); return o; };
const taca = (h: THREE.Texture, color: string, op: number, mida: number, suma = true) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: h, color, transparent: true, opacity: op, depthWrite: false, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending })); o.scale.setScalar(mida); return o; };
/** D'on surt el que penja: una abraçadora a la paret del fons, amb un braç fins a la fondària `z`. */
const suport = (e: Eines, pare: THREE.Object3D, x: number, y: number, z: number) => { malla(new THREE.BoxGeometry(0.24, 0.24, 0.06), e.mats.ferro, pare, x, y, e.fons + 0.03); const b = malla(new THREE.CylinderGeometry(0.035, 0.035, z - e.fons, 8), e.mats.fosc, pare, x, y, (z + e.fons) / 2); b.rotation.x = PI / 2; };
/** On es veu, a la fondària `z`, el que des de l'ull cau a (x, y) de la paret del fons. De costat es queda on era (`ara`), perquè la
 *  finestra s'hi mogui per davant, tret que l'ull se n'hagi anat lluny; d'alçada hi va sempre, que si no passaria per sota o per sobre del vidre. */
const darrere = (u: THREE.Vector3, x: number, y: number, z: number, fons: number, ara: [number, number] | null = null): [number, number] => { const k = (u.z - z) / (u.z - fons), b: [number, number] = [u.x + (x - u.x) * k, u.y + (y - u.y) * k]; return ara && Math.abs(b[0] - ara[0]) < 5 ? [ara[0], b[1]] : b; };

const COSES: Record<Cosa['que'], (e: Eines, pare: THREE.Group, x: number, y: number, k: number | undefined, m: Mon, g0: G) => Viu> = {
  // ---------- El que va amb la gravetat ----------
  /** El llum que penja més a prop falla (com a la 90) i es gronxa una mica: continua sent dels de sempre, i gira amb la gravetat. */
  llum(e, _, x, y) {
    const l = e.llum(x, y); let seg = 2 + random() * 3, mal = false; l.aire = 3.2;
    return ({ dt, aqui }) => { if ((seg -= dt) < 0) { mal = !mal; seg = mal ? 0.25 + random() * 0.9 : 2.5 + random() * 6; if (mal && aqui) e.sona('brunzit'); } l.e = mal ? (random() < 0.45 ? 0.12 : 0.8) : 1; };
  },
  /** Un cable pelat: de tant en tant, espurnes a la punta. */
  cable(e, pare, x, y, k = 1.4, m, g0) {
    const z = -2, c = new Corda(m, x, y, z, k, 0.032, e.mats.fosc, g0); suport(e, pare, x, y, z); pare.add(c.o);
    const coure = malla(new THREE.CylinderGeometry(0.014, 0.02, 0.12, 6), e.mats.groc, pare), llamp = taca(e.halo, '#9fd0ff', 0, 1.7); pare.add(llamp); let seg = 2 + random() * 2, s = 9;
    return (a) => {
      c.mou(a); const [px, py, r] = c.punta(); coure.position.set(px + Math.cos(r) * 0.07, py + sin(r) * 0.07, z); coure.rotation.z = r - PI / 2; llamp.position.set(px, py, z + 0.2);
      s += a.dt; seg -= a.dt; if (seg < 0) { seg = random() < 0.4 ? 0.22 : 3 + random() * 4; s = 0; if (a.aqui) e.sona('espurna'); for (let i = 0; i < 12; i++) e.espurna(px, py, z + 0.1 + random() * 0.4, (random() - 0.5) * 2.6 - a.ax * random(), (random() - 0.5) * 2.6 - a.ay * random(), a.g); }
      llamp.material.opacity = s < 0.16 ? random() * 0.8 : 0;
    };
  },
  /** Una clau anglesa lligada amb un cordill, com es lliguen les eines a fora. */
  eina(e, pare, x, y, k = 0.8, m, g0) {
    const z = -2, c = new Corda(m, x, y, z, k, 0.016, e.mats.groc, g0), o = new THREE.Group(); suport(e, pare, x, y, z); pare.add(c.o, o);
    malla(new THREE.BoxGeometry(0.075, 0.46, 0.04), e.mats.acer, o, 0, -0.27); malla(new THREE.TorusGeometry(0.055, 0.022, 8, 18), e.mats.acer, o, 0, -0.02); const boca = malla(new THREE.TorusGeometry(0.085, 0.036, 8, 20, PI * 1.45), e.mats.acer, o, 0, -0.56); boca.rotation.z = PI * 0.775;
    let gir = -PI / 2; return (a) => { c.mou(a); const [px, py, r] = c.punta(); let d = r - gir; d = Math.atan2(sin(d), Math.cos(d)); gir += d * (1 - Math.exp(-a.dt * 14)); o.position.set(px, py, z); o.rotation.z = gir + PI / 2; };
  },
  /** Una junta que perd: la gota s'infla, es desprèn i cau fins que topa. Si la gravetat gira a mitja caiguda, la gota també. */
  gotes(e, pare, x, y, k = 1, m) {
    const z = -2.1, mat = new THREE.MeshStandardMaterial({ color: '#bfe9f5', emissive: '#4f9fc0', emissiveIntensity: 0.7, roughness: 0.1 }), geo = new THREE.SphereGeometry(0.055, 12, 10); suport(e, pare, x, y, z);
    const colze = malla(new THREE.SphereGeometry(0.1, 16, 12), e.mats.ferro, pare, x, y, z), anell = malla(new THREE.TorusGeometry(0.095, 0.03, 8, 18), e.mats.fosc, pare, x, y, z); colze.castShadow = anell.castShadow = true;
    const q = [0, 1, 2].map(() => ({ o: malla(geo, mat, pare, x, y, z, false), viva: false, vx: 0, vy: 0 })); q.forEach((d) => (d.o.visible = false)); const neix = malla(geo, mat, pare, x, y, z, false); let f = random();
    return ({ dt, ax, ay, g }) => {
      f += dt / (1.5 * k); neix.scale.setScalar(max(0.01, f)); neix.position.set(x + ax * (0.08 + f * 0.06), y + ay * (0.08 + f * 0.06), z);
      if (f >= 1) { f = -0.15; const d = q.find((o) => !o.viva); if (d) { d.viva = d.o.visible = true; d.vx = d.vy = 0; d.o.position.copy(neix.position); } }
      for (const d of q) { if (!d.viva) continue; const p = d.o.position; d.vx += ax * 9 * dt; d.vy += ay * 9 * dt; p.x += d.vx * dt; p.y += d.vy * dt; const v = hypot(d.vx, d.vy); d.o.scale.set(1, 1 + min(1, v * 0.16), 1); d.o.rotation.z = Math.atan2(d.vy, d.vx) - PI / 2;
        if (m.ple(p.x, p.y)) { d.viva = d.o.visible = false; for (let i = 0; i < 6; i++) e.esquitx(p.x - ax * 0.08, p.y - ay * 0.08, z, (random() - 0.5) * 1.6 - ax * (0.6 + random()), (random() - 0.5) * 1.6 - ay * (0.6 + random()), g); } }
    };
  },
  /** Una vàlvula que treu vapor a bufades: puja, o sigui que se'n va al revés d'on cau tot. */
  vapor(e, pare, x, y, k = 1) {
    const z = e.fons + 0.5, cano = malla(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 12), e.mats.ferro, pare, x, y, e.fons + 0.22); cano.rotation.x = PI / 2; malla(new THREE.TorusGeometry(0.11, 0.035, 8, 18), e.mats.fosc, pare, x, y, z);
    const q = [...Array(12)].map(() => { const o = taca(e.halo, '#cfdde4', 0, 0.2, false); o.visible = false; pare.add(o); return { o, t: 9, vx: 0, vy: 0, vz: 0 }; }); let seg = 1.5, bufa = 0, cada = 0;
    return ({ dt, ax, ay, aqui }) => {
      if ((seg -= dt) < 0) { seg = 4.5 + random() * 3; bufa = 1.3; if (aqui) e.sona('vapor'); } bufa -= dt; cada -= dt;
      if (bufa > 0 && cada < 0) { cada = 0.11; const b = q.find((o) => o.t > 1.9); if (b) { b.t = 0; b.vx = (random() - 0.5) * 0.35; b.vy = (random() - 0.5) * 0.35; b.vz = 0.9 + random() * 0.5; b.o.position.set(x, y, z + 0.1); } }
      for (const b of q) { b.t += dt; const f = b.t / 1.9; b.o.visible = f < 1; if (f >= 1) continue; b.vx -= ax * 1.5 * dt; b.vy -= ay * 1.5 * dt; b.vz *= 1 - dt * 1.6; b.o.position.x += b.vx * dt; b.o.position.y += b.vy * dt; b.o.position.z += b.vz * dt; b.o.scale.setScalar((0.25 + f * 1.5) * k); b.o.material.opacity = 0.55 * (1 - f) * min(1, f * 7); }
    };
  },
  // ---------- De l'estació ----------
  ventilador(e, pare, x, y, k = 0.8) { const v = fesVentilador({ ferro: e.mats.ferro, fosc: e.mats.fosc, negre: e.mats.fosc }, '#5f8ea6', '#bfe2f5'); v.o.position.set(x, y, e.fons + 0.04); v.o.scale.setScalar(k); pare.add(v.o); return (a) => v.pinta(a.t, a.dt); },
  pantalla(e, pare, x, y, k = 0.8) { const v = fesPantalla({ ferro: e.mats.ferro, fosc: e.mats.fosc, negre: e.mats.fosc }, k); v.o.position.set(x, y, e.fons); pare.add(v.o); return (a) => v.pinta(a.t, a.dt); },
  // ---------- Per fora (`a`, el mig de la finestra) ----------
  /** Una nau de càrrega de la Kessel, amb els dipòsits a coll, que creua la finestra. */
  nau(e, pare, x, y, k = 1) {
    const Z = -16, o = new THREE.Group(), casc = new THREE.MeshStandardMaterial({ color: '#8d99a3', roughness: 0.6, metalness: 0.35 }), ocre = new THREE.MeshStandardMaterial({ color: '#b5783a', roughness: 0.65, metalness: 0.3 }), fosc = e.mats.fosc, c = (w: number, h: number, d: number, mt: THREE.Material, a: number, b: number, z = 0) => malla(new THREE.BoxGeometry(w, h, d), mt, o, a, b, z, false);
    c(4.6, 0.26, 0.5, casc, 0, -0.42); for (let i = 0; i < 4; i++) { const t = malla(new THREE.CapsuleGeometry(0.42, 0.22, 6, 18), i === 2 ? casc : ocre, o, -1.45 + i * 0.95, 0.06, 0, false); t.rotation.z = PI / 2; c(0.07, 0.95, 0.9, fosc, -1.45 + i * 0.95, 0.05); }
    c(0.8, 0.85, 0.8, casc, 2.35, -0.05); c(0.42, 0.5, 0.6, casc, 2.9, -0.2); c(0.5, 0.75, 0.75, fosc, -2.35, -0.1); for (const b of [-0.3, 0.12]) { const t = malla(new THREE.CylinderGeometry(0.13, 0.22, 0.4, 14), fosc, o, -2.75, b, 0, false); t.rotation.z = -PI / 2; }
    const llum = new THREE.MeshBasicMaterial({ color: '#ffdca0' }); for (let i = 0; i < 3; i++) c(0.11, 0.09, 0.02, llum, 2.12 + i * 0.22, 0.16, 0.41); c(0.2, 0.14, 0.02, llum, 2.98, -0.08, 0.31);
    const foc = taca(e.halo, '#8fd0ff', 0.8, 1.5), vermell = taca(e.halo, '#ff4a30', 0, 0.9); foc.position.set(-3, -0.1, 0); vermell.position.set(2.35, 0.5, 0.2); o.add(foc, vermell); o.scale.setScalar(k); o.visible = false; pare.add(o);
    let seg = 1.5, px = 0, py = 0, s = 1; return ({ t, dt, ull }) => {
      if (px * s > 13 || !o.visible) { o.visible = false; if ((seg -= dt) > 0) return; seg = 9 + random() * 8; s = random() < 0.5 ? 1 : -1; px = -13 * s; py = (random() - 0.5) * 1.2; o.visible = true; o.userData.b = null; }
      px += dt * s * 1.5; const b = (o.userData.b = darrere(ull, x, y, Z, e.fons, o.userData.b)); o.position.set(b[0] + px, b[1] + py + sin(t * 0.4) * 0.08, Z); o.rotation.y = s < 0 ? PI : 0; foc.material.opacity = 0.65 + random() * 0.2; vermell.material.opacity = sin(t * 4) > 0.75 ? 1 : 0.05;
    };
  },
  /** La mànega que puja d'Aqua, a tocar del vidre: l'aigua hi passa a glops, cap amunt. `k`, la llargada. */
  manega(e, pare, x, y, k = 12) {
    const z = e.fons - 1.1, goma = new THREE.MeshStandardMaterial({ color: '#4a5560', roughness: 0.7, metalness: 0.2 }), blau = new THREE.MeshStandardMaterial({ color: '#7fd6ee', emissive: '#2f9cc4', emissiveIntensity: 1.1, roughness: 0.2 }), n = Math.ceil(k / 1.5), dalt = y + k / 2, baix = y - k / 2;
    malla(new THREE.CylinderGeometry(0.34, 0.34, k, 18), goma, pare, x, y, z, false); for (let i = 0; i < n; i++) malla(new THREE.TorusGeometry(0.37, 0.06, 8, 22), e.mats.ferro, pare, x, baix + (i + 0.5) * 1.5, z, false).rotation.x = PI / 2;
    const glops = [...Array(Math.ceil(k / 5))].map((_, i) => { const o = malla(new THREE.SphereGeometry(0.46, 20, 14), blau, pare, x, baix, z, false), h = taca(e.halo, '#6fd2f5', 0.45, 2.6); pare.add(h); return { o, h, d: i * 5 }; }), volta = glops.length * 5;
    return ({ t }) => { for (const q of glops) { const d = (q.d + t * 1.6) % volta, yy = baix + d; q.o.visible = q.h.visible = yy < dalt; q.o.position.y = yy; q.o.scale.set(1, 1.5 + sin(t * 3 + q.d) * 0.2, 1); q.h.position.set(x, yy, z + 0.5); } };
  },
  /** Un satèl·lit vell que roda sobre si mateix i fa pampallugues amb el sol. */
  satellit(e, pare, x, y, k = 1) {
    const Z = -13, o = new THREE.Group(), or = new THREE.MeshStandardMaterial({ color: '#c79a4a', roughness: 0.35, metalness: 0.7 }), blau = new THREE.MeshStandardMaterial({ color: '#2d5488', roughness: 0.3, metalness: 0.5 }); malla(new THREE.BoxGeometry(0.6, 0.75, 0.6), or, o, 0, 0, 0, false);
    for (const s of [-1, 1]) { malla(new THREE.BoxGeometry(0.4, 0.05, 0.05), e.mats.acer, o, s * 0.45, 0, 0, false); for (let i = 0; i < 2; i++) malla(new THREE.BoxGeometry(0.62, 0.8, 0.03), blau, o, s * (0.95 + i * 0.66), 0, 0, false); } const plat = malla(new THREE.ConeGeometry(0.28, 0.18, 20, 1, true), e.mats.acer, o, 0, 0.5, 0, false); plat.rotation.x = PI;
    const bri = taca(e.halo, '#fff3d8', 0, 1.8); pare.add(bri); o.scale.setScalar(k); o.visible = false; pare.add(o); let seg = 0.5, px = 0;
    return ({ t, dt, ull }) => { if (!o.visible) { if ((seg -= dt) > 0) return; seg = 6 + random() * 6; px = -5; o.visible = true; o.userData.b = null; } px += dt * 0.6; if (px > 5) { o.visible = false; bri.material.opacity = 0; return; } const b = (o.userData.b = darrere(ull, x, y, Z, e.fons, o.userData.b)); o.position.set(b[0] + px, b[1] + px * 0.1, Z); o.rotation.set(t * 0.23, t * 0.5, 0.35 + t * 0.11); bri.position.copy(o.position); bri.position.z += 0.8; bri.material.opacity = max(0, sin(t * 0.5 + 1)) ** 24 * 0.9; };
  },
  /** Trossos de gel i de planxa que van a la deriva, tombant. */
  gel(e, pare, x, y, k = 1) {
    const gl = new THREE.MeshStandardMaterial({ color: '#d5ecf5', roughness: 0.25, emissive: '#2c4a58', emissiveIntensity: 0.6, flatShading: true }), geo = [new THREE.IcosahedronGeometry(0.22, 0), new THREE.DodecahedronGeometry(0.16, 0), new THREE.BoxGeometry(0.4, 0.26, 0.03)];
    const q = [...Array(16)].map((_, i) => { const o = malla(geo[i % 3], i % 3 === 2 ? e.mats.acer : gl, pare, 0, 0, 0, false); o.scale.set(0.5 + random() * 0.9, 0.5 + random() * 0.9, 1).multiplyScalar(k); o.visible = false; return { o, x: (i / 16) * 20 - 10, y: (random() - 0.5) * 5, z: -8 - random() * 7, v: 0.3 + random() * 0.3, r: [random() - 0.5, random() - 0.5, random() - 0.5], b: null as [number, number] | null }; });
    return ({ dt, ull }) => { for (const p of q) { p.x += p.v * dt; if (p.x > 10) { p.x = -10; p.b = null; } p.b = darrere(ull, x, y, p.z, e.fons, p.b); p.o.visible = true; p.o.position.set(p.b[0] + p.x, p.b[1] + p.y + p.x * 0.06, p.z); p.o.rotation.x += p.r[0] * dt * 1.6; p.o.rotation.y += p.r[1] * dt * 1.6; p.o.rotation.z += p.r[2] * dt * 1.6; } };
  },
};

export class Vida {
  private sales: { i: number; o: THREE.Group; vius: Viu[] }[] = [];
  /** El que hi ha a cada sala. */ get grups(): THREE.Group[] { return this.sales.map((s) => s.o); }
  constructor(private m: Mon, private pare: THREE.Object3D, e: Eines) {
    m.trams.forEach((T, i) => { if (!T.d.vida?.length) return; const o = new THREE.Group(); pare.add(o); this.sales.push({ i, o, vius: T.d.vida.map((c) => COSES[c.que](e, o, T.ox + (T.d.mirall ? T.W - c.a[0] : c.a[0]), T.oy + T.H - c.a[1], c.k, m, T.g)) }); });
  }
  /** Només es mou el que hi ha a la sala on és i a les del costat. `viu`: quant es pot moure (menys, si el sistema ho demana). */
  pinta(t: number, dt: number, ull: THREE.Vector3, viu: number): void {
    const e = this.m.e; for (const s of this.sales) { const hi = Math.abs(s.i - e.t) <= 2; if (hi !== !!s.o.parent) { if (hi) this.pare.add(s.o); else s.o.removeFromParent(); } if (!hi) continue; const g = e.g[s.i], pes = this.m.trams[s.i].pes, D = g < 0 ? [0, 0] : AVALL[g], a: Ara = { t: t * viu, dt: dt * viu, g, aqui: s.i === e.t, ax: D[0] * pes, ay: D[1] * pes, ull }; for (const v of s.vius) v(a); }
  }
}
