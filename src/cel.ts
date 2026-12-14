/**
 * El cel de la portada i l'hora que hi és: el sol i la lluna, els núvols, les estrelles, les muntanyes i els ocells. Els colors de cada
 * hora són a dades/hores.json (cel: de dalt a baix; turons: de lluny a prop; aigua: de dalt a baix) i entre una i l'altra es barregen.
 * El sol surt per la dreta i es pon per l'esquerra, darrere del pantà.
 */
import * as THREE from 'three';
import hores from '../dades/hores.json' with { type: 'json' };

export const VESPRE = 20;                       // l'hora de la història, i la que es veu en arribar a la portada
const DIA = 170, ESPERA = 9;                    // segons que duraria un dia sencer (de nit va una mica més de pressa), i quants se'n queda quieta al vespre abans de començar a córrer
const Z = -46, NIVELL = 6.5;                    // on és el cel, i a quina alçada hi ha l'aigua
const PAS = 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const C = (c: string) => new THREE.Color(c);
const CLAUS = hores.map((k) => ({ h: k.h, colors: [...k.cel, k.nuvol, ...k.turons, k.boira, k.focus[0], k.hemi[0], k.contra[0], ...k.aigua].map((c) => C(c as string)), nums: [k.focus[1], k.hemi[1], k.contra[1], k.nit, k.llums, k.dia] as number[] }));

export class Cel {
  hora = VESPRE; historia = VESPRE;      // (historia: l'hora que és mentre passen les escenes)
  /** Els colors i les forces d'ara. */
  readonly dalt = C('#000'); readonly mig = C('#000'); readonly baix = C('#000'); readonly nuvol = C('#000'); readonly lluny = C('#000'); readonly prop = C('#000'); readonly boira = C('#000');
  readonly focus = C('#000'); readonly hemi = C('#000'); readonly contra = C('#000'); readonly aigua = C('#000'); readonly fonda = C('#000');
  nums = { focus: 0, hemi: 0, contra: 0, nit: 0, llums: 0, dia: 0 };
  readonly sol = new THREE.Vector3(); readonly lluna = new THREE.Vector3();       // on són, i quant se'n veu (z)
  private readonly tots = [this.dalt, this.mig, this.baix, this.nuvol, this.lluny, this.prop, this.boira, this.focus, this.hemi, this.contra, this.aigua, this.fonda];
  private u = { t: { value: 0 }, dalt: { value: this.dalt }, mig: { value: this.mig }, baix: { value: this.baix }, nuvol: { value: this.nuvol }, sol: { value: this.sol }, lluna: { value: this.lluna }, nit: { value: 0 }, dia: { value: 0 } };
  private ocells: { o: THREE.Mesh; x: number; y: number; f: number }[] = []; private estol = new THREE.Group(); private mo = new THREE.MeshBasicMaterial({ color: '#1a2a30', side: THREE.DoubleSide, transparent: true, fog: false });
  private quieta = 0;

  constructor(escena: THREE.Scene, r: () => number) {
    const cel = new THREE.Mesh(new THREE.PlaneGeometry(320, 90), new THREE.ShaderMaterial({ fog: false, depthWrite: false, uniforms: this.u, vertexShader: PAS, fragmentShader: `uniform float t, nit, dia; uniform vec3 dalt, mig, baix, nuvol, sol, lluna; varying vec3 p;
      float h(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
      float s(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      float n(vec2 q){ return s(q) * .5 + s(q * 2.1 + 7.) * .27 + s(q * 4.3 + 3.) * .15 + s(q * 8.7) * .08; }
      void main(){
        float k = (p.y - 5.) / 17.; vec3 c = mix(baix, mig, smoothstep(-.05, .32, k)); c = mix(c, dalt, smoothstep(.2, .95, k));
        // (les estrelles, que fan pampallugues)
        vec2 q = p.xy * 2.6, g = floor(q); float e = step(.972, h(g)), m = h(g + 3.); vec2 on = vec2(.3) + .4 * vec2(h(g + 5.), h(g + 9.));
        float estrella = e * smoothstep(.1 + .13 * m * m, .0, length(fract(q) - on)) * (.35 + .75 * m) * (.8 + .2 * sin(t * (1. + 3. * m) + m * 40.)) * smoothstep(.1, .6, k) * nit;
        // (el sol i la lluna, amb la claror que fan al voltant)
        float a = distance(p.xy, sol.xy), b = distance(p.xy, lluna.xy), arran = exp(-max(0., p.y - 7.) * .13);
        vec3 cs = mix(vec3(1., .42, .14), vec3(1., .86, .62), smoothstep(7., 17., sol.y));
        c += sol.z * cs * (.34 * (1. - .62 * dia) * exp(-a * .16) + .3 * exp(-abs(p.x - sol.x) * .05) * arran * (1. - dia * .8));
        c += lluna.z * vec3(.5, .65, .85) * (.16 * exp(-b * .3) + .03 * exp(-b * .08));
        // (els núvols: tires llargues, més clares de la banda del sol)
        vec2 w = vec2(p.x * .05 - t * .012, p.y * .2 + t * .001); float d = smoothstep(.5, .78, n(w + n(w * 1.7) * .35)) * smoothstep(.0, .3, k) * .8;
        float disc = smoothstep(1.25, 1.12, a) * sol.z, ll = smoothstep(.86, .78, b);
        c += estrella * (1. - ll); c = mix(c, vec3(.78, .84, .88) * (.82 + .25 * n(p.xy * 1.3 - lluna.xy * 1.3)), ll * lluna.z); c = mix(c, cs * 2.6, disc);
        c = mix(c, nuvol * .85 + cs * sol.z * (.3 - .2 * dia) * exp(-a * .12) + vec3(.2, .27, .36) * lluna.z * exp(-b * .25), d * (1. - .75 * disc));
        gl_FragColor = vec4(c, 1.); }` }));
    cel.position.set(15, 12, Z); cel.renderOrder = -5; cel.frustumCulled = false; escena.add(cel);

    // Quatre carenes, cada cop més clares i més blavoses com més lluny; al peu, la boira que hi ha sobre l'aigua i, a la banda seca, la de la vall
    for (const [i, [z, alt, f, base]] of ([[-44, 6.6, 0.11, 8.2], [-40, 3.8, 0.21, 7.2], [-36, 2.6, 0.27, 6.8], [-32, 2, 0.36, 6.4]] as const).entries()) {
      const pts = [[-110, -24]]; for (let x = -110; x <= 140; x += 0.9) pts.push([x, base + alt * (0.5 + 0.5 * Math.sin(x * f + z)) * (0.75 + 0.25 * Math.sin(x * f * 0.43 + z * 2)) + Math.sin(x * f * 3.1) * 0.4 + (r() - 0.5) * 0.22 * (i ? 1 : 1.8)]); pts.push([140, -24]);
      const o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), new THREE.ShaderMaterial({ fog: false, uniforms: { lluny: { value: this.lluny }, prop: { value: this.prop }, baix: this.u.baix, boira: { value: this.boira }, sol: { value: this.sol }, k: { value: i / 3 } }, vertexShader: PAS,
        fragmentShader: `uniform vec3 lluny, prop, baix, boira, sol; uniform float k; varying vec3 p; void main(){ vec3 c = mix(lluny, prop, k); float b = exp(-abs(p.y - ${NIVELL}) * .5); c = mix(c, mix(lluny, baix, .25), b * (.5 - .3 * k)); c = mix(c, boira, smoothstep(6.4, 2., p.y) * .85); c += vec3(1., .5, .2) * sol.z * .1 * (1. - k) * exp(-abs(p.x - sol.x) * .07); gl_FragColor = vec4(c, 1.); }` }));
      o.position.z = z; o.frustumCulled = false; escena.add(o);
    }

    // Un estol que travessa el cel, només de dia
    for (let i = 0; i < 9; i++) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0.03, 0, 0, -0.04, 0, -0.34, 0, 0, 0, 0.03, 0, 0.34, 0, 0, 0, -0.04, 0]), 3));
      const o = new THREE.Mesh(g, this.mo), c = i % 2 ? 1 : -1, j = Math.ceil(i / 2); o.frustumCulled = false; this.estol.add(o); this.ocells.push({ o, x: j * 0.75 + r() * 0.3, y: c * j * 0.36 + r() * 0.25, f: r() * 6 });
    }
    escena.add(this.estol);
  }

  /** Torna al vespre; i si és a la portada, al cap d'una estona el temps comença a córrer. */
  comenca(): void { this.hora = VESPRE; this.quieta = 0; }

  /** `corre`: el temps passa. Si no, torna al vespre pel camí més curt, que és quan passa la història. */
  passa(t: number, dt: number, corre: boolean): void {
    if (corre) { this.quieta += dt; this.hora += (dt * 24 / DIA) * (1 + this.nums.nit * 0.6) * THREE.MathUtils.smoothstep(this.quieta, ESPERA, ESPERA + 8); }
    else { const d = ((this.historia - this.hora + 36) % 24) - 12, v = d * (1 - Math.exp(-dt * 2.6)); this.hora += this.historia === VESPRE ? v : Math.sign(v) * Math.min(Math.abs(v), dt * 1.6); this.quieta = 0; }
    this.hora = (this.hora + 24) % 24; const h = this.hora;
    let i = CLAUS.length - 1; while (CLAUS[i].h > h) i--;
    const a = CLAUS[i], b = CLAUS[(i + 1) % CLAUS.length], k = (h - a.h) / ((b.h - a.h + 24) % 24);
    this.tots.forEach((c, j) => c.lerpColors(a.colors[j], b.colors[j], k));
    const [focus, hemi, contra, nit, llums, dia] = a.nums.map((v, j) => v + (b.nums[j] - v) * k); this.nums = { focus, hemi, contra, nit, llums, dia };
    const arc = (v: THREE.Vector3, surt: number, dura: number, alt: number) => { const q = ((h - surt + 24) % 24) / dura; v.set(50 - q * 66, 4.5 + Math.sin(Math.PI * Math.min(1, q)) * alt, q < 1 ? THREE.MathUtils.smoothstep(Math.sin(Math.PI * q), 0, 0.12) : 0); };
    arc(this.sol, 5.6, 14, 13); arc(this.lluna, 19.4, 11, 12);
    this.u.t.value = t; this.u.nit.value = nit; this.u.dia.value = dia;
    this.mo.opacity = THREE.MathUtils.smoothstep(dia, 0.3, 0.6) * 0.85; this.estol.visible = this.mo.opacity > 0;
    const x = 34 - ((t * 1.5) % 62); this.estol.position.set(x, 12.4 + Math.sin(t * 0.21) * 0.7, -14);
    for (const q of this.ocells) { q.o.position.set(q.x + Math.sin(t * 0.5 + q.f) * 0.12, q.y + Math.sin(t * 0.8 + q.f) * 0.1, 0); const w = Math.sin(t * 7 + q.f) * Math.max(0.25, Math.sin(t * 0.6 + q.f)) * 0.2 + 0.05, v = q.o.geometry.attributes.position; v.setY(2, w); v.setY(4, w); v.needsUpdate = true; }
  }
  /** D'on ve la llum gran: de dia segueix el sol; de nit torna a poc a poc cap on sortirà. */
  costat(): number { const h = this.hora, q = h >= 5.6 && h < VESPRE ? 1 - (h - 5.6) / (VESPRE - 5.6) : ((h - VESPRE + 24) % 24) / 9.6; return q * 20; }
}
