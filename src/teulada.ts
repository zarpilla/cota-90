/**
 * Del capítol 4 al 5: l'Iri és al celler de sota la casa de la Juana, i per les escletxes entra la llum dels senyals. Se sent un retruny:
 * la Juana apaga el llum. Arriba la Draga pel carrer, sota l'aigua, clava el cap a la teulada de la casa del costat i l'arrenca; en surt
 * tot l'aire que hi quedava. Després el projector busca per les finestres, s'atura a la de la Juana (la llum freda baixa fins al celler,
 * on l'Iri s'amaga) i la Draga se'n va. Al cap d'una estona, la finestra fa una sola pampallugua.
 */
import * as THREE from 'three';
import { Draga } from './draga.ts';
import { Acte, ajunta, atzar, clamp, corba, entre, type Eines } from './acte.ts';
import { senyal } from './portada.ts';
import { FONS, SOSTRE_C } from './soterrani.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const RETRUNY = 2.0, APAGA = 4.6, VE = 2.0, ARRIBA = 8.0, ALCA = 8.0, MOSSEGA = 8.9, ARRENCA = 9.9, BUSCA = 11.2, SEN_VA = 14.0, PAMPALLUGA = 16.4, FI = 21;
/** La casa del costat: on és, i quant fa. La Draga s'atura on el cap arriba a la teulada. */
const CX = 1.9, CZ = -1.4, CW = 2.2, CH = 2.4, CD = 1.7, BASE = 0.1, PUNTA = 0.7, XD = -2.82, YD = 0.16, ZD = -0.15, Z_I = -0.8;
const { sin, exp, max, min, PI } = Math;

export class Teulada extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[17.0, 18.8], [19.1, 20.9]]; protected fondaria: [number, number] = [Z_I, -1];
  private g = new THREE.Group(); private draga: Draga; private teulada = new THREE.Group(); private gira = 0;
  private teules: { o: THREE.Mesh; x: number; y: number; vx: number; vy: number; d: number; w: number }[] = []; private bombolles!: THREE.Points; private bomDe: number[][] = [];
  private fang: { o: THREE.Sprite; x: number; s: number; pas: number }[] = []; private pols!: THREE.Points; private polsDe: number[][] = [];

  constructor(e: Eines) {
    super(e); const g = this.g, r = atzar(91), fosc = new THREE.MeshStandardMaterial({ color: '#141c1d', roughness: 1 }), teula = new THREE.MeshStandardMaterial({ color: '#6b5a4c', roughness: 0.9 }), fusta = new THREE.MeshStandardMaterial({ color: '#5d6a62', roughness: 0.9 });
    const caixa = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pare.add(o); return o; };
    // --- La casa del costat: quatre parets (per dins, buida), els dos frontons i la teulada, que va a part ---
    const casa = new THREE.Group(); casa.position.set(CX, BASE, CZ); casa.rotation.y = 0.06; g.add(casa); const G = 0.12;
    caixa(CW, CH, G, e.pedra, 0, CH / 2, CD / 2 - G / 2, casa); caixa(CW, CH, G, e.pedra, 0, CH / 2, -CD / 2 + G / 2, casa); for (const s of [-1, 1]) caixa(G, CH, CD, e.pedra, (s * (CW - G)) / 2, CH / 2, 0, casa); caixa(CW - 0.1, 0.05, CD - 0.1, fosc, 0, 0.03, 0, casa);
    for (const s of [-1, 1]) { const f = new THREE.Shape([[-CD / 2, 0], [CD / 2, 0], [0, PUNTA]].map(([a, b]) => new THREE.Vector2(a, b))), o = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: G, bevelEnabled: false }), e.pedra); o.rotation.y = PI / 2; o.position.set((s * (CW - G)) / 2 - G / 2, CH, 0); o.castShadow = true; casa.add(o); }
    for (const [x, y, w, h] of [[-0.55, 0.48, 0.46, 0.95], [0.5, 0.75, 0.34, 0.5], [-0.5, 1.85, 0.34, 0.5], [0.5, 1.85, 0.34, 0.5]]) { caixa(w, h, 0.05, fosc, x, y, CD / 2 + 0.01, casa); if (h < 0.9) for (const c of [-1, 1]) caixa(0.17, 0.52, 0.04, fusta, x + c * 0.26, y, CD / 2 + 0.04, casa); }
    // (la teulada: dos vessants de teules, amb el centre a la carena)
    this.teulada.position.set(CX, BASE + CH + PUNTA, CZ); this.teulada.rotation.y = 0.06; g.add(this.teulada); const l = Math.hypot(CD / 2, PUNTA) + 0.18, a = Math.atan2(PUNTA, CD / 2);
    for (const s of [-1, 1]) { const v = new THREE.Group(); v.position.set(0, -PUNTA / 2 + 0.04, (s * CD) / 4 + s * 0.03); v.rotation.x = s * a; this.teulada.add(v); caixa(CW + 0.3, 0.07, l, teula, 0, 0, 0, v); for (let k = 0; k < 9; k++) caixa(0.1, 0.05, l, teula, -CW / 2 - 0.05 + k * 0.29, 0.05, 0, v); }
    caixa(CW + 0.3, 0.1, 0.14, teula, 0, 0.02, 0, this.teulada);
    // --- Les teules que salten, les bombolles de l'aire que hi quedava, el fang de les erugues i la pols del celler ---
    for (let i = 0; i < 16; i++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.1 + r() * 0.12, 0.03, 0.08 + r() * 0.1), teula); o.castShadow = true; g.add(o); this.teules.push({ o, x: CX - 0.8 + r() * 1.2, y: BASE + CH + 0.1 + r() * 0.5, vx: -1.6 + r() * 2.4, vy: 0.4 + r() * 1.6, d: MOSSEGA + r() * (ARRENCA + 0.4 - MOSSEGA), w: 2 + r() * 6 }); }
    const punts = (n: number, size: number, color: string, op: number) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const o = new THREE.Points(q, new THREE.PointsMaterial({ size, map: e.taca, color, transparent: true, opacity: op, depthWrite: false })); o.frustumCulled = false; o.renderOrder = 8; g.add(o); return o; };
    this.bombolles = punts(90, 0.13, '#d8fff6', 0.75); for (let i = 0; i < 90; i++) this.bomDe.push([CX - CW / 2 + 0.2 + r() * (CW - 0.4), CZ - 0.6 + r() * 1.2, ARRENCA + 0.05 + (i < 40 ? r() * 0.5 : r() * 3.5), 1.1 + r() * 1.6, r() * 6]);
    for (let i = 0; i < 14; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: e.taca, color: i % 2 ? '#4f6a62' : '#6c7f70', transparent: true, opacity: 0, depthWrite: false })); o.renderOrder = 2; g.add(o); this.fang.push({ o, x: -11.5 + i * 0.62, s: 0.7 + r() * 0.8, pas: 0 }); } for (const f of this.fang) f.pas = this.passa(f.x);
    this.pols = punts(80, 0.045, '#cfc4ac', 0.8); for (let i = 0; i < 80; i++) this.polsDe.push([4.5 + r() * 3.4, -1.4 + r() * 1.9, i % 3 ? ARRENCA + r() * 0.8 : RETRUNY + r() * 2.2, 0.4 + r() * 1.1]);
    this.draga = new Draga(e.ferro, e.taca); g.add(this.draga.grup); ajunta(g, [this.draga.grup, this.teulada, ...this.teules.map((q) => q.o)]); g.visible = false; e.escena.add(g);
  }

  protected munta(): void { const { e } = this; this.gira = 0; this.g.visible = true; e.soterrani.mostra(true); this.draga.posa(-14, YD, ZD); this.teulada.position.set(CX, BASE + CH + PUNTA, CZ); this.teulada.rotation.set(0, 0.06, 0); }
  protected desmunta(): void { const { e } = this; this.g.visible = false; e.soterrani.mostra(false); e.finestra(null); }

  /** On és la Draga. */
  private x(t = this.t): number { return corba(t, [[VE, -14], [ARRIBA, XD]]) - 0.35 * entre(t, ARRENCA, ARRENCA + 0.5) - 12 * clamp((t - SEN_VA) / 5.5, 0, 1) ** 1.6; }

  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 6.1, -2.3, 4.6], [2.6, 6.1, -2.3, 4.6], [5.4, 3.6, 0.35, 8.8], [ARRENCA, 3.3, 0.45, 8.8], [BUSCA + 1, 4.3, -0.1, 8.4], [15.2, 4.3, -0.1, 8.4], [17.4, 5.9, -2.1, 5.2], [FI, 6.0, -2.15, 5.0]];
    const q = t - ARRENCA, s = (t > RETRUNY && t < RETRUNY + 1.2 ? 0.025 : 0) + (t > MOSSEGA && t < ARRENCA ? 0.03 : 0) + (q > 0 ? 0.14 * exp(-q * 4) : 0) + entre(t, VE + 2, ARRIBA) * (1 - entre(t, ARRIBA, ARRIBA + 0.4)) * 0.012;
    return [corba(t, ps, 1) + sin(t * 61) * s * this.quiet, corba(t, ps, 2) + sin(t * 73 + 1) * s * this.quiet, corba(t, ps, 3)];
  }

  protected fa(dt: number): void {
    const { t, e } = this, so = this.veu.so, un = this.un.bind(this), x = this.x(), q = t - ARRENCA;
    // --- La Draga: ve, alça el braç fins a la teulada, mossega, estira, busca amb el projector i se'n va ---
    const D = this.draga, va = t > VE && t < ARRIBA ? 1 : t > SEN_VA ? 1 : 0; D.grup.position.x = x; D.grup.position.y = YD + va * 0.02 * sin(t * 17); D.grup.rotation.z = va * 0.006 * sin(t * 9);
    const mossega = t > MOSSEGA && t < ARRENCA ? 0.03 * sin(t * 47) : 0, brac = 0.1 + 0.34 * entre(t, ALCA, MOSSEGA) + mossega + 0.55 * entre(t, ARRENCA, ARRENCA + 0.5) - 0.8 * entre(t, BUSCA - 0.4, BUSCA + 0.8) + 0.2 * entre(t, SEN_VA, SEN_VA + 1);
    this.gira += dt * (t < ALCA ? 3 : t < ARRENCA ? 18 : 18 * exp(-q * 1.2));
    const mira = corba(t, [[VE, -0.3], [ARRIBA, -0.12], [BUSCA, -0.02], [BUSCA + 1.1, -0.25], [SEN_VA - 0.3, -0.25], [SEN_VA + 0.8, -0.5]]); D.mou(brac, this.gira, t > SEN_VA + 4 ? 1 - entre(t, SEN_VA + 4, SEN_VA + 5) : 1, mira);
    // --- La teulada: tremola mentre mossega i, en estirar, salta, s'emporta l'aigua i puja girant ---
    if (q < 0) { const k = t > MOSSEGA ? 1 : 0; this.teulada.position.set(CX + k * 0.02 * sin(t * 53), BASE + CH + PUNTA + k * 0.015 * sin(t * 41), CZ); this.teulada.rotation.set(0, 0.06, k * 0.03 * entre(t, MOSSEGA, ARRENCA)); }
    else { const f = (1 - exp(-q * 1.1)) / 1.1; this.teulada.position.set(CX - 1.6 * f - 0.15 * q, BASE + CH + PUNTA + 3.0 * f + 0.25 * q, CZ + 0.4 * f); this.teulada.rotation.set(0.4 * f, 0.06 + 0.2 * f, 1.25 * (1 - exp(-q * 1.4)) + 0.12 * q); }
    for (const p of this.teules) { const s = t - p.d; p.o.visible = s > 0; if (!s || s < 0) continue; const f = (1 - exp(-s * 2)) / 2; p.o.position.set(p.x + p.vx * f, max(0.15, p.y + p.vy * f - 0.35 * s), CZ + 0.5); p.o.rotation.set(min(s, 3) * p.w, min(s, 3) * p.w * 0.6, 0); }
    { const p = this.bombolles.geometry.attributes.position; this.bomDe.forEach(([bx, bz, d, v, w], i) => { const s = t - d, y = BASE + CH - 0.2 + v * s + 0.3 * s * s; p.setXYZ(i, bx + 0.1 * sin(s * 4 + w) + s * 0.1, s > 0 && y < 9 ? y : -50, bz); }); p.needsUpdate = true; }
    for (const f of this.fang) { const pas = f.pas, s = t - pas, m = f.o.material as THREE.SpriteMaterial; f.o.visible = pas > 0 && s > 0 && s < 5; if (!f.o.visible) continue; f.o.position.set(f.x + 0.3 * s, 0.35 + 0.25 * s, 0.4); f.o.scale.setScalar(f.s * (0.5 + 0.6 * (1 - exp(-s)))); m.opacity = 0.55 * min(1, s * 5) * exp(-s * 0.7); }
    { const p = this.pols.geometry.attributes.position; this.polsDe.forEach(([px, pz, d, v], i) => { const s = t - d, y = SOSTRE_C - 0.05 - v * s - s * s * 0.5; p.setXYZ(i, px + sin(s * 3 + i) * 0.03, s > 0 && y > FONS ? y : -50, pz); }); p.needsUpdate = true; }
    // --- La llum: la finestra fa senyals fins que la Juana l'apaga; la freda és la del projector, que s'atura a la finestra ---
    const calida = t < APAGA ? senyal(t + 1.2) : t > PAMPALLUGA && t < PAMPALLUGA + 0.3 ? 1 : 0, freda = 0.85 * entre(t, BUSCA + 0.7, BUSCA + 1.2) * (1 - entre(t, SEN_VA - 0.4, SEN_VA + 0.2));
    e.finestra(calida); e.soterrani.llum(calida, freda * (0.85 + 0.15 * sin(t * 13))); e.soterrani.goteja(t, true, t > RETRUNY ? 1.6 : 1);
    // --- El que se sent ---
    const prop = clamp((x + 15) / 12, 0, 1); this.veu.dura('motor_bucle', t > FI - 1 ? 0 : 0.45 * prop, 0.4 + (t > MOSSEGA && t < ARRENCA ? 0.2 : 0)); this.veu.dura('arrossega_metall_bucle', va * 0.25 * prop, 0.5); this.veu.dura('arrossega_fusta_bucle', t > MOSSEGA && t < ARRENCA ? 0.55 : 0, 0.6); this.veu.dura('aigua_bucle', q > 0 && q < 4 ? 0.35 * exp(-q * 0.5) : 0.06, 0.8);
    un('retruny', RETRUNY, () => so('gravetat', 0.35, 0.55)); un('apaga', APAGA, () => so('palanca', 0.2, 1.3, 6)); un('alca', ALCA, () => so('roda', 0.45, 0.5, 0));
    for (let k = 0; k < 4; k++) un(`mossega${k}`, MOSSEGA + k * 0.24, () => so('cop_fusta', 0.5, 0.6 + k * 0.08, 1));
    un('arrenca', ARRENCA, () => { so('cop_fusta', 1, 0.45, 1); so('terra_fort', 0.7, 0.6, 2); so('vapor', 0.6, 0.5, 2); so('gravetat', 0.6, 0.5); }); un('teules', ARRENCA + 0.7, () => so('cop_pedra', 0.35, 1.2, 2));
    un('busca', BUSCA + 0.8, () => so('brunzit', 0.25, 0.5, 5)); un('pampalluga', PAMPALLUGA, () => so('palanca', 0.15, 1.5, 6));
    e.vet.grup.visible = false;
  }
  /** Quan passa la Draga (la part del darrere) per aquest punt del carrer, en anar o en tornar. */
  private passa(px: number): number { for (let t = VE; t < FI; t += 0.1) if (this.x(t) - 2.4 > px) return t; return -1; }

  /** L'Iri: mira la llum dels senyals; amb el retruny es gira; s'ajup al costat de les bótes quan baixa la llum freda, i al final mira amunt. */
  protected iri(): Gest {
    const t = this.t, x = corba(t, [[ARRENCA + 0.4, 6.5], [ARRENCA + 1.1, 5.95], [15.0, 5.95], [15.8, 6.35]]), g = (m: Partial<Gest>, cara: 1 | -1 = -1) => this.gest(x, FONS, cara, m);
    if (t < RETRUNY) return g({ actua: { cap: [0.6, 0.1], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });
    if (t < RETRUNY + 0.4) return g({ mal: 'vista' });
    if (t < APAGA) return g({ actua: { cap: [0.3, -0.7 + 0.2 * sin(t * 1.5)], E: [0.2, 0.55, 0.2], D: [0.2, 0.55, 0.2] } });
    if (t < ARRENCA) return g({ actua: { cap: [0.55, 0.05 * sin(t)], E: [0.3, 0.7, 0.25], D: [0.3, 0.7, 0.25], tronc: [-0.05, 0] } });      // (quieta, a les fosques)
    if (t < ARRENCA + 0.4) return g({ mal: 'vista' });
    if (t < ARRENCA + 1.1) return g({ actua: null });
    if (t < 15.0) return g({ mal: 'caiguda', actua: { E: [2.2, 2.0, 0.35, 0.5], D: [2.2, 2.0, 0.35, 0.5], cap: [-0.3, 0.3] } });      // (ajupida, arrecerada a les bótes)
    if (t < 15.8) return g({ actua: null }, 1);
    return g({ actua: { cap: [t < PAMPALLUGA + 1.5 ? 0.62 : 0.3, 0.1], E: [0.12, 0.45, 0.15], D: t > PAMPALLUGA + 0.3 && t < PAMPALLUGA + 1.6 ? [0.9, 0.7, 0.1] : [0.12, 0.45, 0.15], tronc: [-0.08, 0] } }, 1);
  }
  /** La Vet és lluny, al nucli: només se la sent. */
  protected vet(): Gest { return this.gest(30, -20, 1, { actua: null }); }
}
