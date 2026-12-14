/**
 * El que es mou a cada sala sense que ningú hi faci res: peixos darrere el vidre, un llum que falla, vapor, una rata...
 * Cada sala diu què hi ha al camp `vida` del seu JSON; aquí es tria on posar-ho. No toca mai les regles del joc.
 */
import * as THREE from 'three';
import type { Mon } from './sim.ts';
import { T } from './text.ts';
import { alFons } from './camera.ts';

export interface Lloc {                    // el que sap el dibuix de com ha quedat la sala
  m: Mon; pare: THREE.Group; fons: number; r: () => number;
  finestres: { x: number; y: number; w: number; h: number }[];
  lliure: (x0: number, x1: number, y0: number, y1: number) => number;      // quina part d'aquest rectangle és aire
  ocupat: (x: number, y: number, marge: number) => boolean;                  // hi ha una porta, una finestra o el rètol
  sencer: (x: number, y: number, w: number, h: number) => boolean;          // en entrar es veu sencer, sense res per davant
  sostre: (x: number) => number;
  mats: { ferro: THREE.Material; fosc: THREE.Material; negre: THREE.Material; cantell: THREE.Material; groc: THREE.Material };
  bombetes: { mat: THREE.MeshStandardMaterial; llum: THREE.PointLight; e: number; i: number }[];
}
type Viu = (t: number, dt: number) => void;
/** Els sons que surten d'una animació (una espurna, una bufada...): `sona(nom, x)`. */
export type Sona = (nom: string, x: number) => void;

const punt = (() => { let t: THREE.Texture | null = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#ffffff70'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (t = new THREE.CanvasTexture(c)); }; })();
const poli = (p: number[][]) => new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))));
const pla = (color: string, opacity = 1, suma = false) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1 || suma, opacity, fog: false, side: THREE.DoubleSide, depthWrite: opacity >= 1 && !suma, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending });
/** Un feix de llum que es fon cap a la punta i cap als costats. */
function feix(llarg: number, obre: number, color: string, opacity: number): THREE.Mesh {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, llarg * 0.55, obre, 0, llarg * 0.5, 0, 0, llarg * 0.55, -obre, 0, llarg, 0, 0], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 0, 0, 0, 0.55, 0.55, 0.55, 0, 0, 0, 0, 0, 0], 3)); g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
  const m = pla(color, opacity, true); m.vertexColors = true; return new THREE.Mesh(g, m);
}
function nuvol(pare: THREE.Object3D, n: number, mida: number, color: string, opacity: number, suma = true) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3).fill(-99); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const o = new THREE.Points(g, new THREE.PointsMaterial({ size: mida, map: punt(), color, transparent: true, opacity, depthWrite: false, fog: false, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending })); o.frustumCulled = false; pare.add(o);
  return { p, mat: o.material as THREE.PointsMaterial, nou: () => { g.attributes.position.needsUpdate = true; } };
}
/** Un tros de paret buida d'aquesta mida, prou amunt perquè no s'hi confongui res del joc. */
function paret(l: Lloc, w: number, h: number, y0 = 3, y1 = 9.4, sencer = false): [number, number] | null {
  for (let k = 0; k < (sencer ? 900 : 160); k++) {
    const x = 1.4 + w / 2 + l.r() * (17.2 - w), y = y0 + h / 2 + l.r() * (y1 - y0 - h);
    if (l.lliure(x - w / 2, x + w / 2, y - h / 2, y + h / 2) === 1 && !l.ocupat(x, y, Math.max(w, h) / 2 + 0.15) && (!sencer || l.sencer(x, y, w, h))) return [x, y];
  }
  return null;
}
/** Si una reixa tapa això de la paret, ho aparta al costat que quedi més a prop. Amb la perspectiva, la reixa tapa més cap enfora. */
function fora(l: Lloc, [x, y]: [number, number], w: number, h: number): [number, number] {
  const tapa = l.m.reixes.map((f) => { const c = f.x + 0.5, d = alFons(l.m, c, y)[0]; return [Math.min(c, d) - 0.3 - w / 2, Math.max(c, d) + 0.3 + w / 2]; });
  const be = (v: number) => tapa.every(([a, b]) => v <= a || v >= b);
  if (be(x)) return [x, y];
  const bons = tapa.flat().filter((v) => be(v) && l.lliure(v - w / 2, v + w / 2, y - h / 2, y + h / 2) === 1 && !l.ocupat(v, y, Math.max(w, h) / 2));
  return [bons.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0] ?? x, y];
}
const terra = (l: Lloc, x: number): number => { for (let y = 1; y < 11; y++) if (l.m.tiles[y][Math.floor(x)] === '' && l.m.tiles[y - 1][Math.floor(x)] !== '') return y; return 1; };

const COSES: Record<string, (l: Lloc, sona: Sona) => Viu | null> = {
  // ---------- Darrere les finestres ----------
  peixos(l) {
    if (!l.finestres.length) return null;
    const geo = poli([[-0.5, 0], [-0.2, 0.17], [0.15, 0.16], [0.42, 0.02], [0.15, -0.13], [-0.2, -0.13], [-0.46, -0.02], [-0.78, -0.17], [-0.72, 0.02], [-0.78, 0.2]]), mat = pla('#0d2a2c', 0.85);
    const banc = [...Array(11)].map((_, i) => { const o = new THREE.Mesh(geo, mat); l.pare.add(o); return { o, f: l.r() * 9, dy: (l.r() - 0.5) * 1.5, dx: l.r() * 3.2 - i * 0.12, e: 0.28 + l.r() * 0.22 }; });
    const y0 = l.finestres[0].y; let x = -2, s = 1, alt = y0;
    return (t, dt) => {
      x += dt * s * 1.1; if (x > 25 || x < -5) { s = -s; alt = l.finestres[Math.floor(Math.random() * l.finestres.length)].y; }
      for (const q of banc) { q.o.position.set(x - s * q.dx + Math.sin(t * 0.7 + q.f) * 0.2, alt + q.dy + Math.sin(t * 0.9 + q.f) * 0.18, -4.4 - (q.f % 1.5)); q.o.scale.set(s * q.e * (1 + Math.sin(t * 9 + q.f) * 0.09), q.e, 1); }
    };
  },
  bombolles(l) {
    if (!l.finestres.length) return null;
    const n = 46, b = nuvol(l.pare, n, 0.15, '#c9fff4', 0.55), q = [...Array(n)].map((_, i) => ({ c: i % Math.min(3, l.finestres.length), f: l.r(), dx: (l.r() - 0.5) * 0.5, v: 0.1 + l.r() * 0.09 }));
    return (t) => { q.forEach((v, i) => { const f = l.finestres[v.c], k = (t * v.v + v.f) % 1; b.p.set([f.x + f.w * 0.3 + v.dx + Math.sin(t * 2.4 + i) * 0.07, f.y - f.h - 0.4 + k * (f.h * 2 + 0.9), -3.4 - (i % 4) * 0.2], i * 3); }); b.nou(); };
  },
  ombra(l) {                                // una cosa molt grossa que passa per fora (la Draga), amb un far
    if (!l.finestres.length) return null;
    const g = new THREE.Group(), mat = pla('#061517', 0.8); g.add(new THREE.Mesh(poli([[-4, 0], [-3.4, 0.9], [-1, 1.1], [-0.7, 2], [0.8, 2], [1.1, 1.1], [3, 0.8], [4, 0.1], [3.2, -0.8], [1, -1.1], [0.4, -2.6], [-0.1, -2.6], [-0.4, -1.1], [-3.2, -0.8]]), mat));
    const far = feix(10, 2, '#bfffe6', 0.3); far.position.set(3.8, 0.1, 0.1); g.add(far); l.pare.add(g); const f = l.finestres[0];
    let t0 = -1; return (t) => { if (t0 < 0) t0 = t; const k = ((t - t0 + 5) % 34) / 16; g.visible = k < 1; g.position.set(-9 + k * 40, f.y - 0.3 + Math.sin(t * 0.5) * 0.3, -11); far.rotation.z = Math.sin(t * 0.8) * 0.12; };
  },
  far(l) {                                  // el reflector d'una patrulla, per fora
    if (!l.finestres.length) return null;
    const o = new THREE.Mesh(poli([[0, 0], [-1.5, -16], [1.5, -16]]), pla('#d8fff0', 0.16, true)); o.position.set(10, 15, -6.5); l.pare.add(o);
    const llums = l.finestres.map((f) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(f.w * 2.4, f.h * 2.4), new THREE.MeshBasicMaterial({ map: punt(), color: '#bff5e6', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); p.position.set(f.x - 0.2, f.y - 0.3, -l.fons + 0.3); l.pare.add(p); return { p, f }; });
    return (t) => { const a = Math.sin(t * 0.42) * 0.85; o.rotation.z = a; for (const { p, f } of llums) { const d = 10 + Math.tan(a) * (15 - f.y) - f.x; (p.material as THREE.MeshBasicMaterial).opacity = Math.exp(-d * d * 0.35) * 0.4; } };
  },
  turbina(l) {                              // pales enormes que giren darrere el vidre
    if (!l.finestres.length) return null;
    const rodes = l.finestres.map((f, k) => { const g = new THREE.Group(), mat = pla('#140a08', 0.9); for (let i = 0; i < 7; i++) { const a = new THREE.Mesh(poli([[0.2, -0.1], [2.5, -0.5], [2.7, 0.35], [0.2, 0.14]]), mat); a.rotation.z = (i * Math.PI * 2) / 7; g.add(a); } g.add(new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), mat)); g.position.set(f.x + (k % 2 ? -0.7 : 0.7), f.y - 0.5, -5); l.pare.add(g); return g; });
    return (_, dt) => rodes.forEach((g, i) => { g.rotation.z -= dt * (0.8 + i * 0.25); });
  },
  plancton(l) {
    const n = 60, b = nuvol(l.pare, n, 0.09, '#9dffe0', 0.8), q = [...Array(n)].map(() => [l.r() * 20, 2 + l.r() * 8, -3.2 - l.r() * 2, l.r() * 6]);
    return (t) => { q.forEach(([x, y, z, f], i) => b.p.set([x + Math.sin(t * 0.3 + f) * 0.6, y + Math.sin(t * 0.21 + f * 2) * 0.5, z], i * 3)); b.mat.opacity = 0.5 + Math.sin(t * 1.1) * 0.25; b.nou(); };
  },
  ocells(l) {
    const mat = pla('#3a2c38'), q = [...Array(7)].map((_, i) => { const g = new THREE.Group(), a = [1, -1].map((s) => { const o = new THREE.Mesh(poli([[0, 0], [s * 0.34, 0.1], [s * 0.12, -0.05]]), mat); g.add(o); return o; }); l.pare.add(g); return { g, a, i }; });
    return (t) => q.forEach(({ g, a, i }) => { const k = (t * 0.035 + 0.1) % 1; g.position.set(-3 + k * 28 - Math.abs(i - 3) * 0.6, 7.6 + (i - 3) * 0.28 + Math.sin(t * 0.8 + i) * 0.15, -9); a[0].rotation.z = Math.sin(t * 7 + i) * 0.5; a[1].rotation.z = -a[0].rotation.z; });
  },
  // ---------- A la paret ----------
  ventilador(l) {
    const p = paret(l, 1.7, 1.7, 4); if (!p) return null;
    const g = new THREE.Group(); g.position.set(p[0], p[1], -l.fons + 0.02); l.pare.add(g);
    const fons = new THREE.Mesh(new THREE.CircleGeometry(0.66, 30), pla(l.m.sala.qui.startsWith('iri') ? '#7fa898' : '#a8593a')); g.add(fons);
    const ar = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.1, 10, 36), l.mats.ferro); ar.castShadow = true; g.add(ar);
    const pales = new THREE.Group(); pales.position.z = 0.06; g.add(pales); for (let i = 0; i < 5; i++) { const a = new THREE.Mesh(poli([[0.06, -0.05], [0.62, -0.24], [0.64, 0.14], [0.06, 0.09]]), l.mats.negre); a.rotation.z = (i * Math.PI * 2) / 5; pales.add(a); }
    for (let k = -2; k <= 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, Math.sqrt(0.46 - (k * 0.24) ** 2) * 2, 0.03), l.mats.fosc); b.position.set(k * 0.24, 0, 0.14); g.add(b); }
    const raig = new THREE.Group(); raig.position.set(0, 0, 0.2); for (let i = 0; i < 5; i++) { const a = feix(3, 0.45, '#ffd9a0', 0.1); a.rotation.z = (i * Math.PI * 2) / 5; raig.add(a); } g.add(raig);
    let v = 2.4; return (t, dt) => { v = 2.4 + Math.sin(t * 0.23) * 1.6; pales.rotation.z -= v * dt; raig.rotation.z = pales.rotation.z + 0.6; };
  },
  vapor(l, sona) {
    const p = paret(l, 0.9, 1.8, 2.5); if (!p) return null;
    const [x, y] = [p[0], p[1] - 0.6], cano = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.5, 12), l.mats.ferro); cano.position.set(x, y, -l.fons + 0.2); cano.rotation.x = Math.PI / 2; const anell = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 18), l.mats.fosc); anell.position.set(x, y, -l.fons + 0.45); l.pare.add(cano, anell);
    const q = [...Array(9)].map((_, i) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: punt(), color: '#d8dedb', transparent: true, opacity: 0, depthWrite: false })); l.pare.add(o); return { o, i, g: l.r() * 6 }; });
    const cicle = 5 + l.r() * 3; let ultim = -1;
    return (t) => { const n = Math.floor(t / cicle), f = t % cicle; if (n !== ultim) { if (ultim >= 0) sona('vapor', x); ultim = n; } for (const { o, i, g } of q) { const k = (f - i * 0.13) / 1.7; o.visible = k > 0 && k < 1; if (!o.visible) continue; o.position.set(x + Math.sin(i * 2 + t) * 0.1 * k, y + k * 1.5, -l.fons + 0.55 + (1 - (1 - k) ** 2) * 0.9); o.scale.setScalar(0.18 + k * 1.3); o.rotation.z = g + k; (o.material as THREE.MeshBasicMaterial).opacity = 0.24 * (1 - k) * Math.min(1, k * 6); } };
  },
  espurnes(l, sona) {                       // un cable pelat
    const p = paret(l, 1, 1.6, 3.4); if (!p) return null;
    const [x, y] = p, sost = l.sostre(x), c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x + 0.5, sost, -2.3), new THREE.Vector3(x + 0.35, (sost + y) / 2 + 0.3, -2.1), new THREE.Vector3(x, y, -2)]), 16, 0.03, 6), l.mats.negre); c.castShadow = true; l.pare.add(c);
    const n = 16, b = nuvol(l.pare, n, 0.1, '#ffd488', 1), q = [...Array(n)].map(() => [0, 0, 0]); const h = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: punt(), color: '#9fd0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); h.position.set(x, y, -1.9); l.pare.add(h);
    let seg = 1.5, s = 9;
    return (_, dt) => { s += dt; seg -= dt; if (seg < 0) { seg = Math.random() < 0.4 ? 0.22 : 2.5 + Math.random() * 4; s = 0; q.forEach((v) => { v[0] = (Math.random() - 0.5) * 2.6; v[1] = Math.random() * 1.6; v[2] = Math.random() * 1.1; }); sona('espurna', x); } q.forEach((v, i) => b.p.set([x + v[0] * s, y + v[1] * s - 5.5 * s * s, -2 + v[2] * s], i * 3)); b.mat.opacity = Math.max(0, 1 - s * 1.5); b.nou(); (h.material as THREE.MeshBasicMaterial).opacity = s < 0.16 ? Math.random() * 0.7 : 0; };
  },
  llum_falla(l, sona) {
    const b = l.bombetes[0]; if (!b) return null; let seg = 3, mode = 0;
    return (_, dt) => { seg -= dt; if (seg < 0) { mode = mode ? 0 : 1; seg = mode ? 0.25 + Math.random() * 0.9 : 2.5 + Math.random() * 6; if (mode) sona('brunzit', b.llum.position.x); } const k = mode ? (Math.random() < 0.45 ? 0.12 : 0.8) : 1; b.mat.emissiveIntensity = b.e * k; b.llum.intensity = b.i * k; };
  },
  giratori(l) {                             // l'avís taronja de la Kessel
    const p = paret(l, 1.2, 1.2, 5.5); if (!p) return null;
    const g = new THREE.Group(); g.position.set(p[0], p[1], -l.fons + 0.12); l.pare.add(g); const peu = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 16), l.mats.fosc); peu.rotation.x = Math.PI / 2; g.add(peu);
    const v = new THREE.MeshStandardMaterial({ color: '#3a1a05', emissive: '#ff8a1e', emissiveIntensity: 2 }), bola = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), v); bola.position.z = 0.16; g.add(bola);
    const f = [0, Math.PI].map((a) => { const o = feix(5, 0.8, '#ff8a1e', 0.17); o.position.z = 0.1; g.add(o); return { o, a }; });
    return (t) => { for (const { o, a } of f) o.rotation.z = t * 2.1 + a; v.emissiveIntensity = 2 + Math.max(0, Math.sin(t * 4.2)) * 2.5; };
  },
  regalim(l) {                              // aigua que regalima per la paret
    const p = paret(l, 0.8, 1.4, 3.2); if (!p) return null; const x = p[0], y0 = terra(l, x), y1 = Math.min(l.sostre(x), p[1] + 1.2), u = { t: { value: 0 } };
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.7, y1 - y0), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = vec2(position.x, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float t; varying vec2 u; void main(){ float v = ${(y1 - y0).toFixed(1)}, x = u.x + sin(u.y * v * 2.1) * .05; float fil = exp(-x * x * 1400.) + .6 * exp(-pow(x - .12 + sin(u.y * 5.) * .03, 2.) * 2600.) + .35 * exp(-pow(x + .15, 2.) * 3000.) + .12 * exp(-x * x * 30.); float f = .45 + .55 * sin(u.y * v * 9. + t * 7. + x * 30.) * sin(u.y * v * 3.7 + t * 4.3); gl_FragColor = vec4(vec3(.55, .85, .85) * fil * f * .34 * smoothstep(1., .93, u.y), 1.); }` })); o.position.set(x, (y0 + y1) / 2, -l.fons + 0.02); l.pare.add(o);
    const bassal = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), pla('#3f7a78', 0.3, true)); bassal.rotation.x = -Math.PI / 2; bassal.scale.y = 0.5; bassal.position.set(x, y0 + 0.015, -l.fons + 0.35); l.pare.add(bassal);
    return (t) => { u.t.value = t; bassal.scale.x = 1 + Math.sin(t * 3) * 0.03; };
  },
  pantalla(l) {
    let lloc: [number, number] | null = null, k = 1; for (k of [1, 0.8, 0.65]) if ((lloc = paret(l, 1.5 * k, k, 2.2, 9.4, true))) break; if (!lloc) return null; const p = fora(l, lloc, 1.35 * k, 0.9 * k);
    const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = c.getContext('2d')!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const caixa = new THREE.Mesh(new THREE.BoxGeometry(1.35 * k, 0.9 * k, 0.22), l.mats.fosc); caixa.position.set(p[0], p[1], -l.fons + 0.1); caixa.castShadow = true;
    const v = new THREE.Mesh(new THREE.PlaneGeometry(1.2 * k, 0.75 * k), new THREE.MeshBasicMaterial({ map: tex })); v.position.set(p[0], p[1], -l.fons + 0.215); l.pare.add(caixa, v); let seg = 0;
    return (t, dt) => { seg -= dt; if (seg > 0) return; seg = 0.1; x.fillStyle = '#071512'; x.fillRect(0, 0, 128, 80); x.strokeStyle = '#5affc0'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 128; i += 4) x.lineTo(i, 34 + Math.sin(i * 0.09 + t * 2) * 10 + Math.sin(i * 0.31 - t * 3.3) * 5); x.stroke(); x.fillStyle = '#2f8f6c'; for (let i = 0; i < 10; i++) x.fillRect(8 + i * 12, 74 - (8 + Math.abs(Math.sin(t * 0.7 + i * 1.7)) * 12), 8, 20); x.fillStyle = '#0006'; for (let i = 0; i < 80; i += 3) x.fillRect(0, i, 128, 1); if (Math.random() < 0.04) { x.fillStyle = '#bfffe640'; x.fillRect(0, Math.random() * 80, 128, 6); } tex.needsUpdate = true; };
  },
  comportes(l) {                            // les quatre comportes, a baix de tot: tancades, amb el volant parat i el llum vermell que va d'una a l'altra
    const y = terra(l, 8.5), alt = Math.min(3.3, l.sostre(8.5) - y - 0.3), caixa = (g: THREE.Group, w: number, h: number, d: number, x: number, v: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, v, z); o.castShadow = o.receiveShadow = true; g.add(o); };
    const planxa = new THREE.MeshStandardMaterial({ color: '#5d6a72', metalness: 0.55, roughness: 0.55 }), marc = new THREE.MeshStandardMaterial({ color: '#2b3136', metalness: 0.5, roughness: 0.6 }), volant = new THREE.MeshStandardMaterial({ color: '#a8402c', metalness: 0.3, roughness: 0.5 });
    const llums = [7.1, 9.2, 11.3, 14.6].map((x) => {
      const g = new THREE.Group(), led = pla('#ff3a26'); g.position.set(x, y, -l.fons + 0.16); l.pare.add(g);
      caixa(g, 1.95, alt + 0.2, 0.2, 0, alt / 2 + 0.1, 0, marc); caixa(g, 1.6, alt - 0.1, 0.16, 0, alt / 2, 0.12, planxa);
      for (let k = 1; k < 5; k++) caixa(g, 1.6, 0.09, 0.1, 0, (alt * k) / 5, 0.22, marc);
      caixa(g, 1.6, 0.16, 0.12, 0, 0.09, 0.22, l.mats.groc);
      const v = new THREE.Group(); v.position.set(0, alt * 0.5, 0.42); v.rotation.z = x; g.add(v);
      const cercle = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 10, 32), volant); cercle.castShadow = true; v.add(cercle);
      for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), volant); r.rotation.z = (k * Math.PI) / 3; v.add(r); }
      const eix = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 14), marc); eix.rotation.x = Math.PI / 2; eix.position.z = -0.1; v.add(eix);
      const o = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), led); o.position.set(0.62, alt - 0.24, 0.29); g.add(o); return led;
    });
    return (t) => llums.forEach((m, i) => { const k = Math.max(0, Math.cos(((t * 0.5 - i / 4) % 1) * Math.PI * 2)) ** 6; m.color.setRGB(0.35 + k * 1.6, 0.05 + k * 0.16, 0.04 + k * 0.1); });
  },
  bandera(l) {                              // una lona de la Kessel que es gronxa
    const p = paret(l, 1.3, 2.4, 4.4, 10); if (!p) return null;
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#7c2a20'; x.fillRect(0, 0, 128, 256); x.fillStyle = '#e8dcc0'; x.font = '900 112px "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.fillText('K', 64, 124); x.font = '700 22px "Arial Narrow", Arial, sans-serif'; x.fillText(T.cartell[0], 64, 168); x.fillText(T.cartell[1], 64, 194); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(30,14,10,${Math.random() * 0.3})`; x.fillRect(Math.random() * 128, Math.random() * 256, 4, 14); }
    const t0 = new THREE.CanvasTexture(c); t0.colorSpace = THREE.SRGBColorSpace; const g = new THREE.PlaneGeometry(1.1, 2.2, 6, 14), o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t0, side: THREE.DoubleSide, roughness: 1 })); o.position.set(p[0], p[1], -l.fons + 0.22); o.castShadow = true; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 8), l.mats.cantell); b.rotation.z = Math.PI / 2; b.position.set(p[0], p[1] + 1.1, -l.fons + 0.22); l.pare.add(o, b); const q = g.attributes.position;
    return (t) => { for (let i = 0; i < q.count; i++) { const k = (1.1 - q.getY(i)) / 2.2; q.setZ(i, Math.sin(t * 1.5 - k * 3.4 + q.getX(i) * 1.6) * 0.12 * k); } q.needsUpdate = true; };
  },
  ganxo(l) {
    const p = paret(l, 0.8, 2, 5, 10); if (!p) return null; const y = l.sostre(p[0]), long = y - p[1] + 0.6, g = new THREE.Group(); g.position.set(p[0], y, -1.7); l.pare.add(g);
    for (let k = 0; k < long / 0.13; k++) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 5, 10), l.mats.cantell); a.position.y = -k * 0.13; a.scale.y = 1.5; a.rotation.y = k % 2 ? Math.PI / 2 : 0; g.add(a); }
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 18, Math.PI * 1.35), l.mats.ferro); h.position.y = -long - 0.12; h.rotation.z = -2.2; h.castShadow = true; g.add(h); const f = l.r() * 6;
    return (t) => { g.rotation.z = Math.sin(t * 1.25 + f) * 0.07; g.rotation.x = Math.sin(t * 0.83 + f) * 0.04; };
  },
  // ---------- Bestioles ----------
  rata(l) {
    const xs: number[] = []; let millor: number[] = []; for (let x = 1; x < 19; x++) { if (xs.length && terra(l, x) === terra(l, xs[xs.length - 1]) && !l.m.sala.basses.some((b) => x >= b.x0 && x < b.x1) && l.m.tiles[terra(l, x) - 1][x] === '#') xs.push(x); else { if (xs.length > millor.length) millor = [...xs]; xs.length = 0; xs.push(x); } } if (xs.length > millor.length) millor = xs; if (millor.length < 4) return null;
    const a = millor[0] + 0.4, b = millor[millor.length - 1] + 0.6, y = terra(l, millor[1]), g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: '#2a2320', roughness: 1 }); const bola = (x: number, yy: number, r: number, sx = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat); o.position.set(x, yy, 0); o.scale.x = sx; o.castShadow = true; g.add(o); };
    bola(0, 0.07, 0.065, 1.6); bola(0.12, 0.075, 0.042, 1.4); bola(0.1, 0.115, 0.018); const cua = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.09, 0.06, 0), new THREE.Vector3(-0.2, 0.03, 0), new THREE.Vector3(-0.32, 0.05, 0)]), 8, 0.008, 5), mat); g.add(cua); g.position.set(a, y, -2.15); l.pare.add(g);
    let x = a, meta = a, espera = 2, s = 1;
    return (t, dt) => { if (espera > 0) { espera -= dt; g.rotation.z = Math.sin(t * 3) > 0.6 ? 0.22 : 0; if (espera <= 0) meta = Math.random() < 0.5 ? (Math.abs(x - a) < 1 ? b : a) : a + Math.random() * (b - a); } else { s = Math.sign(meta - x) || 1; x += s * dt * 3.4; g.rotation.z = Math.sin(t * 34) * 0.06; if (Math.abs(meta - x) < 0.08) espera = 1.2 + Math.random() * 6; } g.position.x = x; g.scale.x = s; cua.rotation.y = Math.sin(t * 9) * 0.3; };
  },
};
export const VIDES = Object.keys(COSES);

export class Vida {
  private vius: Viu[] = [];
  /** Posa a la sala el que diu el seu JSON. Torna el que no hi ha cabut. */
  munta(l: Lloc, sona: Sona): string[] {
    this.vius = []; const falten: string[] = [];
    for (const nom of l.m.sala.vida ?? []) { const v = COSES[nom]?.(l, sona); if (v) this.vius.push(v); else falten.push(nom); }
    return falten;
  }
  pinta(t: number, dt: number): void { for (const v of this.vius) v(t, dt); }
}
