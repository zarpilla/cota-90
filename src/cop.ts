/**
 * Del capítol 2 al 3: la Draga topa amb el peu de la presa i puja la primera esquerda. Tot en un sol pla i gairebé mut: a fora, la
 * màquina; a dins, l'Iri a la galeria i la Vet a la de sota, a un pam del cop. Les uneix un tub, i és com es troben.
 *
 * Tot surt del rellotge `t`, en segons. Qui hi surt fa el que li toca a cada moment (`actua`), i no cap gest a l'atzar.
 */
import * as THREE from 'three';
import { Draga } from './draga.ts';
import { Acte, ajunta, atzar, clamp, corba, entre, type Eines, type Std } from './acte.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const VE = 1.3, ARRIBA = 6.2, ALCA = 6.3, COP = 7.6, SEN_VA = 10.2, PICA = 13.3, FI = 20;
const PIS_V = 0.85, SOSTRE_V = 2.8, PIS_I = 3.5, TUB = 14.2, Z_I = -0.75, Z_V = -0.65;
const { sin, cos, exp, min, max, PI } = Math;

/** Una esquerda: una tira de vora irregular que es va obrint de punta a punta. `de`, en quin moment del recorregut comença. */
function esquerda(pts: number[][], ample: number, z: number, r: () => number, de: number, a: number): THREE.BufferGeometry {
  const fins: number[][] = []; for (let i = 0; i + 1 < pts.length; i++) { const [p, q] = [pts[i], pts[i + 1]], n = max(2, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.13)); for (let k = 0; k < n; k++) { const u = k / n, j = k ? 0.085 : 0; fins.push([p[0] + (q[0] - p[0]) * u + (r() - 0.5) * j, p[1] + (q[1] - p[1]) * u + (r() - 0.5) * j]); } } fins.push(pts[pts.length - 1]);
  const pos: number[] = [], s: number[] = [], idx: number[] = [], N = fins.length;
  fins.forEach(([x, y], i) => {
    const p = fins[max(0, i - 1)], q = fins[min(N - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, w = ample * 0.42 * (1 - (i / (N - 1)) ** 1.6) * (0.55 + r() * 0.9) + 0.004;
    pos.push(x + nx * w, y + ny * w, z, x - nx * w, y - ny * w, z); const u = de + ((a - de) * i) / (N - 1); s.push(u, u); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(idx); return g;
}

export class Cop extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[14.9, 16.8], [17.2, 19.1]]; protected fondaria: [number, number] = [Z_I, Z_V]; private g = new THREE.Group(); private draga: Draga; private presa: THREE.Mesh; private gira = 0;
  private uE = { k: { value: 0 }, obre: { value: 1 } }; private raigs: { k: { value: number }; t: { value: number }; de: number; esquitx: THREE.Points; on: number[] }[] = [];
  private fang: { o: THREE.Sprite; a: number; v: number; m: number; d: number; y: number }[] = []; private rocs: { o: THREE.Mesh; vx: number; vy: number; y: number; z: number; w: number }[] = []; private pols!: THREE.Points; private polsDe: number[][] = [];
  private bassa!: THREE.Mesh; private llumV!: THREE.PointLight; private tubV!: Std; private emergencia!: Std; private llumE: THREE.PointLight[] = []; private canonada!: THREE.Group;

  constructor(e: Eines) {
    super(e); const g = this.g, r = atzar(77), fosc = new THREE.MeshStandardMaterial({ color: '#1c2224', roughness: 0.7, metalness: 0.5 });
    const caixa = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ombra = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = ombra; o.receiveShadow = true; g.add(o); return o; };
    const cil = (rad: number, l: number, m: THREE.Material, x: number, y: number, z: number, rz = 0, rx = 0, pare: THREE.Object3D = g) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, l, 16), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = o.receiveShadow = true; pare.add(o); return o; };
    // --- La mateixa presa, amb la galeria de la Vet en lloc de la claveguera sencera ---
    const [fora, ...forats] = e.contorn; this.presa = e.extrudeix(fora, [...forats, [[12.85, PIS_V], [15.3, PIS_V], [15.3, SOSTRE_V], [12.85, SOSTRE_V]]], 34, [e.tall, e.formigo], 1 - 34); this.presa.visible = false;
    { const w = 2.6, h = SOSTRE_V - PIS_V + 0.1, q = new THREE.PlaneGeometry(w, h), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * 0.22 + 0.3, u.getY(i) * h * 0.22 + 0.1); const o = new THREE.Mesh(q, e.formigo); o.position.set(14.08, (PIS_V + SOSTRE_V) / 2, -1.5); o.receiveShadow = true; g.add(o); }
    // --- Què hi ha a la galeria de baix: un quadre, una clau de pas, la caixa d'eines i els tubs ---
    this.tubV = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#cfe6dc', emissiveIntensity: 4 }); caixa(0.5, 0.05, 0.12, this.tubV, 13.75, SOSTRE_V - 0.05, -0.6, false); this.llumV = new THREE.PointLight('#b4d6cc', 10, 5, 1.6); this.llumV.position.set(13.75, SOSTRE_V - 0.45, -0.3); g.add(this.llumV);
    caixa(0.62, 0.85, 0.16, fosc, 14.95, 1.85, -1.4); for (let k = 0; k < 3; k++) caixa(0.07, 0.07, 0.03, new THREE.MeshStandardMaterial({ color: '#000', emissive: ['#7dffb0', '#ffb347', '#9fd8ff'][k], emissiveIntensity: 2.4 }), 14.78 + k * 0.16, 2.12, -1.3, false); caixa(0.44, 0.3, 0.03, e.ferro, 14.95, 1.75, -1.31);
    caixa(0.36, 0.17, 0.2, new THREE.MeshStandardMaterial({ color: '#2f6f94', roughness: 0.6, metalness: 0.3 }), 14.72, PIS_V + 0.085, -0.95); caixa(0.2, 0.025, 0.04, fosc, 14.72, PIS_V + 0.21, -0.95);
    for (const y of [2.42, 2.56]) cil(0.04, 2.45, e.ferro, 14.07, y, -1.38, PI / 2);
    // (el tub que passa per totes dues galeries)
    this.canonada = new THREE.Group(); g.add(this.canonada); const coure = e.ferro.clone(); coure.color.set('#e08a4c');
    cil(0.075, 4.9, coure, TUB, 3.2, -1.18, 0, 0, this.canonada); for (const y of [PIS_V + 0.12, 1.75, SOSTRE_V - 0.1, PIS_I + 0.1, 4.45, 5.45]) cil(0.11, 0.07, e.ferro, TUB, y, -1.18, 0, 0, this.canonada);
    // --- Els llums d'emergència: un a cada galeria ---
    this.emergencia = new THREE.MeshStandardMaterial({ color: '#1a0503', emissive: '#ff5a2a', emissiveIntensity: 0 });
    for (const [x, y, z] of [[14.45, 5.35, -1.2], [14.45, SOSTRE_V - 0.13, -1.1]]) { caixa(0.2, 0.12, 0.1, this.emergencia, x, y, z, false); const l = new THREE.PointLight('#ff7a45', 0, 5, 1.5); l.position.set(x - 0.2, y - 0.25, z + 0.7); g.add(l); this.llumE.push(l); }

    // --- L'esquerda: del cop, amunt per la paret, pel mig del 90 i fins a la corona; i la que s'obre a dins de cada galeria ---
    const F = 1.025, tires = (ps: number[][], w: number, z: number, de: number, a: number) => [esquerda(ps, w, z, r, de, a)];
    const negra = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.uE, vertexShader: 'attribute float s; varying float v; void main(){ v = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k; varying float v; void main(){ if (v > k) discard; gl_FragColor = vec4(.008, .014, .016, 1.); }' });
    const clara = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: this.uE, vertexShader: negra.vertexShader, fragmentShader: 'uniform float k; varying float v; void main(){ if (v > k) discard; gl_FragColor = vec4(.3, .29, .26, .3); }' });
    const cami: [number[][], number, number, number, number][] = [
      [[[12.4, 1.86], [12.62, 2.0], [12.58, 2.45], [12.72, 2.95], [12.6, 3.4], [12.68, 4.1], [12.56, 4.8], [12.72, 5.5], [13.05, 5.85], [13.22, 6.3], [13.5, 6.62], [13.58, 7.1], [13.86, 7.5], [13.8, 8.0]], 0.07, F, 0, 1],
      [[[12.4, 1.8], [12.6, 1.62], [12.56, 1.2], [12.75, 0.75], [12.66, 0.2], [12.85, -0.5]], 0.05, F, 0, 0.35],
      [[[12.62, 2.0], [12.85, 2.06]], 0.06, F, 0.05, 0.1], [[[12.72, 2.95], [13.15, 3.08], [13.5, 3.0], [13.95, 3.2], [14.4, 3.12]], 0.035, F, 0.22, 0.5], [[[12.68, 4.1], [12.85, 4.16]], 0.05, F, 0.45, 0.5],
      [[[13.05, 5.85], [13.6, 5.8], [14.0, 6.02], [14.35, 5.9]], 0.03, F, 0.62, 0.85], [[[13.5, 6.62], [13.15, 6.95], [13.05, 7.35]], 0.03, F, 0.74, 0.92], [[[13.5, 6.62], [13.95, 6.75], [14.2, 6.6]], 0.028, F, 0.74, 0.9],
      [[[12.85, 2.02], [13.2, 2.2], [13.35, 2.0], [13.75, 2.15], [13.95, 2.0]], 0.045, -1.48, 0.1, 0.4], [[[13.2, 2.2], [13.3, 2.5], [13.5, 2.8]], 0.03, -1.48, 0.18, 0.4],
      [[[12.85, 4.2], [13.15, 4.4], [13.3, 4.25], [13.65, 4.6], [13.9, 4.55]], 0.04, -2.93, 0.5, 0.75]];
    for (const [ps, w, z, de, a] of cami) { for (const q of tires(ps, w, z, de, a)) { const o = new THREE.Mesh(q, negra); o.frustumCulled = false; g.add(o); } const o = new THREE.Mesh(esquerda(ps, w * 1.6, z - 0.008, r, de, a), clara); o.frustumCulled = false; g.add(o); }

    // --- Els raigs d'aigua que entren per l'esquerda ---
    const raig = (x: number, y: number, z: number, pis: number, v: number, vy: number, gruix: number, de: number) => {
      const G = 5, T = (vy + Math.sqrt(vy * vy + 2 * G * (y - pis))) / G, ps = [...Array(14)].map((_, i) => { const q = (T * i) / 13; return new THREE.Vector3(x + v * q, y + vy * q - (G * q * q) / 2, z + 0.12 * q); }), fi = ps[13], u = { k: { value: 0 }, t: { value: 0 } };
      for (const [m, a] of [[1, 0.75], [2.4, 0.3]]) { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ps), 40, gruix * m, 8), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 u; uniform float t; void main(){ u = uv; vec3 p = position + normal * uv.x * (.016 + .012 * sin(uv.x * 30. - t * 26. + uv.y * 12.)); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
        fragmentShader: `uniform float k, t; varying vec2 u; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
          void main(){ if (u.x > k) discard; float s = n(vec2(u.x * 5. - t * 9., u.y * 9.)), a = ${a.toFixed(2)} * smoothstep(.28, .8, s + .18 * (1. - u.x)) * (1. - .35 * u.x); gl_FragColor = vec4(mix(vec3(.36, .6, .6), vec3(.86, .96, .94), s), a); }` })); o.frustumCulled = false; o.renderOrder = 7; g.add(o); }
      const N = 46, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const esquitx = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.055, map: e.taca, color: '#d8f2ee', transparent: true, opacity: 0.8, depthWrite: false })); esquitx.frustumCulled = false; esquitx.renderOrder = 7; g.add(esquitx);
      this.raigs.push({ ...u, de, esquitx, on: [fi.x, pis, fi.z, gruix] });
    };
    raig(12.83, 2.04, -0.15, PIS_V, 1.05, 0.45, 0.022, COP + 0.35); raig(12.83, 1.95, -0.75, PIS_V, 0.7, 0.1, 0.014, COP + 1.2); raig(12.83, 4.15, -0.3, PIS_I, 0.9, 0.2, 0.012, COP + 2.1);
    this.bassa = caixa(2.45, 0.02, 2.5, new THREE.MeshStandardMaterial({ color: '#2c6a6b', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0 }), 14.07, PIS_V, -0.25, false);

    // --- El fang que s'aixeca, els rocs que salten i la pols que cau del sostre ---
    for (let i = 0; i < 26; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: e.taca, color: i % 3 ? '#5f7a70' : '#8a927e', transparent: true, opacity: 0, depthWrite: false })); o.renderOrder = 2; g.add(o); this.fang.push({ o, a: PI * (0.55 + r() * 0.9), v: 0.5 + r() * 1.7, m: 0.8 + r() * 1.5, d: r() * 0.25, y: 1.7 + r() * 0.4 }); }
    for (let i = 0; i < 13; i++) { const o = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05 + r() * 0.13, 0), e.pedra); o.castShadow = true; g.add(o); this.rocs.push({ o, vx: -0.4 - r() * 1.7, vy: 0.4 + r() * 1.5, y: 1.5 + r() * 0.8, z: -0.5 + r() * 1.1, w: r() * 5 }); }
    { const N = 130, q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); for (let i = 0; i < N; i++) { const b = i % 2; this.polsDe.push([12.9 + r() * (b ? 2.35 : 1.85), b ? SOSTRE_V : 5.5, -1.3 + r() * 1.9, b ? PIS_V : PIS_I, r() * 1.6, 0.5 + r() * 0.9]); } this.pols = new THREE.Points(q, new THREE.PointsMaterial({ size: 0.05, map: e.taca, color: '#cfc4ac', transparent: true, opacity: 0.75, depthWrite: false })); this.pols.frustumCulled = false; g.add(this.pols); }

    this.draga = new Draga(e.ferro, e.taca); g.add(this.draga.grup); ajunta(g, [this.draga.grup, this.canonada, this.bassa, ...this.rocs.map((q) => q.o)]); g.visible = false; e.escena.add(g);
  }

  protected munta(): void { const { e } = this; this.gira = 0; this.g.visible = this.presa.visible = e.alarma.grup.visible = true; e.presa.visible = false; e.rierol.value = 15.76; e.alarma.posaXifres([0, 0, 0]); this.draga.posa(-6.5, 0.12, -0.12); }
  protected desmunta(): void { const { e } = this; this.g.visible = this.presa.visible = e.alarma.grup.visible = false; e.presa.visible = true; e.rierol.value = -99; }

  /** On mira la càmera: [x, y, quantes caselles d'alçada]. */
  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 9.6, 3.2, 7.3], [1.2, 9.4, 3.2, 7.3], [3.8, 8.9, 3.1, 7.3], [ARRIBA, 9.9, 2.9, 6.7], [COP, 10.9, 2.75, 5.9], [COP + 0.9, 11.5, 3.1, 6.2], [COP + 2.6, 12.3, 5.6, 6.6], [COP + 3.5, 12.3, 5.7, 6.6], [PICA - 0.9, 12.9, 2.95, 5.8], [FI, 13.3, 2.85, 5.3]];
    const s = t < COP ? 0 : (0.3 * exp(-(t - COP) * 3.2) + 0.03 * exp(-(t - COP) * 0.7)) * this.quiet, v = entre(t, VE, ARRIBA) * (1 - entre(t, ARRIBA, ARRIBA + 0.3)) * 0.016 * this.quiet;
    return [corba(t, ps, 1) + sin(t * 61) * (s + v), corba(t, ps, 2) + sin(t * 73 + 1) * (s + v), corba(t, ps, 3)];
  }

  protected fa(dt: number): void {
    const { t, e } = this, c = t - COP, un = this.un.bind(this);
    // --- La Draga: ve, alça el braç, pica i recula ---
    const x = corba(t, [[VE, -6.5], [ARRIBA, 6.9]]) - 0.35 * entre(t, ALCA, ALCA + 0.8) * (1 - entre(t, COP - 0.28, COP)) + 0.42 * clamp((t - COP + 0.28) / 0.28, 0, 1) ** 2 - 0.16 * entre(c, 0.02, 0.4) - 7.5 * clamp((t - SEN_VA) / 5, 0, 1) ** 1.7;
    const va = t < VE ? 0 : t < ARRIBA ? sin(PI * clamp((t - VE) / (ARRIBA - VE), 0, 1)) : 0, D = this.draga; D.grup.position.x = x; D.grup.position.y = 0.12 + va * 0.02 * sin(t * 17); D.grup.rotation.z = va * 0.008 * sin(t * 9) + 0.045 * entre(t, COP - 0.3, COP) * exp(-max(0, c) * 2.2);
    const puja = entre(t, ALCA, ALCA + 0.85), cau = clamp((t - COP + 0.28) / 0.28, 0, 1) ** 2, brac = 0.16 + 0.72 * puja - 0.88 * cau + (c > 0 ? 0.1 * exp(-c * 5) * sin(c * 26) : 0) + 0.45 * entre(t, SEN_VA - 1, SEN_VA + 0.6);
    const vel = 3 * entre(t, 4, 6) + 16 * entre(t, ALCA, COP - 0.2); this.gira += dt * (c < 0 ? vel : 19 * exp(-c * 1.5)); D.mou(brac, this.gira, c > 0 && c < 0.5 ? 0.5 + 0.5 * sin(c * 70) : 1, corba(t, [[VE, -0.3], [4, -0.06], [COP, -0.16], [SEN_VA, -0.16], [SEN_VA + 1, 0.12]]));
    // --- El que se sent ---
    const prop = clamp((x + 7) / 13, 0, 1); this.veu.dura('motor_bucle', t > FI - 1 ? 0 : 0.5 * prop * (t > SEN_VA ? 0.7 : 1), 0.42 + (t > ALCA && c < 0 ? 0.3 * puja : 0)); this.veu.dura('arrossega_metall_bucle', va * 0.28 + (t > SEN_VA && t < SEN_VA + 4 ? 0.12 : 0), 0.5); this.veu.dura('aigua_bucle', 0.1 + 0.4 * entre(c, 0.4, 2) * (t > FI - 0.8 ? 0 : 1));
    un('tremola', 2.2, () => this.veu.so('gravetat', 0.3, 0.6)); un('alca', ALCA, () => this.veu.so('roda', 0.5, 0.5, 8));
    un('cop', COP, () => { this.veu.so('cop_pedra', 1, 0.45, 11); this.veu.so('cop_metall', 0.9, 0.4, 9); this.veu.so('terra_fort', 1, 0.5, 11); this.veu.so('gravetat', 0.9, 0.5); });
    un('cruix1', COP + 0.5, () => this.veu.so('cop_fusta', 0.5, 0.55, 13)); un('cruix2', COP + 1.1, () => this.veu.so('cop_pedra', 0.5, 0.8, 13)); un('cruix3', COP + 1.9, () => this.veu.so('cop_fusta', 0.45, 0.7, 14)); un('raig', COP + 0.35, () => this.veu.so('vapor', 0.5, 0.8, 13)); un('espurna', COP + 0.06, () => this.veu.so('espurna', 0.5, 0.9, 14)); un('emergencia', COP + 1.45, () => this.veu.so('palanca', 0.4, 0.7, 14));
    for (let k = 0; k < 3; k++) un(`pica${k}`, PICA + k * 0.36, () => this.veu.so('cop_metall', 0.55, 1.9, 14)); un('cruix4', FI - 1.2, () => { this.veu.so('cop_fusta', 0.5, 0.5, 13); this.veu.so('cop_pedra', 0.3, 0.7, 13); });
    // --- L'esquerda i l'aigua ---
    this.uE.k.value = c < 0 ? -1 : 0.16 * entre(c, 0, 0.1) + 0.34 * entre(c, 0.4, 0.75) + 0.3 * entre(c, 1.05, 1.6) + 0.21 * entre(c, 1.85, 2.4);
    for (const q of this.raigs) {
      const d = t - q.de, k = clamp(d / 0.3, 0, 1); q.k.value = k; q.t.value = t; q.esquitx.visible = d > 0.3; if (d <= 0.3) continue;
      const p = q.esquitx.geometry.attributes.position, [X, Y, Z] = q.on; for (let i = 0; i < p.count; i++) { const f = (i * 0.618) % 1, a = i * 2.4, s = (t * 2.1 + f) % 1, v = 0.12 + ((i * 0.37) % 1) * 0.3; p.setXYZ(i, X + cos(a) * v * s + 0.1 * s, Y + 0.02 + (0.25 + f * 0.75) * s * 0.9 - s * s * (0.25 + f * 0.75) * 0.9, Z + sin(a) * v * s); } p.needsUpdate = true;
    }
    const nivell = 0.14 * clamp((c - 0.8) / 11, 0, 1); this.bassa.visible = nivell > 0; this.bassa.scale.y = max(0.01, nivell / 0.02); this.bassa.position.y = PIS_V + nivell / 2; (this.bassa.material as Std).opacity = min(0.72, nivell * 14);
    // --- El fang, els rocs i la pols ---
    for (const f of this.fang) { const s = c - f.d, m = f.o.material as THREE.SpriteMaterial; f.o.visible = s > 0 && s < 6; if (!f.o.visible) continue; const q = f.v * (1 - exp(-s * 1.9)); f.o.position.set(12.2 + cos(f.a) * q, f.y + sin(f.a) * q * 0.8 - s * 0.05, 0.15); f.o.scale.setScalar(f.m * (0.35 + 0.8 * (1 - exp(-s * 1.4)))); m.opacity = 0.9 * min(1, s * 8) * exp(-s * 0.55); }
    for (const q of this.rocs) { const s = max(0, c); q.o.visible = c > 0; const y = q.y + (q.vy + 1.3) * (1 - exp(-s * 2)) / 2 - 1.3 * s; q.o.position.set(12.3 + q.vx * (1 - exp(-s * 1.5)), max(0.2, y), q.z); const gir = min(s, 2.2) * q.w; q.o.rotation.set(gir, gir * 0.7, 0); }
    { const p = this.pols.geometry.attributes.position; this.polsDe.forEach(([X, dalt, Z, baix, d, v], i) => { const s = c - d * 0.9, y = dalt - v * s - s * s * 0.5; p.setXYZ(i, X + sin(s * 3 + i) * 0.03, s > 0 && y > baix ? y : -50, Z); }); p.needsUpdate = true; }
    // --- Els llums: parpellegen quan ve, s'apaguen amb el cop i s'encenen els d'emergència ---
    const batec = t > 2.2 && c < 0 ? (sin(t * 31) * sin(t * 13.7) > 0.55 ? 0.35 : 1) : 1, cua = c < 0 ? 1 : c < 1.3 ? (sin(c * 47) > 0.72 ? 0.55 * (1 - c / 1.3) : 0) : 0, l = batec * cua, em = entre(c, 1.45, 1.55) * (0.82 + 0.18 * sin(t * 2.6));
    e.tub.emissiveIntensity = 4 * l; e.llumGaleria.intensity = 13 * l; this.tubV.emissiveIntensity = 4 * l; this.llumV.intensity = 10 * l; this.emergencia.emissiveIntensity = 5 * em; for (const q of this.llumE) q.intensity = 11 * em;
    // --- El tub tremola quan hi piquen ---
    { let k = 0; for (let i = 0; i < 3; i++) { const s = t - PICA - i * 0.36; if (s > 0 && s < 0.5) k += exp(-s * 12) * sin(s * 110) * 0.02; } this.canonada.position.x = k; }
    e.alarma.llums(l, Array(6).fill(l)); e.reixa.position.y = 1.83;      // (els focus de la corona cauen amb el corrent)
  }

  /** L'Iri: camina per la galeria, s'atura quan tot tremola, el cop la fa ajupir, es mira l'aigua que entra i sent que piquen al tub. */
  protected iri(): Gest {
    const t = this.t, c = t - COP, x = corba(t, [[0, 14.6], [1.9, 13.55], [COP, 13.55], [COP + 0.35, 13.8], [10.6, 13.8], [11.5, 13.45], [PICA + 0.5, 13.45], [PICA + 1.3, 13.93]]), cara = t < PICA + 0.45 ? -1 : 1, g = (m: Partial<Gest>) => this.gest(x, PIS_I, cara, m);
    if (t < 2) return g({});
    if (c < 0) return g({ actua: t < 4 ? { cap: [0.35 * sin((t - 2) * 1.5), 0.5 * sin((t - 2) * 2)], E: [0.1, 0.5, 0.2], D: [0.1, 0.5, 0.2] } : { cap: [-0.5, 0.1], tronc: [-0.12, 0], E: [0.25, 0.8, 0.3], D: [0.25, 0.8, 0.3] } });
    if (c < 0.35) return g({ mal: 'vista' });
    if (c < 2.6) return g({ mal: 'caiguda', actua: { E: [2.2, 2.0, 0.35, 0.5], D: [2.2, 2.0, 0.35, 0.5], cap: [-0.5, 0] } });
    if (t < 11.6) return g({ actua: null });
    if (t < PICA + 0.45) return g({ actua: { cap: [-0.3, 0], E: [0.15, 0.4, 0.15], D: [1.0, 0.75, 0.1], tronc: [-0.1, 0] } });      // (allarga la mà cap al raig)
    if (t < PICA + 1.35) return g({ actua: null });
    return g({ toca: [TUB, PIS_I + 0.62], actua: { cap: [t < 17 ? -0.45 : -0.3 + 0.1 * sin(t * 3), 0.1], tronc: [-0.1, 0] } });      // (la mà al tub)
  }
  /** La Vet: treballa al quadre, sent venir alguna cosa, va fins a la paret i hi posa la mà. Just a l'altra banda cau el cop. */
  protected vet(): Gest {
    const t = this.t, c = t - COP, x = corba(t, [[2.6, 14.6], [4.4, 13.32], [6.75, 13.32], [7.35, 13.75], [COP, 13.75], [COP + 0.4, 14.3], [11.2, 14.3], [12.2, 13.93]]), cara = t < 2.5 ? 1 : t < 11.1 || (t > 11.15 && t < 12.25) ? -1 : 1, g = (m: Partial<Gest>) => this.gest(x, PIS_V, cara, m);
    const cop = (s: number) => { const k = ((s % 0.36) + 0.36) % 0.36 / 0.36; return k < 0.16 ? 1 - k * 2 : k < 0.8 ? 0.68 * (1 - entre(k, 0.16, 0.6)) : entre(k, 0.8, 1); };
    if (t < 2.4) return g({ actua: { D: [1.05 + sin(t * 9) * 0.12, 0.75, 0.1], E: [0.8, 1.0, 0.1], cap: [0.05, 0], clau: 0.001 } });
    if (t < 4.4) return g({ actua: null });
    if (t < 6.7) return g({ toca: [13.0, PIS_V + 0.68], actua: { cap: [0.05, t < 5.6 ? 0.8 : 0, t < 5.6 ? 0.25 : 0] } });      // (hi posa la mà i escolta)
    if (c < 0) return g({ actua: { E: [0.5, 1.1, 0.3], D: [0.5, 1.1, 0.3], cap: [0.1, 0], tronc: [0.16, 0] } });
    if (c < 0.3) return g({ mal: 'vista' });
    if (c < 2.9) return g({ mal: 'caiguda', actua: { E: [2.1, 2.1, 0.3, 0.6], D: [2.0, 2.1, 0.3, 0.6], cap: [-0.4, 0] } });
    if (t < 12.3) return g({ actua: t < 11.1 ? { cap: [0.25, 0.1], E: [0.1, 0.4, 0.15], D: [0.1, 0.4, 0.15] } : null });
    if (t < PICA + 1.12) { const k = t < PICA - 0.1 ? 0.15 : cop(t - PICA); return g({ actua: { D: [1.25 - 0.35 * (1 - k), 0.55 + 1.15 * (1 - k), 0.08], E: [0.1, 0.5, 0.15], cap: [0.15, 0], clau: 0.001 } }); }
    return g({ actua: { D: [0.15, 0.7, 0.12], E: [-0.5, 1.75, 0.62, 1.15], cap: [0.55, 0.15 + 0.1 * sin(t * 1.4)], tronc: [0.08, 0], clau: 0.001 } });      // (mira amunt, amb la clau a la mà)
  }
}
