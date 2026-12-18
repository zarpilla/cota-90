/**
 * El rierol que surt de la claveguera: passa per davant de l'Iri, tomba passat el fanal i se'n va vall enllà. És una cinta estirada pel terra:
 * al mig, l'aigua, que reflecteix el cel de l'hora que és i el fanal; a les vores, el fang moll. I les pedres i els joncs de la riba.
 */
import * as THREE from 'three';
import type { Cel } from './cel.ts';

const CAMI = [[13.9, 0.5], [15.4, 0.52], [16.8, 0.6], [18.2, 0.6], [19.3, 0.42], [20.05, -0.25], [20.2, -1.5], [19.85, -3.2], [20.15, -5.2], [20.7, -7.6], [20.1, -10.5], [20.6, -14]];
const AIGUA = 0.27, RIBA = 0.46;                 // mig ample de l'aigua, i fins on arriba el moll

export class Rierol {
  private cami = new THREE.CatmullRomCurve3(CAMI.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  /** Des de quina x es veu: en una escena, la claveguera és més curta (src/cop.ts). */
  des = { value: -99 };
  private mostra = this.cami.getSpacedPoints(160);

  constructor(escena: THREE.Scene, terra: number, fanal: THREE.Vector3, pedra: THREE.Material, cel: Cel, u: { t: { value: number }; fosc: { value: number } }, r: () => number) {
    const n = 160, p: number[] = [], q: number[] = [], ix: number[] = [], llarg = this.cami.getLength();
    for (let i = 0; i <= n; i++) { const a = this.mostra[i], d = this.cami.getTangentAt(i / n); for (const s of [-1, 1]) { p.push(a.x - d.z * s * RIBA, terra + 0.012, Math.min(0.975, a.z + d.x * s * RIBA)); q.push((i / n) * llarg, s * RIBA); } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(ix);
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...u, des: this.des, fanal: { value: fanal }, dalt: { value: cel.mig }, baix: { value: cel.baix }, munt: { value: cel.prop }, hemi: { value: cel.hemi } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 p; varying vec2 u; void main(){ u = uv; vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float t, fosc, des; uniform vec3 fanal, dalt, baix, munt, hemi; varying vec3 p; varying vec2 u;
        float h(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
        float s(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        float ona(vec2 q){ return s(vec2(q.x * 3.2 - t * 1.9, q.y * 11.)) * .55 + s(vec2(q.x * 7. - t * 3.1, q.y * 17. + 4.)) * .3 + s(vec2(q.x * 15. - t * 4.6, q.y * 30.)) * .15; }
        void main(){ if (p.x < des) discard;
          float fora = smoothstep(15.9, 17.3, p.x), vora = ${AIGUA} + (s(vec2(u.x * 2.3, sign(u.y) * 3. + 5.)) - .5) * .15 + (s(vec2(u.x * 8., sign(u.y) * 5. + 9.)) - .5) * .05;
          float d = vora - abs(u.y), moll = smoothstep(-.19, -.02, d), dins = smoothstep(0., .018, d), fons = smoothstep(0., .2, d);
          float e = .02, o0 = ona(u); vec3 N = normalize(vec3((o0 - ona(u + vec2(e, 0.))) * 1.5, 1., (o0 - ona(u + vec2(0., e * .5))) * 1.1));
          vec3 V = normalize(cameraPosition - p), R = reflect(-V, N), L = normalize(fanal - p); float f = .05 + .95 * pow(1. - max(0., dot(N, V)), 4.);
          vec3 cel = mix(munt * .55, mix(baix, dalt, smoothstep(.4, .8, R.y)), smoothstep(.2, .62, R.y)) * mix(.12, 1., fora);      // (arran, hi reflecteix les muntanyes; on l'ona es dreça, el cel)
          vec3 c = mix(vec3(.05, .045, .03), vec3(.012, .035, .036), fons) * (.4 + hemi) + cel * (.12 + f) * .8;
          c += (pow(max(0., dot(R, L)), 60.) * 2.2 + pow(max(0., dot(R, L)), 7.) * .1) * fosc * vec3(1., .62, .28);
          // (l'escuma: una mica a les vores i on l'aigua topa amb els barrots de la reixa)
          float reixa = smoothstep(.0, .12, p.x - 16.2) * smoothstep(.75, .1, p.x - 16.2), clap = smoothstep(.56, .78, ona(u * vec2(1.4, 1.2) + 3.));
          float claror = .1 + .5 * dot(hemi, vec3(.33)) + .5 * fosc * exp(-distance(p, fanal) * .55);
          c += clap * (smoothstep(.07, .0, d) * .55 + reixa * .7) * claror * vec3(.85, .9, .85);
          gl_FragColor = vec4(mix(vec3(.012, .011, .008), c, dins), max(moll * .66, dins * mix(.72, .93, fons)) * smoothstep(-13.8, -9., p.z)); }`,
    })); o.renderOrder = 1; escena.add(o);

    // Les pedres i els joncs, només a fora de la claveguera
    const jonc = new THREE.MeshStandardMaterial({ color: '#5d6a3c', roughness: 0.9 }), sec = new THREE.MeshStandardMaterial({ color: '#8a7a4c', roughness: 0.9 });
    const posa = (k: number, costat: number): [number, number] => { const a = this.cami.getPointAt(k), d = this.cami.getTangentAt(k); return [a.x - d.z * costat, a.z + d.x * costat]; };
    for (let i = 0; i < 62; i++) {
      const k = 0.2 + r() * 0.72, c = (i % 2 ? 1 : -1) * (AIGUA + 0.02 + r() * 0.17), m = 0.035 + r() * r() * 0.12, [x, z] = posa(k, i % 9 === 4 ? c * 0.35 : c); if (z > 0.9) continue;
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(m, 0), pedra); b.position.set(x, terra + m * 0.2, z); b.scale.y = 0.65; b.rotation.set(r() * 0.5, r() * 6, r() * 0.5); b.castShadow = b.receiveShadow = true; escena.add(b);
    }
    for (const [k, c] of [[0.3, 0.36], [0.4, 0.34], [0.43, 0.37], [0.475, 0.42], [0.5, -0.4], [0.56, 0.42], [0.63, -0.42], [0.7, 0.45], [0.78, -0.4]]) {
      const [x, z] = posa(k, c); if (z > 0.95) continue;
      for (let i = 0; i < 11; i++) { const l = 0.16 + r() * 0.3, b = new THREE.Mesh(new THREE.ConeGeometry(0.011, l, 4).translate(0, l / 2, 0), r() < 0.3 ? sec : jonc); b.position.set(x + (r() - 0.5) * 0.2, terra, Math.min(0.95, z + (r() - 0.5) * 0.14)); b.rotation.set((r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.75); b.castShadow = b.receiveShadow = true; escena.add(b); }
    }
  }
  /** Si aquí hi passa l'aigua (amb un marge). */
  mulla(x: number, z: number, marge: number): boolean { return this.mostra.some((a) => Math.hypot(a.x - x, a.z - z) < AIGUA + marge); }
}
