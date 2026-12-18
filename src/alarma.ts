/**
 * El que hi posa la Kessel, sense ningú: el rètol de «Dies sense incidents», amb xifres de làmines que giren, i els focus de la corona de
 * la presa. Només es veu a les escenes noves; el valor i els llums els diu cada escena.
 */
import * as THREE from 'three';
import { T } from './text.ts';

const X = 17.72, Y = 2.82, Z = -2.1, AMPLE = 2.1, ALT = 1.5, XW = 0.46, XH = 0.68, FOCUS = 6;
interface Xifra { dalt: THREE.Mesh; baix: THREE.Mesh; fulla: THREE.Group; cara: THREE.Mesh }

export class Alarma {
  grup = new THREE.Group(); private xifres: Xifra[] = []; private llum = new THREE.PointLight('#fff1d0', 0, 4.5, 1.5); private bombeta: THREE.MeshStandardMaterial;
  private focus: { m: THREE.MeshStandardMaterial; h: THREE.Sprite; feix: THREE.ShaderMaterial }[] = []; private blanca: THREE.PointLight[] = [];

  constructor(ferro: THREE.MeshStandardMaterial, taca: THREE.Texture) {
    const g = this.grup, fosc = new THREE.MeshStandardMaterial({ color: '#1c2224', roughness: 0.7, metalness: 0.5 });
    const caixa = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ombra = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = ombra; o.receiveShadow = true; g.add(o); return o; };
    // --- El rètol ---
    for (const s of [-0.8, 0.8]) caixa(0.09, Y + ALT / 2 - 1.1, 0.09, fosc, X + s, (Y + ALT / 2 + 1.1) / 2, Z - 0.1);
    caixa(AMPLE, ALT, 0.1, ferro, X, Y, Z); caixa(AMPLE - 0.1, ALT - 0.1, 0.02, fosc, X, Y, Z + 0.055, false);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 280; const q = cv.getContext('2d')!; q.fillStyle = '#16302c'; q.fillRect(0, 0, 1024, 280); q.fillStyle = '#c9bf9f'; q.textAlign = 'center';
    const lletra = (s: string, font: string, mida: number, y: number) => { q.font = `${mida}px ${font}`; const w = q.measureText(s).width; if (w > 960) q.font = `${(mida * 960) / w}px ${font}`; q.fillText(s, 512, y); };
    lletra(T.escenes.retol.toUpperCase(), '"Saira Stencil One"', 130, 138); q.font = '700 66px "Saira Condensed"'; q.fillText(T.escenes.retol_sota, 512, 230);
    q.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 260; i++) { q.globalAlpha = ((i * 37) % 40) / 160; q.fillStyle = '#6b4a2a'; q.beginPath(); q.arc((i * 397) % 1024, (i * 211) % 280, (i * 13) % 6, 0, 7); q.fill(); }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const cap = new THREE.Mesh(new THREE.PlaneGeometry(AMPLE - 0.16, (AMPLE - 0.16) * 0.273), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 })); cap.position.set(X, Y + 0.42, Z + 0.07); cap.receiveShadow = true; g.add(cap);
    // (les xifres: mig full quiet a dalt, mig a baix, i un que cau)
    const at = document.createElement('canvas'); at.width = 1280; at.height = 190; const a = at.getContext('2d')!; a.fillStyle = '#14181a'; a.fillRect(0, 0, 1280, 190); a.fillStyle = '#a39a80'; a.textAlign = 'center'; a.textBaseline = 'middle'; a.font = '170px "Saira Stencil One"'; for (let i = 0; i < 10; i++) a.fillText(String(i), i * 128 + 64, 103);
    const atles = new THREE.CanvasTexture(at); atles.colorSpace = THREE.SRGBColorSpace; atles.anisotropy = 8; const paper = new THREE.MeshStandardMaterial({ map: atles, roughness: 0.6, emissive: '#ffffff', emissiveMap: atles, emissiveIntensity: 0.12, side: THREE.DoubleSide });
    const mig = (dy: number, pare: THREE.Object3D) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(XW, XH / 2).translate(0, dy, 0), paper); pare.add(o); return o; };
    for (let i = 0; i < 3; i++) { const p = new THREE.Group(); p.position.set(X + (i - 1) * 0.56, Y - 0.27, Z + 0.075); g.add(p); const f = new THREE.Group(); f.position.z = 0.012; p.add(f); this.xifres.push({ dalt: mig(XH / 4, p), baix: mig(-XH / 4, p), fulla: f, cara: mig(XH / 4, f) }); const r = new THREE.Mesh(new THREE.BoxGeometry(XW, 0.012, 0.03), fosc); r.position.z = 0.012; p.add(r); }
    this.bombeta = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff1d0', emissiveIntensity: 0 }); caixa(0.05, 0.05, 0.5, fosc, X, Y + ALT / 2 + 0.12, Z + 0.25); caixa(0.7, 0.05, 0.12, fosc, X, Y + ALT / 2 + 0.14, Z + 0.5); caixa(0.6, 0.03, 0.08, this.bombeta, X, Y + ALT / 2 + 0.1, Z + 0.5, false);
    this.llum.position.set(X, Y + 0.65, Z + 1.0); g.add(this.llum);

    // --- Els focus de la corona, de lluny a prop: cada un, amb el seu feix cap a l'aigua ---
    for (let k = 0; k < FOCUS; k++) {
      const z = -30 + k * 5.5, m = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#e6f6ff', emissiveIntensity: 0 }); caixa(0.08, 3, 0.08, fosc, 12.7, 9.6, z); caixa(0.16, 0.42, 0.62, fosc, 12.62, 11.05, z).rotation.z = -0.55; const c = caixa(0.04, 0.34, 0.54, m, 12.53, 11.0, z, false); c.rotation.z = -0.55;
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: taca, color: '#dff3ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); h.scale.setScalar(2.6); h.position.set(12.45, 10.98, z + 0.1); g.add(h);
      const feix = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 n, e; void main(){ u = uv; vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
        fragmentShader: 'uniform float k; varying vec2 u; varying vec3 n, e; void main(){ float v = pow(clamp(abs(dot(n, e)), 0., 1.), 2.); gl_FragColor = vec4(vec3(.8, .95, 1.) * v * pow(clamp(u.y, 0., 1.), 1.7) * .3 * k, 1.); }' });
      const con = new THREE.Mesh(new THREE.ConeGeometry(1.5, 5.2, 32, 1, true).translate(0, -2.6, 0), feix); con.position.set(12.5, 11, z); con.rotation.z = -0.72; con.renderOrder = 8; g.add(con); this.focus.push({ m, h, feix });
    }
    for (const [x, y, z] of [[11.4, 10.6, -0.2], [15.8, 8.6, 3]]) { const l = new THREE.PointLight('#d8eefa', 0, 11, 1.3); l.position.set(x, y, z); g.add(l); this.blanca.push(l); }
    this.posaXifres([2, 1, 4]); g.visible = false;
  }
  private tria(o: THREE.Mesh, n: number, dalt: boolean): void { const u = o.geometry.attributes.uv, y = dalt ? 0.5 : 0; [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([a, b], i) => u.setXY(i, (n + a) / 10, y + b / 2)); u.needsUpdate = true; }
  /** El valor de cada xifra. Entre un enter i el següent (cap avall), la fulla va caient: 3,4 vol dir que ja ha fet el 60% del pas del 4 al 3. */
  posaXifres(vs: number[]): void {
    this.xifres.forEach((x, i) => {
      const v = vs[i], nou = Math.floor(v), f = v === nou ? 1 : 1 - (v - nou), vell = (nou + 1) % 10, n = ((nou % 10) + 10) % 10; this.tria(x.dalt, n, true); this.tria(x.baix, f >= 1 ? n : vell, false); x.fulla.visible = f < 1;
      // (la fulla: fins a mig camí es veu el de dalt del vell; després, el de baix del nou, que va capgirat)
      const p = x.cara.geometry.attributes.position, s = f < 0.5 ? 1 : -1; for (let k = 0; k < 4; k++) p.setY(k, s > 0 ? (k < 2 ? XH / 2 : 0) : (k < 2 ? 0 : -XH / 2)); p.needsUpdate = true; this.tria(x.cara, f < 0.5 ? vell : n, f < 0.5); x.fulla.rotation.x = f < 0.5 ? f * Math.PI : (f - 1) * Math.PI;
    });
  }
  /** Quanta llum fa el rètol (0..1), i els focus de la corona, de lluny a prop. */
  llums(retol: number, focus: number[]): void {
    this.bombeta.emissiveIntensity = 1.6 * retol; this.llum.intensity = 0.7 * retol; let k = 0;
    this.focus.forEach((f, i) => { const v = focus[i] ?? 0; f.m.emissiveIntensity = 7 * v; f.h.material.opacity = 0.7 * v; f.feix.uniforms.k.value = v; k += v * (i + 1) ** 2; }); for (const l of this.blanca) l.intensity = (34 * k) / 91;
  }
}
export const QUANTS_FOCUS = FOCUS;
