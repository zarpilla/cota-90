/**
 * Del capítol 3 al 4: l'Iri baixa cap al poble amb un muntacàrregues de la Kessel. A mig pou s'atura, cruix, el cable salta i la gàbia cau
 * fins al fons. Al costat, a la sala de les màquines, la Vet ho sent. L'Iri en surt per un túnel que acaba en un celler del poble, en sec,
 * sota l'aigua: entre les fustes del sostre hi entra una llum que fa pampallugues. És la de la finestra, que fa senyals.
 */
import * as THREE from 'three';
import { Acte, ajunta, atzar, clamp, corba, entre, type Eines, type Std } from './acte.ts';
import { senyal } from './portada.ts';
import { FONS, SOSTRE_T } from './soterrani.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const ENTRA = 0.95, BAIXA = 1.3, PARA = 5.0, CRUIX = 6.7, TRENCA = 7.6, G = 11, MORSE = 11.6, OBRE = 10.7, SURT = 11.3, ARRIBA = 14.6, PUJA = 14.8, FI = 21;
/** Les mides: el pou, el túnel i el celler. */
const POU = [12.95, 13.65], DALT = 3.5, GABIA = 13.3, ALT_G = 1.5, Z = -0.8, SALA = -2.4;
const baixa = (s: number) => DALT - 0.85 * (s - (1 - Math.exp(-s * 8)) / 8), Y_PARA = baixa(PARA - BAIXA), Y1 = Y_PARA - 0.12, Y2 = Y1 - 0.1, TOCA = TRENCA + Math.sqrt((2 * (Y2 - FONS)) / G);
const { sin, cos, exp, max, min, abs, PI } = Math;

export class Celler extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[16.6, 18.4], [18.7, 20.6]]; protected fondaria: [number, number] = [Z, -1];
  private g = new THREE.Group(); private presa: THREE.Mesh; private gabia = new THREE.Group(); private cable: THREE.Mesh; private porta: THREE.Group; private portella: THREE.Group;
  private llumG!: THREE.PointLight; private bombeta!: Std;
  private pols: { o: THREE.Sprite; a: number; v: number; d: number }[] = []; private espurnes!: THREE.Points; private espDe: number[][] = []; private cau!: THREE.Points; private cauDe: number[][] = []; private rocs: { o: THREE.Mesh; x: number; z: number; d: number }[] = [];

  constructor(e: Eines) {
    super(e); const g = this.g, r = atzar(53), fosc = new THREE.MeshStandardMaterial({ color: '#1c2224', roughness: 0.7, metalness: 0.5 }), groc = new THREE.MeshStandardMaterial({ color: '#b08a2a', roughness: 0.6, metalness: 0.4 });
    const caixa = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D = g, ombra = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = ombra; o.receiveShadow = true; pare.add(o); return o; };
    const paret = (x0: number, x1: number, y0: number, y1: number, z: number, m: THREE.Material) => { const q = new THREE.PlaneGeometry(x1 - x0, y1 - y0), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x0 + u.getX(i) * (x1 - x0)) * 0.22, (y0 + u.getY(i) * (y1 - y0)) * 0.22); const o = new THREE.Mesh(q, m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); o.receiveShadow = true; g.add(o); return o; };
    const llum = (c: string, i: number) => new THREE.MeshStandardMaterial({ color: '#000', emissive: c, emissiveIntensity: i });

    // --- La presa, amb el pou del muntacàrregues que baixa de la galeria i el túnel que en surt per sota ---
    const [fora, galeria] = e.contorn, [a, b] = POU, mossa = [[12.4, FONS - 0.1], [b, FONS - 0.1], [b, DALT], ...galeria.slice(1, 3), [galeria[3][0], galeria[3][1]], [galeria[0][0], DALT], [a, DALT], [a, SOSTRE_T], [12.4, SOSTRE_T]];
    this.presa = e.extrudeix([fora[0], ...mossa, ...fora.slice(1)], [[[13.85, SALA], [15.8, SALA], [15.8, -0.3], [13.85, -0.3]]], 34, [e.tall, e.formigo], 1 - 34); this.presa.visible = false;
    paret(a, b, FONS - 0.1, DALT, -1.6, e.formigo);
    // (el pou: guies, travessers i el número de cada pis)
    for (const x of [a + 0.08, b - 0.08]) caixa(0.05, DALT - FONS, 0.08, fosc, x, (DALT + FONS) / 2, -1.5); for (let y = FONS + 0.9; y < DALT; y += 1.3) caixa(b - a, 0.07, 0.06, fosc, (a + b) / 2, y, -1.55);
    caixa(0.6, 0.12, 0.3, groc, GABIA, FONS - 0.02, -0.8);      // (el topall del fons)

    // --- La gàbia: un terra, quatre pals, un sostre, reixa al darrere i portes de barrots als costats ---
    const G_ = this.gabia, W = 0.64, D = 1.1; g.add(G_);
    caixa(W + 0.04, 0.07, D, fosc, 0, -0.035, 0, G_); caixa(W + 0.04, 0.06, D, fosc, 0, ALT_G, 0, G_); for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) caixa(0.045, ALT_G, 0.045, groc, x, ALT_G / 2, z, G_);
    for (let k = 0; k < 7; k++) caixa(0.025, ALT_G, 0.025, fosc, -W / 2 + 0.05 + k * ((W - 0.1) / 6), ALT_G / 2, -D / 2, G_); caixa(W, 0.04, 0.04, groc, 0, 0.95, D / 2, G_);
    const portes = (s: number) => { const p = new THREE.Group(); p.position.set((s * W) / 2, 0, 0); G_.add(p); for (let k = 0; k < 6; k++) caixa(0.025, ALT_G - 0.1, 0.025, fosc, 0, (ALT_G - 0.1) / 2, -D / 2 + 0.12 + k * ((D - 0.24) / 5), p); for (const y of [0.1, 0.75, 1.35]) caixa(0.03, 0.035, D - 0.1, groc, 0, y, 0, p); return p; };
    this.porta = portes(1); this.portella = portes(-1);
    this.bombeta = llum('#ffd08a', 4); caixa(0.18, 0.04, 0.12, this.bombeta, 0, ALT_G - 0.05, 0.1, G_, false); this.llumG = new THREE.PointLight('#ffcf8c', 7, 4.5, 1.6); this.llumG.position.set(0.05, ALT_G - 0.3, 0.45); G_.add(this.llumG);
    this.cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6).translate(0, 0.5, 0), fosc); g.add(this.cable);

    // --- La pols del cop, les espurnes, les pedres que cauen del pou, les gotes del sostre i la pols que cau quan s'atura ---
    for (let i = 0; i < 16; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: e.taca, color: i % 3 ? '#9a948a' : '#7d847c', transparent: true, opacity: 0, depthWrite: false })); o.renderOrder = 7; g.add(o); this.pols.push({ o, a: PI * (i / 15), v: 0.5 + r() * 1.1, d: r() * 0.15 }); }
    const punts = (n: number, size: number, color: string, op: number, mes: Partial<THREE.PointsMaterialParameters> = {}) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const o = new THREE.Points(q, new THREE.PointsMaterial({ size, map: e.taca, color, transparent: true, opacity: op, depthWrite: false, ...mes })); o.frustumCulled = false; o.renderOrder = 8; g.add(o); return o; };
    this.espurnes = punts(34, 0.07, '#ffb35a', 1, { blending: THREE.AdditiveBlending }); for (let i = 0; i < 34; i++) this.espDe.push([i % 2 ? a + 0.05 : b - 0.05, (i % 2 ? 1 : -1) * (0.6 + r() * 2.4), 0.8 + r() * 2.6, -1.2 + r() * 0.8, r() * 0.12]);
    this.cau = punts(70, 0.045, '#cfc4ac', 0.8); for (let i = 0; i < 70; i++) this.cauDe.push([a + 0.05 + r() * (b - a - 0.1), -1.4 + r() * 1.1, r() * 0.9, 0.6 + r() * 1.2]);
    for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04 + r() * 0.06, 0), e.formigo); o.castShadow = true; g.add(o); this.rocs.push({ o, x: a + 0.12 + r() * (b - a - 0.24), z: -1.3 + r() * 1, d: 0.1 + r() * 0.5 }); }
    ajunta(g, [this.gabia, this.cable, ...this.rocs.map((q) => q.o)]); g.visible = false; e.escena.add(g);
  }

  protected munta(): void { const { e } = this; this.g.visible = this.presa.visible = true; e.presa.visible = false; e.soterrani.mostra(true); e.morse(false); }
  protected desmunta(): void { const { e } = this; this.g.visible = this.presa.visible = false; e.presa.visible = true; e.soterrani.mostra(false); e.morse(false); }

  /** Quina alçada té el terra de la gàbia. */
  private y(t = this.t): number {
    if (t < BAIXA) return DALT; if (t < PARA) return baixa(t - BAIXA);
    if (t < CRUIX) { const s = t - PARA; return Y_PARA - 0.12 * (1 - exp(-s * 30)) + 0.05 * sin(s * 30) * exp(-s * 7); }
    if (t < TRENCA) { const s = t - CRUIX; return Y1 - 0.1 * (1 - exp(-s * 40)) + 0.03 * sin(s * 40) * exp(-s * 9); }
    const s = t - TRENCA, y = Y2 - (G * s * s) / 2; if (y > FONS) return y; const q = t - TOCA; return FONS + 0.07 * abs(sin(q * 15)) * exp(-q * 9);
  }

  camera(): [number, number, number] {
    const t = this.t, y = this.y(), q = t - TOCA, s = (t < TOCA ? 0 : 0.2 * exp(-q * 4.5) + 0.02 * exp(-q * 0.8)) + (t > PARA && t < PARA + 0.6 ? 0.07 * exp(-(t - PARA) * 7) : 0) + (t > CRUIX && t < CRUIX + 0.4 ? 0.03 : 0);
    let c: [number, number, number];
    if (t < TRENCA) c = [13.55, (t < BAIXA ? DALT + 0.75 : y + 0.75) + 0.25 * (1 - entre(t, 0, BAIXA + 0.8)), 4.3 + 0.2 * entre(t, PARA, TRENCA)];
    else if (t < SURT) { const k = entre(t, TRENCA + 0.15, TOCA + 0.55); c = [13.55 - 0.85 * k, Y2 + 0.75 + (FONS + 1.35 - Y2 - 0.75) * k, 4.5 + 0.3 * k]; }
    else { const k = entre(t, PUJA, PUJA + 2.2); c = [min(12.7, this.iriX() + 0.3) - 0.6 * k, FONS + 1.35 + 1.55 * k, 4.8 + 1.1 * k]; }
    return [c[0] + sin(t * 61) * s * this.quiet, c[1] + sin(t * 73 + 1) * s * this.quiet, c[2]];
  }

  protected fa(): void {
    const { t, e } = this, so = this.veu.so, un = this.un.bind(this), y = this.y(), q = t - TOCA;
    // --- La gàbia, el cable i les portes ---
    const balla = (t > PARA && t < TRENCA ? 0.018 * sin((t - PARA) * 9) * exp(-(t - PARA) * 1.2) + (t > CRUIX ? 0.012 * sin((t - CRUIX) * 13) * exp(-(t - CRUIX) * 2) : 0) : 0) + (t > TRENCA && q < 0 ? 0.03 * entre(t, TRENCA, TOCA) : 0) + (q > 0 ? 0.035 * exp(-q * 6) : 0);
    this.gabia.position.set(GABIA, y, Z); this.gabia.rotation.z = balla;
    this.porta.position.y = (ALT_G - 0.12) * (1 - entre(t, ENTRA, ENTRA + 0.25)); this.portella.position.y = (ALT_G - 0.15) * entre(t, OBRE, OBRE + 0.45);
    const dalt = t < TRENCA ? 5.55 : 5.55 - (G * 0.8 * (t - TRENCA) ** 2) / 2, peu = y + ALT_G + 0.03, llarg = dalt - peu; this.cable.visible = llarg > 0.05; this.cable.position.set(GABIA + (t > TRENCA ? 0.06 * sin(t * 20) : 0), peu, Z); this.cable.scale.y = max(0.01, llarg);
    // --- La bombeta de la gàbia: parpelleja quan para, s'apaga amb el cop i torna, mig morta ---
    const parp = t > PARA && t < PARA + 0.5 ? (sin(t * 70) > 0 ? 0.3 : 1) : t > CRUIX && t < CRUIX + 0.3 ? (sin(t * 90) > 0 ? 0.4 : 1) : 1, mort = q < 0 ? 1 : q < 0.9 ? 0 : q < 1.4 ? (sin(q * 60) > 0.3 ? 0.35 : 0.05) : 0.32 + 0.05 * sin(t * 17);
    const lg = (t > TRENCA && q < 0 ? (sin(t * 55) > 0 ? 1 : 0.2) : parp) * mort; this.bombeta.emissiveIntensity = 4 * lg; this.llumG.intensity = 7 * lg;
    e.soterrani.bombetes.forEach(({ m, l }, i) => { const k = i ? (sin(t * 23) * sin(t * 7.3) > 0.5 ? 0.25 : 1) : 1; m.emissiveIntensity = 2.2 * k; l.intensity = 2.4 * k; });
    // --- La llum de dalt: la de la finestra, que fa senyals ---
    un('morse', MORSE, () => e.morse(true)); const k = t < MORSE ? 0 : senyal(t - MORSE); e.soterrani.llum(k, 0);
    if (k > 0.5 && !this.encesa) so('brunzit', 0.05, 1.6, 6); this.encesa = k > 0.5;
    // --- El que se sent ---
    this.veu.dura('motor_bucle', t > BAIXA && t < PARA ? 0.32 : 0, 0.55); this.veu.dura('arrossega_metall_bucle', t > BAIXA && t < PARA ? 0.12 : t > TRENCA && q < 0 ? 0.35 : 0, t > TRENCA ? 1.1 : 0.7); this.veu.dura('aigua_bucle', t > TOCA + 1.5 && t < FI - 0.8 ? 0.07 : 0, 1.4);
    un('tanca', ENTRA, () => so('reixa', 0.4, 1.3, 13)); un('engega', BAIXA, () => so('palanca', 0.4, 0.8, 13));
    un('para', PARA, () => { so('cop_metall', 0.8, 0.45, 13); so('roda', 0.4, 0.6, 13); so('gravetat', 0.3, 0.7); }); un('cruix', CRUIX, () => { so('cop_metall', 0.5, 0.75, 13); so('cop_fusta', 0.4, 0.5, 13); });
    un('trenca', TRENCA, () => { so('espurna', 0.6, 0.7, 13); so('cop_metall', 0.6, 1.3, 13); });
    un('toca', TOCA, () => { so('terra_fort', 1, 0.5, 13); so('cop_metall', 1, 0.42, 13); so('cop_pedra', 0.8, 0.55, 13); so('gravetat', 0.7, 0.5); so('espurna', 0.5, 0.6, 13); }); un('rebota', TOCA + 0.22, () => so('cop_metall', 0.35, 0.6, 13)); un('pedres', TOCA + 0.55, () => so('cop_pedra', 0.3, 1.1, 13));
    un('obre', OBRE, () => so('reixa', 0.5, 1.15, 13)); for (const [i, s] of [12.6, 16.1, 19.4].entries()) un(`gota${i}`, s, () => so('xap', 0.05, 1.7 + i * 0.1, 6));
    // --- La pols, les espurnes, les pedres, les gotes ---
    for (const p of this.pols) { const s = q - p.d, m = p.o.material as THREE.SpriteMaterial; p.o.visible = s > 0 && s < 4; if (!p.o.visible) continue; const v = p.v * (1 - exp(-s * 2.6)); p.o.position.set(GABIA + cos(p.a) * v, FONS + 0.1 + sin(p.a) * v * 0.5 + s * 0.06, -0.3 - (p.a % 0.5)); p.o.scale.setScalar(0.4 + 0.9 * (1 - exp(-s * 1.5))); m.opacity = 0.5 * min(1, s * 10) * exp(-s * 0.9); }
    { const p = this.espurnes.geometry.attributes.position; this.espDe.forEach(([x, vx, vy, z, d], i) => { const s = q - d; p.setXYZ(i, x + vx * s, s > 0 && s < 0.55 ? FONS + 0.05 + vy * s - 6 * s * s : -50, z); }); p.needsUpdate = true; (this.espurnes.material as THREE.PointsMaterial).opacity = clamp(1 - q * 1.6, 0, 1); }
    { const p = this.cau.geometry.attributes.position; this.cauDe.forEach(([x, z, d, v], i) => { const s = t - PARA - d, yy = y + 3.4 - v * s - s * s * 0.4; p.setXYZ(i, x, s > 0 && t < TRENCA + 0.4 && yy > y + ALT_G ? yy : -50, z); }); p.needsUpdate = true; }
    for (const o of this.rocs) { const s = q + 0.25 - o.d; o.o.visible = s > 0; o.o.position.set(o.x, max(FONS + ALT_G + 0.08, FONS + 3.8 - (G * s * s) / 2), o.z); o.o.rotation.set(s * 4, s * 3, 0); }
    e.soterrani.goteja(t, t > SURT);
  }
  private encesa = false;

  private iriX(t = this.t): number { return corba(t, [[0, 14.25], [ENTRA - 0.1, GABIA], [SURT - 0.25, GABIA], [SURT + 0.3, 12.65], [ARRIBA, 6.5]]); }
  /** L'Iri: entra a la gàbia, s'agafa quan s'atura, cau, s'aixeca, obre la porta del darrere i camina fins al celler. Allà, mira amunt. */
  protected iri(): Gest {
    const t = this.t, q = t - TOCA, x = this.iriX(), y = this.y(), g = (m: Partial<Gest>, cara: 1 | -1 = -1) => this.gest(x, y, cara, m);
    if (t < ENTRA) return g({ actua: null });
    if (t < PARA) return g({ actua: { cap: [-0.35 + 0.2 * entre(t, 2.5, 3.5), 0.3 * sin(t * 0.8)], E: [0.12, 0.4, 0.15], D: [0.12, 0.4, 0.15] } });      // (mira avall, per on baixa)
    if (t < PARA + 0.4) return g({ mal: 'vista' });
    if (t < TRENCA) return g({ actua: { cap: [0.55, 0.1 * sin(t * 2)], E: [0.35, 0.5, 0.95], D: [0.35, 0.5, 0.95], tronc: [-0.08, 0] } });      // (mira amunt, amb els braços oberts contra les reixes)
    if (q < 0) return g({ terra: false, vy: -G * (t - TRENCA), actua: { cap: [0.6, 0], E: [1.6, 0.4, 0.9], D: [1.6, 0.4, 0.9] } });
    if (q < 2.1) return g({ mal: 'caiguda', actua: { E: [2.2, 2.0, 0.35, 0.5], D: [2.2, 2.0, 0.35, 0.5], cap: [-0.5, 0] } });
    if (t < OBRE - 0.2) return g({ actua: { cap: [0.2 + 0.2 * sin(t * 1.3), 0.6 * sin((t - TOCA) * 1.6)], E: [0.1, 0.5, 0.2], D: [0.1, 0.5, 0.2], tronc: [-0.06, 0] } });      // (s'aixeca i mira on és)
    if (t < SURT) return g({ toca: [POU[0] + 0.02, FONS + 0.9], ambdues: true, actua: { cap: [0.15, 0] } });      // (aixeca la porta)
    if (t < ARRIBA) return g({ actua: null });
    return g({ actua: { cap: [t < 18.6 ? 0.62 : 0.35, t < 16 ? 0.15 : -0.3, 0.05], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15], tronc: [-0.1, 0] } });      // (mira la llum que entra per les escletxes)
  }
  /** La Vet, a la sala de les màquines, a l'altra banda de la paret del pou: ho sent tot i hi va. */
  protected vet(): Gest {
    const t = this.t, q = t - TOCA, x = corba(t, [[TOCA + 0.5, 15.0], [TOCA + 1.7, 14.15]]), g = (m: Partial<Gest>, cara: 1 | -1) => this.gest(x, SALA, cara, m);
    if (t < PARA) return g({ actua: { D: [0.95 + sin(t * 3) * 0.08, 0.8, 0.1], E: [0.75, 1.0, 0.1], cap: [-0.25, 0] } }, 1);      // (mira com dibuixa la màquina)
    if (q < 0) return g({ actua: { cap: [0.45, 0], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } }, 1);
    if (q < 0.4) return g({ mal: 'vista' }, -1);
    if (t < TOCA + 1.8) return g({ actua: null }, -1);
    return g({ toca: [13.87, SALA + 0.75], actua: { cap: [0.1, 0, 0.12] } }, -1);      // (la mà a la paret)
  }
}
