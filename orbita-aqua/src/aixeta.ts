/**
 * La sala 91, a fora: la mànega on s'omplien les naus, amb la roda; els cascos i la corda de l'Iri i la Vet; i l'escena del final: la primera
 * gota, el fil d'aigua i la Cantimplora (la de Vesper, models/cantimplora.glb) que hi ve a beure. Les regles són a src/mon.ts (`roda`).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CORDA, RODA, type Mon, type Qui, type Tram } from './mon.ts';

const { sin, cos, min, max, PI } = Math, suau = THREE.MathUtils.smoothstep;
/** L'escena: quan es desprèn la primera gota, quan arriba la nau i quan s'acaba. */
const GOTA = 3.6, ARRIBA = 14; export const DURA = 27;
const Z = -0.55, GOTES = 46, CADA = 0.78, VIATGE = 10.5;

export interface Peces { ferro: THREE.Material; acer: THREE.Material; bronze: THREE.MeshStandardMaterial; fosc: THREE.Material; groc: THREE.Material; panell: THREE.Material; blanc: THREE.Material;
  caixa: (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D) => THREE.Mesh; brilla: (c: string, mida: number, op: number) => THREE.Sprite; llum: (c: string, e: number) => THREE.MeshStandardMaterial }

export class Aixeta {
  /** Els llums: són sempre a l'escena, encara que la resta no hi sigui (el nombre de llums no pot canviar). */ focus: THREE.PointLight[] = [];
  /** El que es mou. */ get vius(): Set<THREE.Object3D> { return new Set([this.roda, this.nau, this.fn, this.corda, this.aigua]); }
  grup = new THREE.Group(); /** On és la boca de la mànega, i el mig de la roda. */ boca: THREE.Vector3; mig: THREE.Vector3;
  /** Quanta estona fa que ha començat l'escena del final (-1, si no). */ t = -1;
  private roda = new THREE.Group(); private llums: THREE.MeshStandardMaterial[] = []; private halos: THREE.Sprite[] = []; private aigua: THREE.InstancedMesh; private u = { t: { value: 0 } };
  private nau = new THREE.Group(); private tancs: THREE.MeshStandardMaterial[] = []; private flames: THREE.Object3D[] = []; private cami!: THREE.CatmullRomCurve3; private corda: THREE.Mesh; private equips: THREE.Object3D[] = []; private tremola = 0; private begut = 0; private xarrup = 0;
  private final: THREE.Vector3;

  constructor(public T: Tram, p: Peces, cossos: Record<Qui, THREE.Object3D>) {
    const [rx, ry] = T.roda!, terra = T.oy + T.H - T.d.fora!, G = this.grup, h = ry - terra; this.mig = new THREE.Vector3(rx, ry, 0);
    const cil = (r0: number, r1: number, l: number, m: THREE.Material, x: number, y: number, z: number, eix: 'x' | 'y' | 'z', pare: THREE.Object3D = G, costats = 28) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, costats), m); o.position.set(x, y, z); if (eix === 'x') o.rotation.z = -PI / 2; if (eix === 'z') o.rotation.x = PI / 2; o.castShadow = o.receiveShadow = true; pare.add(o); return o; };
    const anell = (r: number, g: number, m: THREE.Material, x: number, y: number, z: number, eix: 'x' | 'y' | 'z', pare: THREE.Object3D = G) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, g, 12, 40), m); o.position.set(x, y, z); if (eix === 'x') o.rotation.y = PI / 2; if (eix === 'y') o.rotation.x = PI / 2; o.castShadow = o.receiveShadow = true; pare.add(o); return o; };
    /** Una brida: dos plats i els cargols. */
    const brida = (r: number, x: number, y: number, z: number, eix: 'x' | 'y') => { for (const s of [-0.07, 0.07]) cil(r, r, 0.11, p.acer, x + (eix === 'x' ? s : 0), y + (eix === 'y' ? s : 0), z, eix); for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * PI, c = cos(a) * (r - 0.09), s = sin(a) * (r - 0.09); cil(0.04, 0.04, 0.36, p.fosc, x + (eix === 'x' ? 0 : c), y + (eix === 'x' ? c : 0), z + s, eix, G, 6); } };

    // --- El pal: la canonada que puja del dipòsit, amb la base, les traves i l'escala de servei ---
    const zp = -1.55; p.caixa(3.4, 0.3, 2.2, p.acer, rx, terra + 0.15, zp, G); p.caixa(2.5, 0.35, 1.8, p.groc, rx, terra + 0.45, zp, G); cil(0.62, 0.95, 1, p.ferro, rx, terra + 1.1, zp, 'y'); cil(0.52, 0.52, h - 1.2, p.ferro, rx, terra + 1 + (h - 1.2) / 2, zp, 'y');
    for (let y = terra + 2.4; y < ry - 1.4; y += 2.3) brida(0.74, rx, y, zp, 'y');
    for (const s of [-1, 1]) { const a = new THREE.Vector3(rx + s * 3.4, terra, zp), b = new THREE.Vector3(rx + s * 0.4, ry - 3.4, zp), l = a.distanceTo(b), o = cil(0.09, 0.09, l, p.acer, (a.x + b.x) / 2, (a.y + b.y) / 2, zp, 'y'); o.rotation.z = Math.atan2(a.x - b.x, b.y - a.y); p.caixa(0.8, 0.18, 0.9, p.acer, a.x, terra + 0.09, zp, G); }
    for (const s of [-0.24, 0.24]) p.caixa(0.05, h - 3, 0.05, p.groc, rx + s, terra + 1.2 + (h - 3) / 2, zp + 0.72, G); for (let y = terra + 1.4; y < ry - 1.9; y += 0.36) p.caixa(0.48, 0.045, 0.045, p.groc, rx, y, zp + 0.72, G);
    for (const s of [0.66, 0.8]) cil(0.045, 0.045, h - 1.6, p.fosc, rx - s, terra + 0.5 + (h - 1.6) / 2, zp + 0.1, 'y', G, 10);
    // --- La vàlvula i la roda ---
    const cos0 = new THREE.Mesh(new THREE.SphereGeometry(0.92, 36, 24), p.ferro); cos0.position.set(rx, ry, zp); cos0.castShadow = cos0.receiveShadow = true; G.add(cos0); cil(0.5, 0.62, 0.5, p.acer, rx, ry, zp + 0.8, 'z'); for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI; cil(0.045, 0.045, 0.12, p.fosc, rx + cos(a) * 0.43, ry + sin(a) * 0.43, zp + 1.06, 'z', G, 6); }
    this.roda.position.set(rx, ry, Z); G.add(this.roda); const R = this.roda; anell(RODA.r, 0.085, p.bronze, 0, 0, 0, 'z', R); anell(RODA.r * 0.6, 0.035, p.bronze, 0, 0, 0, 'z', R); cil(0.2, 0.24, 0.32, p.bronze, 0, 0, 0, 'z', R); cil(0.1, 0.1, 0.1, p.acer, 0, 0, 0.2, 'z', R, 6);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 2 * PI, o = cil(0.04, 0.062, RODA.r - 0.1, p.bronze, cos(a) * RODA.r * 0.5, sin(a) * RODA.r * 0.5, 0, 'y', R, 12); o.rotation.z = a - PI / 2; const n = cil(0.12, 0.12, 0.26, p.bronze, cos(a) * RODA.r, sin(a) * RODA.r, 0, 'y', R, 14); n.rotation.z = a; }
    for (const s of [-1, 1]) { const o = cil(0.115, 0.115, 0.5, p.fosc, s * RODA.r, 0, 0, 'y', R, 16); o.castShadow = true; }      // (on s'hi agafen: cautxú)
    // --- La mànega: un tram de canonada, la part flexible i la boca ---
    const x1 = rx + 4.4; cil(0.42, 0.42, 3.8, p.ferro, rx + 2.5, ry, zp, 'x'); brida(0.66, rx + 1.15, ry, zp, 'x'); brida(0.66, x1, ry, zp, 'x'); p.caixa(0.5, 0.22, 0.5, p.acer, rx + 2.8, ry + 0.48, zp, G); const man = cil(0.2, 0.2, 0.1, p.blanc, rx + 2.8, ry + 0.78, zp + 0.12, 'z'); man.castShadow = false; anell(0.2, 0.03, p.acer, rx + 2.8, ry + 0.78, zp + 0.17, 'z'); p.caixa(0.02, 0.15, 0.02, p.fosc, rx + 2.84, ry + 0.82, zp + 0.19, G).rotation.z = -0.6;
    this.boca = new THREE.Vector3(rx + 11.6, ry + 1.5, -0.7); const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x1, ry, zp), new THREE.Vector3(x1 + 1.3, ry - 0.06, zp), new THREE.Vector3(x1 + 3.4, ry - 0.5, -1.25), new THREE.Vector3(x1 + 5.2, ry + 0.35, -0.9), this.boca.clone().add(new THREE.Vector3(-0.9, -0.28, 0))]);
    const man0 = new THREE.Mesh(new THREE.TubeGeometry(c, 90, 0.3, 18), p.fosc); man0.castShadow = man0.receiveShadow = true; G.add(man0);
    { const n = 62, o = new THREE.InstancedMesh(new THREE.TorusGeometry(0.315, 0.05, 10, 28), p.acer, n), q = new THREE.Object3D(); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; q.position.copy(c.getPointAt(k)); q.lookAt(q.position.clone().add(c.getTangentAt(k))); q.updateMatrix(); o.setMatrixAt(i, q.matrix); } o.castShadow = o.receiveShadow = true; G.add(o); }
    const b = new THREE.Group(), dir = c.getTangentAt(1); b.position.copy(this.boca); b.rotation.z = Math.atan2(dir.y, dir.x) * 0.6; G.add(b); cil(0.4, 0.36, 0.5, p.bronze, -0.75, 0, 0, 'x', b); anell(0.41, 0.06, p.acer, -0.5, 0, 0, 'x', b); cil(0.6, 0.4, 0.42, p.bronze, -0.26, 0, 0, 'x', b); anell(0.6, 0.065, p.bronze, -0.04, 0, 0, 'x', b); cil(0.5, 0.5, 0.03, p.fosc, -0.05, 0, 0, 'x', b);
    for (const s of [-1, 1]) { const o = p.caixa(0.5, 0.07, 0.16, p.groc, -0.55, s * 0.55, 0, b); o.rotation.z = s * -0.2; }
    for (let k = 0; k < 3; k++) { const a = 0.5 + k * 1.05, l = p.llum('#ff5a3c', 2.5), o = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), l); o.position.set(-0.75, cos(a) * 0.4, sin(a) * 0.4); b.add(o); this.llums.push(l); const q = p.brilla('#ff5a3c', 0.7, 0.5); q.position.copy(o.position).multiplyScalar(1.08); b.add(q); this.halos.push(q); }
    const l1 = new THREE.PointLight('#ffc07a', 22, 9, 1.6); l1.position.set(rx - 1.2, ry + 2.5, 2); G.add(l1); this.focus.push(l1);
    // (el focus de servei que la il·lumina, en un braç)
    p.caixa(0.06, 2.1, 0.06, p.acer, rx - 0.7, ry + 1.5, zp, G); p.caixa(0.5, 0.2, 0.3, p.fosc, rx - 0.85, ry + 2.55, zp + 0.2, G).rotation.z = -0.35; const f = p.caixa(0.4, 0.05, 0.22, p.llum('#ffdca8', 5), rx - 0.81, ry + 2.44, zp + 0.2, G); f.rotation.z = -0.35; f.castShadow = false; const hf = p.brilla('#ffc98a', 2.2, 0.5); hf.position.set(rx - 0.8, ry + 2.35, zp + 0.4); G.add(hf);

    // --- A sobre del buc: baranes, una antena, plaques solars, canonades i llums de posició ---
    const alt = (x: number) => { let y = 0; for (let f2 = 0; f2 < T.H; f2++) if (T.mapa[f2][x] === '#') { y = T.H - f2; break; } return T.oy + y; };
    for (let x = 6; x < T.W - 2; x++) { const y = alt(x), X = T.ox + x + 0.5, junt = alt(x + 1) === y; if (Math.abs(X - rx) < 2.2) continue; p.caixa(0.04, 0.42, 0.04, p.groc, X, y + 0.21, -2.3, G); if (junt) p.caixa(1, 0.04, 0.04, p.groc, X + 0.5, y + 0.42, -2.3, G); }
    const placa = (x: number, y: number, s: number) => { cil(0.08, 0.1, 2.2, p.acer, x, y + 1.1, -2, 'y'); const o = new THREE.Group(); o.position.set(x, y + 2.4, -2); o.rotation.set(-0.5, s * 0.35, 0); p.caixa(3.6, 0.08, 0.1, p.acer, 0, 0, -0.06, o); for (const a of [-1, 1]) { p.caixa(1.65, 2.2, 0.05, p.panell, a * 0.95, 0, 0, o); for (let k = -2; k <= 2; k++) p.caixa(1.65, 0.025, 0.02, p.acer, a * 0.95, k * 0.44, 0.03, o).castShadow = false; for (const k of [-0.82, 0, 0.82]) p.caixa(0.025, 2.2, 0.02, p.acer, a * 0.95 + k, 0, 0.03, o).castShadow = false; } G.add(o); };
    placa(T.ox + 18.5, terra, 1); placa(T.ox + 47.5, terra, -1); placa(T.ox + 53, terra, -1);
    { const x = T.ox + 13.5, y = alt(13), pl = new THREE.Mesh(new THREE.SphereGeometry(1.5, 36, 14, 0, PI * 2, 0, 0.85), p.blanc); pl.castShadow = pl.receiveShadow = true; const o = new THREE.Group(); pl.position.y = -1.5; pl.rotation.x = PI; pl.position.y = 1.5; o.add(pl); cil(0.025, 0.025, 1.1, p.acer, 0, 0.75, 0, 'y', o, 8); const n = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), p.bronze); n.position.y = 1.3; o.add(n); o.position.set(x, y + 1.5, -1.7); o.rotation.set(0.5, 0, -0.75); G.add(o); cil(0.12, 0.2, 1.5, p.acer, x, y + 0.75, -1.7, 'y'); }
    for (const [x, y0] of [[22.5, 3.6], [62.5, 4.4]] as const) { const y = alt(Math.floor(x)); cil(0.03, 0.06, y0, p.acer, T.ox + x, y + y0 / 2, -1.6, 'y', G, 8); for (const k of [0.45, 0.7]) p.caixa(0.9 - k * 0.7, 0.03, 0.03, p.acer, T.ox + x, y + y0 * k, -1.6, G); const q = p.brilla('#ff5436', 1.3, 0.8); q.position.set(T.ox + x, y + y0 + 0.05, -1.5); G.add(q); this.polsos.push(q); }
    for (const [a, z1] of [[-1.35, 0.1], [-1.75, 0.07]]) cil(z1, z1, rx - T.ox - 28, p.fosc, (T.ox + 27 + rx - 1) / 2, terra + 0.22, a, 'x', G, 12);
    // (el llum de la resclosa d'aire, per on surten)
    const ll = new THREE.PointLight('#ffb86c', 10, 7, 1.5); ll.position.set(T.ox + 2.5, terra - 2.6, 0.2); G.add(ll); this.focus.push(ll); const le = p.caixa(0.7, 0.07, 0.1, p.llum('#ffcf95', 4), T.ox + 2.2, terra - 2.12, -1.6, G); le.castShadow = false;

    // --- L'aigua: boles que tremolen, sense gravetat ---
    const g = new THREE.IcosahedronGeometry(1, 12); this.aigua = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, vertexShader: `uniform float t; varying vec3 n, v, q; varying float mida; void main(){ float f = float(gl_InstanceID) * 2.4; vec3 p = normalize(position); mida = length(instanceMatrix[0].xyz);
        float w = 1. + (sin(p.x * 2.3 + t * 2.1 + f) * sin(p.y * 2. - t * 1.7 + f) + .5 * sin(p.z * 4. + p.x * 3. + t * 3.1 + f)) * .075; vec3 e = p * vec3(1.06 - .05 * sin(t * 1.9 + f), 1., 1.) * w; vec4 m = modelMatrix * instanceMatrix * vec4(e, 1.); n = normalize(p + vec3(cos(p.x * 2.3 + t * 2.1 + f), sin(p.y * 2. - t * 1.7 + f), cos(p.z * 4. + t * 3. + f)) * .09); q = m.xyz; v = normalize(cameraPosition - m.xyz); gl_Position = projectionMatrix * viewMatrix * m; }`,
      fragmentShader: `uniform float t; varying vec3 n, v, q; varying float mida; void main(){ vec3 N = normalize(n), V = normalize(v); float c = max(0., dot(N, V)), f = pow(1. - c, 2.6); vec3 L = normalize(vec3(-.55, .62, .56)), r = reflect(-V, N), tr = refract(-V, N, .75);
        vec3 col = mix(vec3(.01, .12, .2), vec3(.05, .42, .55), smoothstep(-.7, .9, dot(N, L))); col += vec3(.75, .58, .36) * smoothstep(.15, .95, -r.y) * .45;                       // (Aqua s'hi reflecteix, a sota)
        col += vec3(.45, .85, .95) * pow(max(0., dot(tr, -L)), 7.) * .9;                                                                // (la llum del sol, que la travessa i surt per l'altra banda)
        float cau = sin(tr.x * 13. + t * 1.4) * sin(tr.y * 11. - t * 1.1 + tr.x * 5.); col += vec3(.2, .5, .55) * smoothstep(.6, 1., cau) * .35 * c; col += f * vec3(.5, .85, 1.) * .75; float s = max(0., dot(r, L)); col += pow(s, 160.) * 3. + pow(s, 18.) * vec3(.5, .7, .8) * .28; gl_FragColor = vec4(pow(col, vec3(.85)), .66 + f * .34 + pow(s, 40.)); }` }), GOTES); this.aigua.frustumCulled = false; this.aigua.renderOrder = 9; this.aigua.visible = false; G.add(this.aigua);

    // --- La Cantimplora ---
    this.final = this.boca.clone().add(new THREE.Vector3(17.5, 5.4, -1.2)); const S = 12 / 36; this.nau.visible = false; G.add(this.nau);
    void new GLTFLoader().loadAsync('models/cantimplora.glb').then(({ scene: m }) => { const nous = [0, 1, 2].map((k) => k); m.traverse((o) => { if (/^flama_/.test(o.name)) this.flames.push(o); else if (o instanceof THREE.Mesh) { o.castShadow = o.receiveShadow = true; const d = /^diposit(\d)/.exec(o.name); if (d && nous.includes(Number(d[1]))) { const k = 2 - Number(d[1]); this.tancs[k] ??= (o.material as THREE.MeshStandardMaterial).clone(); this.tancs[k].emissive.set('#1f8fb8'); this.tancs[k].emissiveIntensity = 0; o.material = this.tancs[k]; } } }); m.scale.setScalar(S); m.rotation.y = PI / 2; this.nau.add(m); });      // (el morro, cap a l'esquerra)
    const fn = (this.fn = new THREE.Object3D()); fn.position.set(-7.6, 0.4, 3.4); this.nau.add(fn); for (const s of [-1, 1]) { const q = p.brilla('#fff0cf', 1.5, 0.75); q.position.set(-6.1, -0.9, s * 1.1 + 0.4); this.nau.add(q); }
    const morro = this.final.clone().add(new THREE.Vector3(-6, -1.1, 0.8)), B0 = this.boca; this.cami = new THREE.CatmullRomCurve3([B0.clone().add(new THREE.Vector3(0.15, 0.03, 0)), B0.clone().add(new THREE.Vector3(2.4, 0.35, 0.1)), B0.clone().add(new THREE.Vector3(5.2, 0.5, 0.3)), B0.clone().add(new THREE.Vector3(8, 1.5, 0.2)), morro]);

    // --- Els cascos, les motxilles d'aire i la corda ---
    const vid = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n, v; void main(){ vec4 m = modelMatrix * vec4(position, 1.); n = normalize(mat3(modelMatrix) * normal); v = normalize(cameraPosition - m.xyz); gl_Position = projectionMatrix * viewMatrix * m; }',
      fragmentShader: 'varying vec3 n, v; void main(){ vec3 N = normalize(n), V = normalize(v), L = normalize(vec3(-.45, .6, .66)); float f = pow(1. - max(0., dot(N, V)), 2.4), s = max(0., dot(reflect(-V, N), L)); gl_FragColor = vec4(mix(vec3(.55, .8, .95), vec3(1.), pow(s, 30.)), .05 + f * .75 + pow(s, 60.) * .95 + pow(s, 8.) * .12); }' });
    for (const q of ['vet', 'iri'] as const) { const arrel = cossos[q]; arrel.updateMatrixWorld(true); const cap = arrel.getObjectByName('cap'), pit = arrel.getObjectByName('pit'); if (!cap || !pit) continue; const on = new THREE.Vector3(), color = q === 'vet' ? '#3f7fd0' : '#5f9a45';
      const pinta = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 }), casc = new THREE.Group(); cap.getWorldPosition(on); casc.position.copy(on).add(new THREE.Vector3(0, 0.1, 0.015)); const esf = new THREE.Mesh(new THREE.SphereGeometry(0.205, 32, 24), vid); esf.renderOrder = 7; casc.add(esf); const a = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.026, 12, 32), p.blanc); a.rotation.x = PI / 2; a.position.y = -0.155; casc.add(a); const ll2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.05), p.llum('#e8f6ff', 4)); ll2.position.set(0, 0.205, 0.04); casc.add(ll2); cap.attach(casc);
      const mot = new THREE.Group(); pit.getWorldPosition(on); mot.position.copy(on).add(new THREE.Vector3(0, 0.05, -0.125)); p.caixa(0.2, 0.24, 0.1, p.blanc, 0, 0, 0, mot); p.caixa(0.205, 0.05, 0.105, pinta, 0, 0.045, 0, mot); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.15, 4, 12), pinta); o.position.set(s * 0.06, -0.01, -0.07); o.castShadow = true; mot.add(o); } pit.attach(mot); this.equips.push(casc, mot); casc.visible = mot.visible = false; }
    this.corda = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#e8873a', roughness: 0.8, emissive: '#7a3608', emissiveIntensity: 0.35 })); this.corda.castShadow = true; this.corda.frustumCulled = false; this.corda.visible = false; G.add(this.corda);
  }
  private polsos: THREE.Sprite[] = [];

  comenca(): void { this.t = 0; this.begut = 0; }
  private fn!: THREE.Object3D; private farP = new THREE.Vector3();
  /** On és el far de la nau, si hi és: la llum la posa la vista, que en té sempre el mateix nombre. */
  far(): THREE.Vector3 | null { return this.nau.visible ? this.fn.getWorldPosition(this.farP) : null; }
  para(): void { this.t = -1; this.nau.visible = this.aigua.visible = false; }
  /** S'hi ha agafat una de sola: cedeix una mica i torna. */
  sacseja(): void { this.tremola = 1; }
  /** On mira la càmera a l'escena: x, y i quanta alçada s'hi veu. */
  camera(as: number): [number, number, number] {
    const a = suau(this.t, 4.2, 11.5), b = suau(this.t, 17, 26), B = this.boca, x0 = (this.mig.x + B.x) / 2 + 0.6, x1 = (this.mig.x + this.final.x) / 2 + 3, y1 = (this.mig.y + this.final.y) / 2 - 0.6;
    return [x0 + (x1 - x0) * a, this.mig.y + 0.5 + (y1 - this.mig.y - 0.5) * a - b * 3, max(8.6, 15.5 / as) * (1 - a) + max(22, 42 / as) * a + b * max(9, 16 / as)];
  }

  frame(m: Mon, dt: number, t: number): { xarrup: boolean; gota: boolean } {
    this.u.t.value = t; const hi = m.trams[m.e.t] === this.T, fa = this.t >= 0, r = { xarrup: false, gota: false }; for (const e of this.equips) e.visible = hi; for (const q of this.polsos) q.material.opacity = max(0, sin(t * 1.7)) ** 2;
    this.tremola = max(0, this.tremola - dt * 1.6); this.roda.rotation.z = (hi ? m.angleRoda() : 0) + sin(t * 34) * this.tremola ** 2 * 0.05; const obert = hi && (m.e.roda ?? 0) >= 1; for (const l of this.llums) l.emissive.set(obert ? '#5dffa0' : '#ff5a3c'); for (const h of this.halos) { h.material.color.set(obert ? '#5dffa0' : '#ff5a3c'); h.material.opacity = 0.45 + sin(t * 3) * 0.12; }
    // la corda: pel camí, i més fluixa com més a prop són
    const a = m.e.altra, j = m.e.jo; this.corda.visible = hi && !!a && !a.amb; if (this.corda.visible && a) {
      const ps = [[a.x, a.y], ...(j.roda === undefined || !a.roda ? m.e.corda ?? [] : []), [j.x, j.y]].filter((p, i, v) => !i || i === v.length - 1 || (i % 2 === 0 && Math.hypot(p[0] - j.x, p[1] - j.y) > 0.4 && Math.hypot(p[0] - a.x, p[1] - a.y) > 0.4)), d = Math.hypot(a.x - j.x, a.y - j.y), fluixa = max(0, CORDA + 0.5 - d) * 0.35, v = ps.map(([x, y]) => new THREE.Vector3(x, y - 0.05, 0.02));
      if (v.length < 5) {      // (i agafades totes dues, la corda fa la volta per fora de la roda)
        const A = v[0], B = v[v.length - 1], n = 6; v.length = 0; for (let i = 0; i <= n; i++) { const k = i / n, p = A.clone().lerp(B, k), q = sin(k * PI); p.y -= q * fluixa; p.x += sin(k * 2 * PI + t * 0.9) * fluixa * 0.22; p.z += sin(k * PI * 2 + t * 0.7) * 0.2 * fluixa + q * 0.25; if (j.roda !== undefined && a.roda !== undefined) { const l = B.clone().sub(A).normalize(), s = (j.roda ? 1 : -1) * Math.sqrt(q) * 2.15; p.x += l.y * s; p.y -= l.x * s; } v.push(p); } }
      this.corda.geometry.dispose(); this.corda.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), 40, 0.022, 7); }
    if (!fa) return r; const abans = this.t; this.t += dt; const s = this.t;
    if (abans < GOTA && s >= GOTA) r.gota = true;
    // la nau: ve de dalt a la dreta, frena, i s'acosta al fil d'aigua
    const k = suau(s, 5.5, ARRIBA), e = 1 - (1 - k) ** 2; this.nau.visible = s > 5; this.xarrup = max(0, this.xarrup - dt * 2.2); this.nau.position.copy(this.final).add(new THREE.Vector3((1 - e) * 34 + sin(t * 0.5) * 0.12 - this.xarrup * 0.07, (1 - e) * 13 + sin(t * 0.7) * 0.14, (1 - e) * -16)); this.nau.rotation.set((1 - e) * 0.25 + sin(t * 0.4) * 0.015, (1 - e) * -0.35, (1 - e) * 0.3 + sin(t * 0.55) * 0.018);
    for (const f of this.flames) { f.visible = k < 0.8; f.scale.setScalar(0.85 + sin(t * 41) * 0.12); }
    // les gotes: la primera creix a la boca i es desprèn; les altres la segueixen, una darrere l'altra
    this.aigua.visible = true; const o = new THREE.Object3D(); let arribades = 0;
    for (let i = 0; i < GOTES; i++) {
      const neix = i ? GOTA + 0.5 + i * CADA : 0.5, creix = i ? 0.5 : GOTA - 0.5, u = s - neix - creix, mida = i ? 0.3 + 0.13 * sin(i * 7.3) ** 2 : 0.72, dura = VIATGE + (i ? 0 : 1.2) - min(3, i * 0.25); let esc = 0; const kk = THREE.MathUtils.clamp(u / dura, 0, 1);
      if (s > neix && u <= 0) { const c = 1 + u / creix; esc = mida * Math.cbrt(c); o.position.copy(this.boca); o.position.x += esc * 0.75; } else if (u > 0 && kk < 1) { o.position.copy(this.cami.getPointAt(min(1, kk))); o.position.x += mida * 0.75 * (1 - kk); o.position.y += sin(i * 4.1 + s) * 0.07; esc = mida * (1 - suau(kk, 0.94, 1) * 0.9); } else if (kk >= 1) { arribades++; esc = 0; }
      o.scale.setScalar(max(0.0001, esc)); o.updateMatrix(); this.aigua.setMatrixAt(i, o.matrix); }
    this.aigua.instanceMatrix.needsUpdate = true; if (arribades > this.begut) { this.begut = arribades; this.xarrup = 1; r.xarrup = true; }
    const ple = this.begut / 11; this.tancs.forEach((q, i) => { q.emissiveIntensity += (THREE.MathUtils.clamp(ple * 3 - i, 0, 1) * 1.1 - q.emissiveIntensity) * (1 - Math.exp(-dt * 2)); });
    return r;
  }
}
