/**
 * L'Eruga, en volum: una màquina de cadenes que va pel fons de l'embassament, sense ningú a dins. Mira cap a +X, i el seu terra és y = 0.
 * Qui la fa anar (src/cop.ts) només li diu on és (`grup.position.x`), com té el braç i quant gira el cap; les cadenes van amb el que avança.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Std = THREE.MeshStandardMaterial;
const EIX: [number, number] = [1.95, 1.78];      // d'on surt el braç
const LLARG = 2.4;                               // del colze al cap que talla
const ROD = 0.36, MIG = 1.75;                    // la cadena: radi dels extrems i mitja llargada
const PLAQUES = 34;

/** Peces que no es mouen l'una respecte de l'altra: una malla per material. La textura va a escala del món. */
class Peces {
  private m = new Map<THREE.Material, THREE.BufferGeometry[]>();
  posa(g: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): void {
    const q = g.index ? g.toNonIndexed() : g; q.clearGroups();
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv, E = 0.45;
    for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); if (c >= a && c >= b) u.setXY(i, p.getX(i) * E, p.getY(i) * E); else if (a >= b) u.setXY(i, p.getZ(i) * E, p.getY(i) * E); else u.setXY(i, p.getX(i) * E, p.getZ(i) * E); }
    this.m.set(mat, [...(this.m.get(mat) ?? []), q]);
  }
  caixa(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z = 0, rz = 0): void { this.posa(new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, 0, rz); }
  /** Un tub entre dos punts. */
  tub(a: number[], b: number[], r: number, mat: THREE.Material, n = 12): void {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); A.add(B).multiplyScalar(0.5);
    this.posa(g, mat, A.x, A.y, A.z, q.x, q.y, q.z);
  }
  munta(pare: THREE.Object3D): void { for (const [mat, gs] of this.m) { const o = new THREE.Mesh(mergeGeometries(gs), mat); o.castShadow = o.receiveShadow = true; pare.add(o); for (const g of gs) g.dispose(); } }
}
/** Un perfil vist de costat, amb gruix i els cantells matats. */
function perfil(pts: number[][], d: number, bisell = 0.05): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d - bisell * 2, bevelEnabled: true, bevelThickness: bisell, bevelSize: bisell, bevelSegments: 2 }); g.translate(0, 0, -d / 2 + bisell); return g;
}

export class Eruga {
  grup = new THREE.Group(); colze = new THREE.Group(); private cap = new THREE.Group();
  private plaques!: THREE.InstancedMesh; private tornada = 0; private xAbans: number | null = null;
  private ull!: Std; private halo!: THREE.Sprite; private feix!: THREE.ShaderMaterial; private focus = new THREE.SpotLight('#d8fff2', 0, 15, 0.42, 0.75, 1.1); private con!: THREE.Mesh;

  constructor(ferro: Std, taca: THREE.Texture) {
    const pintat = ferro.clone(); pintat.color.set('#f2b04a'); pintat.metalness = 0.45; pintat.envMapIntensity = 2; const gris = ferro.clone(); gris.color.set('#a9b5b0'); gris.metalness = 0.6; gris.envMapIntensity = 2;
    const fosc = new THREE.MeshStandardMaterial({ color: '#1b2224', roughness: 0.75, metalness: 0.5 }), dent = new THREE.MeshStandardMaterial({ color: '#b9b4a6', roughness: 0.4, metalness: 0.75 }), negre = new THREE.MeshStandardMaterial({ color: '#0c1112', roughness: 0.95 });
    const p = new Peces();
    // --- El buc ---
    p.posa(perfil([[-2.5, 0.72], [-2.65, 1.5], [-2.2, 2.1], [0.9, 2.2], [1.75, 1.95], [2.2, 1.25], [1.95, 0.72]], 1.5), pintat);
    p.posa(perfil([[-1.75, 2.15], [-1.6, 2.95], [-0.2, 3.05], [0.35, 2.15]], 1.15), pintat);
    p.caixa(4.3, 0.16, 1.62, fosc, -0.3, 0.84); p.caixa(2.9, 0.07, 1.58, gris, -0.7, 1.62);
    for (let k = 0; k < 7; k++) p.caixa(0.09, 0.62, 0.05, fosc, -1.95 + k * 0.17, 1.2, 0.76);                               // la reixeta del motor
    for (let k = 0; k < 11; k++) p.posa(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), gris, -2.2 + k * 0.36, 1.82, 0.765, Math.PI / 2);
    for (const x of [-0.45, -0.95, -1.4]) p.posa(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 20), fosc, x, 2.6, 0.58, Math.PI / 2);
    // (les xemeneies i la mànega per on se'n va el fang)
    for (const [x, h] of [[-2.15, 0.95], [-1.95, 0.7]]) { p.posa(new THREE.CylinderGeometry(0.1, 0.12, h, 14), gris, x, 2.05 + h / 2, -0.35); p.posa(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14), fosc, x, 2.05 + h, -0.35); }
    p.posa(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.2, 2.5, 0.5], [0.4, 3.35, 0.45], [-0.8, 3.75, 0.3], [-2.3, 3.2, 0.2], [-3.3, 1.5, 0.1], [-4.4, 0.35, 0], [-7.5, 0.2, 0]].map((q) => new THREE.Vector3(...q))), 70, 0.17, 12), fosc);
    for (const z of [-0.5, 0.5]) { p.tub([1.0, 2.15, z], [1.0, 2.75, z], 0.025, fosc, 6); p.tub([-0.1, 3.02, z], [1.0, 2.75, z], 0.025, fosc, 6); }
    // --- Les cadenes: el bastidor i les rodes (les plaques es mouen) ---
    for (const z of [-0.84, 0.84]) {
      const f = new THREE.Shape(); f.absarc(MIG, 0, ROD - 0.07, -Math.PI / 2, Math.PI / 2, false); f.absarc(-MIG, 0, ROD - 0.07, Math.PI / 2, (3 * Math.PI) / 2, false);
      const g = new THREE.ExtrudeGeometry(f, { depth: 0.3, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -0.15); p.posa(g, negre, -0.25, ROD + 0.04, z);
      for (let k = 0; k < 6; k++) { const r = k % 5 ? 0.21 : 0.27, x = -0.25 - MIG + (k * MIG * 2) / 5, s = Math.sign(z); p.posa(new THREE.CylinderGeometry(r, r, 0.08, 22), gris, x, k % 5 ? 0.3 : ROD + 0.04, z + s * 0.16, Math.PI / 2); p.posa(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), fosc, x, k % 5 ? 0.3 : ROD + 0.04, z + s * 0.17, Math.PI / 2); }
    }
    p.munta(this.grup);
    this.plaques = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.07, 0.46), gris, PLAQUES * 2); this.plaques.castShadow = this.plaques.receiveShadow = true; this.plaques.frustumCulled = false; this.grup.add(this.plaques);

    // --- El nom, estergit al buc, i les ratlles d'avís al morro ---
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 200; const x = cv.getContext('2d')!; x.fillStyle = '#f4ecd6'; x.textBaseline = 'middle'; x.font = '150px "Saira Stencil One"'; x.fillText('ERUGA 1', 10, 108);
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 500; i++) { x.globalAlpha = ((i * 37) % 50) / 100; x.beginPath(); x.arc((i * 397) % 1024, (i * 211) % 200, (i * 13) % 5, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const nom = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.342), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); nom.position.set(0.3, 1.22, 0.765); this.grup.add(nom);

    // --- El braç: dues bigues amb creuers, el pistó i el cap que talla ---
    const b = new Peces(); this.colze.position.set(...EIX, 0); this.grup.add(this.colze);
    for (const z of [-0.2, 0.2]) { b.caixa(LLARG - 0.45, 0.13, 0.09, pintat, (LLARG - 0.45) / 2, 0.16, z); b.caixa(LLARG - 0.45, 0.13, 0.09, pintat, (LLARG - 0.45) / 2, -0.16, z); for (let k = 0; k < 5; k++) b.caixa(0.46, 0.06, 0.05, gris, 0.25 + k * 0.38, 0, z, k % 2 ? 0.72 : -0.72); }
    b.posa(new THREE.CylinderGeometry(0.26, 0.26, 0.56, 22), gris, 0, 0, 0, Math.PI / 2); b.tub([0.1, 0.36, 0], [LLARG - 0.5, 0.3, 0], 0.07, dent); b.tub([0.1, 0.36, 0], [1.1, 0.33, 0], 0.11, fosc);
    b.posa(new THREE.CylinderGeometry(0.34, 0.24, 0.36, 22), gris, LLARG - 0.42, 0, 0, 0, 0, -Math.PI / 2); b.munta(this.colze);
    const h = new Peces(); this.cap.position.set(LLARG, 0, 0); this.colze.add(this.cap);
    h.posa(new THREE.SphereGeometry(0.34, 20, 14), fosc); h.posa(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 26), gris, -0.24, 0, 0, 0, 0, Math.PI / 2);
    for (let k = 0; k < 7; k++) {                                    // (set fulles que s'enrosquen cap a la punta, amb dents)
      const punts = [...Array(7)].map((_, i) => { const u = i / 6, a = (k / 7) * Math.PI * 2 + u * 1.25, r = 0.5 * Math.cos(u * 1.25) ** 0.7; return new THREE.Vector3(-0.22 + u * 0.72, Math.cos(a) * r, Math.sin(a) * r); });
      h.posa(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punts), 18, 0.06, 6), pintat);
      for (let i = 0; i < 6; i++) { const v = punts[i], d = new THREE.Vector3(0.35 + i * 0.12, v.y, v.z).normalize(), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); h.posa(new THREE.ConeGeometry(0.05, 0.17, 6), dent, v.x + d.x * 0.09, v.y + d.y * 0.09, v.z + d.z * 0.09, q.x, q.y, q.z); }
    }
    h.munta(this.cap);

    // --- L'ull: un projector rodó, i el feix que fa dins de l'aigua ---
    const u = new Peces(); u.posa(new THREE.CylinderGeometry(0.31, 0.25, 0.34, 26), gris, 0.62, 2.55, 0.1, 0, 0, -Math.PI / 2); u.posa(new THREE.TorusGeometry(0.3, 0.04, 8, 28), fosc, 0.79, 2.55, 0.1, 0, Math.PI / 2, 0); u.caixa(0.5, 0.12, 0.3, gris, 0.4, 2.28, 0.1); u.munta(this.grup);
    this.ull = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#d8fff2', emissiveIntensity: 0 }); const v = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), this.ull); v.scale.y = 0.45; v.rotation.z = -Math.PI / 2; v.position.set(0.78, 2.55, 0.1); this.grup.add(v);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: taca, color: '#cffff0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.halo.scale.setScalar(2.6); this.halo.position.set(0.95, 2.55, 0.3); this.grup.add(this.halo);
    this.feix = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } },
      vertexShader: 'varying vec2 u; varying vec3 n, e; void main(){ u = uv; vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
      fragmentShader: 'uniform float k; varying vec2 u; varying vec3 n, e; void main(){ float v = pow(clamp(abs(dot(n, e)), 0., 1.), 2.2); gl_FragColor = vec4(vec3(.72, 1., .92) * v * pow(clamp(u.y, 0., 1.), 1.8) * .34 * k, 1.); }' });
    const g = new THREE.ConeGeometry(1.7, 5.2, 40, 1, true); g.translate(0, -2.6, 0); this.con = new THREE.Mesh(g, this.feix); this.con.position.set(0.85, 2.55, 0.1); this.con.renderOrder = 2; this.grup.add(this.con);
    this.focus.castShadow = true; this.focus.shadow.mapSize.set(1024, 1024); this.focus.shadow.bias = -0.001; this.focus.shadow.normalBias = 0.03; this.focus.shadow.camera.near = 0.6; this.focus.shadow.camera.far = 14;      // (amb ombra: si no, travessa la presa)
    for (const [x, y, z, k] of [[-1.2, 4.2, 2.6, 26], [1.6, 3.4, 2.2, 16]]) { const l = new THREE.PointLight('#bfeee2', k, 7, 1.5); l.position.set(x, y, z); this.grup.add(l); }      // (perquè es llegeixi el volum, que a sota l'aigua tot és fosc)
    this.focus.position.set(0.9, 2.55, 0.1); this.grup.add(this.focus, this.focus.target);
    this.mou(0, 0, 0);
  }

  /** `brac`, l'angle del braç (0, pla; amunt, positiu); `gira`, quant ha girat el cap; `llum`, 0..1; `mira`, cap on apunta el projector (0, recte; avall, negatiu). */
  mou(brac: number, gira: number, llum: number, mira = -0.12): void {
    this.colze.rotation.z = brac; this.cap.rotation.x = gira;
    this.ull.emissiveIntensity = 5 * llum; (this.halo.material as THREE.SpriteMaterial).opacity = 0.75 * llum; this.feix.uniforms.k.value = llum; this.focus.intensity = 95 * llum;
    this.con.rotation.z = Math.PI / 2 + mira; this.focus.target.position.set(0.9 + Math.cos(mira) * 4, 2.55 + Math.sin(mira) * 4, 0.1);
    const x = this.grup.position.x; if (this.xAbans !== null) this.tornada += x - this.xAbans; this.xAbans = x;
    // Les plaques donen la volta a la cadena amb el que ha avançat
    const volta = 4 * MIG + 2 * Math.PI * ROD, m = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), P = new THREE.Vector3(), U = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < PLAQUES; i++) {
      let s = (((i / PLAQUES) * volta + this.tornada) % volta + volta) % volta, a = 0;      // (per sobre, cap endavant)
      if (s < 2 * MIG) P.set(-MIG + s, ROD, 0);
      else if ((s -= 2 * MIG) < Math.PI * ROD) { a = -s / ROD; P.set(MIG + Math.sin(-a) * ROD, Math.cos(a) * ROD, 0); }
      else if ((s -= Math.PI * ROD) < 2 * MIG) { a = Math.PI; P.set(MIG - s, -ROD, 0); }
      else { s -= 2 * MIG; a = Math.PI - s / ROD; P.set(-MIG - Math.sin(s / ROD) * ROD, -Math.cos(s / ROD) * ROD, 0); }
      q.setFromAxisAngle(Z, a); P.x -= 0.25; P.y += ROD + 0.04;
      for (const [j, z] of [-0.84, 0.84].entries()) { P.z = z; this.plaques.setMatrixAt(j * PLAQUES + i, m.compose(P, q, U)); }
    }
    this.plaques.instanceMatrix.needsUpdate = true;
  }
  /** Les cadenes giren sense que avanci (encallada): `d`, quant giren. Abans de `mou`. */
  rodola(d: number): void { this.tornada += d; }
  /** Torna a començar: el que ha avançat d'un salt no fa girar les cadenes. */
  posa(x: number, y: number, z: number): void { this.grup.position.set(x, y, z); this.xAbans = x; }
}
