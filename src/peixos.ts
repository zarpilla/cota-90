/**
 * Els peixos del pantà. Cada banc fa una volta tancada: ve de l'esquerra, de fora de la pantalla, gira cua abans de la presa i se'n torna;
 * així no n'apareix ni en desapareix cap de cop. Els d'un banc segueixen el mateix camí, cadascun una mica abans o després que l'altre, i per
 * això giren l'un rere l'altre. El cos es vincla al shader, com més cap a la cua més.
 */
import * as THREE from 'three';

/** (x1: on giren; z i r: el carrer per on passen, i mig ample; mida: quant fan de llarg) */
interface Banc { quants: number; mida: number; x1: number; y: number; z: number; r: number; vel: number; surt: number; escampa: number }
const X0 = -19;                                 // fins on se'n van, per l'esquerra: no s'hi veu ni amb la pantalla més ampla
const BANCS: Banc[] = [
  { quants: 17, mida: 0.27, x1: 8.4, y: 2.2, z: -0.35, r: 0.5, vel: 0.62, surt: 0.36, escampa: 1 },      // pel carrer, davant de les cases
  { quants: 21, mida: 0.3, x1: 7, y: 3.75, z: -6.8, r: 0.45, vel: 0.5, surt: 0.2, escampa: 1.3 },        // entre les dues fileres: es tapen i es destapen
  { quants: 3, mida: 0.62, x1: 7.4, y: 0.85, z: -0.5, r: 0.45, vel: 0.26, surt: 0.4, escampa: 2.2 },      // tres carpes, arran de terra
];

/** Un peix d'una unitat de llarg que mira cap a +x: el cos, la cua i les aletes, fosc de l'esquena i clar de la panxa. */
function forma(): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], ix: number[] = [], N = 10, M = 8;
  const gruix = (k: number) => 0.145 * Math.pow(Math.sin(Math.PI * Math.pow(k, 0.62)), 0.8) + 0.018 * (1 - k) + 0.004;      // k: 0 al nas, 1 a la cua
  const color = (a: number) => { const q = THREE.MathUtils.smoothstep(a, -0.55, 0.65); c.push(0.66 - 0.5 * q, 0.72 - 0.5 * q, 0.66 - 0.5 * q); };
  for (let i = 0; i <= N; i++) { const k = i / N, g = gruix(k) + (k > 0.9 ? 0.012 : 0); for (let j = 0; j < M; j++) { const a = (j / M) * Math.PI * 2; p.push(0.5 - k * 0.8, Math.sin(a) * g, Math.cos(a) * g * 0.5); color(Math.sin(a)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M); ix.push(a, b, a + M, b, b + M, a + M); }
  const aleta = (v: [number, number, number][], to: number) => { const o = p.length / 3; for (const q of v) { p.push(...q); c.push(to, to * 1.05, to); } for (let i = 1; i < v.length - 1; i++) ix.push(o, o + i, o + i + 1); };
  aleta([[-0.27, 0, 0], [-0.47, 0.135, 0], [-0.4, 0, 0], [-0.47, -0.135, 0]], 0.24);                                  // la cua, forcada
  aleta([[0.12, 0.13, 0], [0.02, 0.21, 0], [-0.1, 0.16, 0], [-0.12, 0.09, 0]], 0.17); aleta([[-0.05, -0.11, 0], [-0.14, -0.16, 0], [-0.17, -0.07, 0]], 0.36);
  for (const s of [-1, 1]) aleta([[0.2, -0.04, s * 0.06], [0.08, -0.1, s * 0.12], [0.1, -0.03, s * 0.07]], 0.2);       // les del costat
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export class Peixos {
  private u = { t: { value: 0 } }; private malla: THREE.InstancedMesh; private o = new THREE.Object3D(); private a = new THREE.Vector3(); private d = new THREE.Vector3();
  private tots: { cami: THREE.CatmullRomCurve3; llarg: number; b: Banc; rere: number; amunt: number; costat: number; mida: number; f: number }[] = [];

  constructor(escena: THREE.Scene, r: () => number) {
    for (const b of BANCS) {
      const { x1, y, z, r: R } = b, q = (x: number, dy: number, dz: number) => new THREE.Vector3(x, y + dy, z + dz), mig = (X0 + x1) / 2;
      const cami = new THREE.CatmullRomCurve3([q(X0, 0, R), q(mig, 0.15, R), q(x1 - 6, -0.15, R * 0.8), q(x1 - 3, 0.1, R), q(x1 - 1, 0.2, R), q(x1, 0.12, 0), q(x1 - 1, 0, -R), q(x1 - 3.5, -0.12, -R), q(x1 - 7, 0.15, -R * 0.8), q(mig, 0, -R), q(X0, 0, -R), q(X0 - 1, 0, 0)], true, 'centripetal');
      cami.arcLengthDivisions = 500; const llarg = cami.getLength();
      for (let i = 0; i < b.quants; i++) this.tots.push({ cami, llarg, b, rere: (r() + r()) * b.escampa, amunt: (r() + r() - 1) * 0.42 * Math.min(1, b.quants / 10), costat: (r() - 0.5) * 0.4, mida: b.mida * (0.75 + r() * 0.45), f: r() * 6.28 });
    }
    const g = forma(); g.setAttribute('fase', new THREE.InstancedBufferAttribute(new Float32Array(this.tots.flatMap((q) => [q.f, 2.2 / Math.sqrt(q.mida) + 3 * q.b.vel])), 2));
    const m = new THREE.MeshStandardMaterial({ color: '#dbe2d2', vertexColors: true, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.t = this.u.t;
      s.vertexShader = 'uniform float t; attribute vec2 fase;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat k = .5 - position.x; transformed.z += sin(t * fase.y * 1.6 + fase.x - k * 4.2) * (.012 + .1 * k * k);');
    };
    this.malla = new THREE.InstancedMesh(g, m, this.tots.length); this.malla.frustumCulled = false; this.malla.receiveShadow = true; escena.add(this.malla);
  }

  pinta(t: number): void {
    this.u.t.value = t; const { o, a, d } = this;
    this.tots.forEach((q, i) => {
      const on = q.b.surt + (t * q.b.vel - q.rere + Math.sin(t * 0.37 + q.f) * 0.16) / q.llarg, k = ((on % 1) + 1) % 1;
      q.cami.getPointAt(k, a); q.cami.getTangentAt(k, d);
      const c = q.costat + Math.sin(t * 0.43 + q.f * 2) * 0.06;
      o.position.set(a.x - d.z * c, a.y + q.amunt + Math.sin(t * 0.6 + q.f) * 0.06, a.z + d.x * c);
      o.rotation.set(0, Math.atan2(-d.z, d.x), d.y * 0.8 + Math.sin(t * 0.6 + q.f + 1.5) * 0.06, 'YXZ'); o.scale.setScalar(q.mida); o.updateMatrix(); this.malla.setMatrixAt(i, o.matrix);
    });
    this.malla.instanceMatrix.needsUpdate = true;
  }
}
