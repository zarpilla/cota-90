/**
 * Del capítol 5 al 6: a la sala de les màquines, la taula dibuixa sola el plànol de la Draga. La Vet l'espera, l'agafa i se'l mira. En
 * aquell moment tot s'atura: els llumets, el llum, el brunzit. Després, l'alarma, i una reixa que cau per davant de tota la sala. La Vet
 * s'hi agafa, com l'Iri a la reixa de la claveguera. L'alarma calla. Ningú no ve.
 */
import * as THREE from 'three';
import { Acte, ajunta, clamp, corba, entre, type Eines } from './acte.ts';
import type { Gest } from './persona.ts';

/** Els moments. */
const DIBUIXA = 0.3, ACABA = 6.0, AGAFA = 6.8, ALCA = 7.4, PARA = 10.2, PLEGA = 11.0, ALARMA = 11.4, REIXA = 12.2, AVANCA = 12.8, AGAFADA = 13.6, CALLA = 15.0, FI = 20;
const SALA = -2.4, SOSTRE = -0.3, TAULA = [15.15, -1.556, -1.7], PW = 0.9, PH = 0.6, XV = 14.42, ZV = -1.0, ZR = 0.72;
const { sin, exp, max, PI } = Math;

/** El plànol, com el dibuixa la màquina: la Draga de costat, el fons que ha de rebaixar, amb el poble a sota, i cotes. Sense paraules. */
function dibuix(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 683; const x = c.getContext('2d')!, tinta = '#1f3556', S = 58, O = [430, 430], P = (a: number, b: number): [number, number] => [O[0] + a * S, O[1] - b * S];
  x.strokeStyle = tinta; x.fillStyle = tinta; x.lineJoin = 'round';
  const linia = (ps: number[][], tanca = false, w = 3, ratlla: number[] = []) => { x.lineWidth = w; x.setLineDash(ratlla); x.beginPath(); ps.forEach(([a, b], i) => { const [u, v] = P(a, b); if (i) x.lineTo(u, v); else x.moveTo(u, v); }); if (tanca) x.closePath(); x.stroke(); x.setLineDash([]); };
  const roda = (a: number, b: number, r: number, w = 3) => { const [u, v] = P(a, b); x.lineWidth = w; x.beginPath(); x.arc(u, v, r * S, 0, PI * 2); x.stroke(); };
  // (la quadrícula, el marc i el caixetí)
  x.globalAlpha = 0.18; x.lineWidth = 1; for (let i = 40; i < 1024; i += 32) { x.beginPath(); x.moveTo(i, 24); x.lineTo(i, 659); x.stroke(); } for (let j = 40; j < 683; j += 32) { x.beginPath(); x.moveTo(24, j); x.lineTo(1000, j); x.stroke(); } x.globalAlpha = 1;
  x.lineWidth = 4; x.strokeRect(22, 22, 980, 639); x.lineWidth = 2; x.strokeRect(760, 560, 236, 95); for (const j of [592, 624]) { x.beginPath(); x.moveTo(760, j); x.lineTo(996, j); x.stroke(); } x.beginPath(); x.moveTo(860, 592); x.lineTo(860, 655); x.stroke();
  x.font = '30px "Saira Stencil One"'; x.textAlign = 'center'; x.fillText('DRAGA 1', 878, 586); x.font = '600 22px "Saira Condensed"'; x.fillText('1:50', 810, 616); x.fillText('90', 810, 648); x.fillText('Δ −20 m', 928, 632);
  // (el fons d'ara, el que hi haurà, i el poble que hi queda a sota, ratllat)
  linia([[-7.2, 0], [9.6, 0]], false, 3); linia([[-7.2, -3.4], [9.6, -3.4]], false, 3, [14, 10]);
  for (const [a, w, h] of [[-6.4, 1.1, 0.9], [-4.9, 1.0, 1.15], [-3.6, 1.2, 0.85]]) { linia([[a, -3.4], [a, -3.4 + h], [a + w / 2, -3.4 + h + 0.45], [a + w, -3.4 + h], [a + w, -3.4]], false, 2, [6, 6]); }
  x.lineWidth = 2; x.beginPath(); const [u0, v0] = P(8.6, 0), [, v1] = P(8.6, -3.4); x.moveTo(u0, v0); x.lineTo(u0, v1); x.stroke(); for (const v of [v0, v1]) { x.beginPath(); x.moveTo(u0 - 10, v + (v === v0 ? 14 : -14)); x.lineTo(u0, v); x.lineTo(u0 + 10, v + (v === v0 ? 14 : -14)); x.stroke(); }
  x.font = '600 26px "Saira Condensed"'; x.textAlign = 'left'; x.fillText('−20 m', u0 + 14, (v0 + v1) / 2 + 9);
  // (la Draga: el buc, la cabina, l'eruga, les rodes, el braç i el cap que talla)
  linia([[-2.5, 0.72], [-2.65, 1.5], [-2.2, 2.1], [0.9, 2.2], [1.75, 1.95], [2.2, 1.25], [1.95, 0.72]], true, 4); linia([[-1.75, 2.15], [-1.6, 2.95], [-0.2, 3.05], [0.35, 2.15]], false, 4);
  { const [a, b] = P(-2.36, 0.8), [c2, d] = P(1.86, 0), r = 0.4 * S; x.lineWidth = 4; x.beginPath(); x.roundRect(a, b, c2 - a, d - b, r); x.stroke(); } for (let k = 0; k < 6; k++) roda(-2.0 + k * 0.7, 0.4, k % 5 ? 0.21 : 0.27, 3);
  const ang = -0.3, [ex, ey] = [1.95, 1.78], [fx, fy] = [ex + Math.cos(ang) * 2.4, ey + Math.sin(ang) * 2.4]; linia([[ex, ey + 0.16], [fx, fy + 0.16]], false, 3); linia([[ex, ey - 0.16], [fx, fy - 0.16]], false, 3); roda(ex, ey, 0.26, 3); roda(fx + 0.2, fy, 0.5, 4); for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2; linia([[fx + 0.2 + Math.cos(a) * 0.5, fy + Math.sin(a) * 0.5], [fx + 0.2 + Math.cos(a) * 0.68, fy + Math.sin(a) * 0.68]], false, 3); }
  roda(0.62, 2.55, 0.28, 3); linia([[-0.2, 2.5], [0.4, 3.35], [-0.8, 3.75], [-2.3, 3.2], [-3.3, 1.5], [-4.4, 0.35]], false, 3);
  // (cotes)
  x.font = '600 20px "Saira Condensed"'; x.textAlign = 'center'; const cota = (a: number, b: number, y: number, t: string) => { linia([[a, y], [b, y]], false, 1.5); for (const q of [a, b]) linia([[q, y - 0.12], [q, y + 0.12]], false, 1.5); const [u, v] = P((a + b) / 2, y); x.fillText(t, u, v - 6); };
  cota(-2.65, 2.2, 4.1, '4,85'); cota(2.2, fx + 0.7, 4.1, '3,1'); return c;
}

export class Planol extends Acte {
  readonly dura = FI; protected frases: [number, number][] = [[15.6, 17.4], [17.7, 19.7]];
  protected get fondaria(): [number, number] { return [-30, corba(this.t, [[AVANCA, ZV], [AGAFADA, 0.42]])]; }
  private g = new THREE.Group(); private full: THREE.Mesh; private tela: HTMLCanvasElement; private ple = dibuix(); private tex: THREE.CanvasTexture; private fet = -1; private ploma: THREE.Mesh; private reixa = new THREE.Group();
  private vermell: THREE.MeshStandardMaterial; private llumV: THREE.PointLight; private A = new THREE.Vector3(); private B = new THREE.Vector3(); private q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PI / 2, 0, 0)); private q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.85, 0, 0));

  constructor(e: Eines) {
    super(e); const g = this.g, fosc = new THREE.MeshStandardMaterial({ color: '#1c2224', roughness: 0.7, metalness: 0.5 });
    const caixa = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, pare: THREE.Object3D = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; pare.add(o); return o; };
    // --- El full: una tela que es repinta a mesura que la ploma avança ---
    this.tela = document.createElement('canvas'); this.tela.width = 1024; this.tela.height = 683; this.tex = new THREE.CanvasTexture(this.tela); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.full = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: this.tex, color: '#8a867c', roughness: 1, side: THREE.DoubleSide })); this.full.castShadow = true; g.add(this.full);
    this.ploma = caixa(0.06, 0.05, 0.06, fosc, 0, 0, 0); caixa(0.015, 0.015, 0.015, new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff5030', emissiveIntensity: 3 }), 0, 0.03, 0.03, this.ploma);
    // --- El llum d'emergència, a dalt de la paret del fons ---
    this.vermell = new THREE.MeshStandardMaterial({ color: '#1a0503', emissive: '#ff3a1e', emissiveIntensity: 0 }); caixa(0.3, 0.1, 0.1, this.vermell, 14.35, SOSTRE - 0.1, -2.9); this.llumV = new THREE.PointLight('#ff4a26', 0, 6, 1.4); this.llumV.position.set(14.35, SOSTRE - 0.45, -1.6); g.add(this.llumV);
    // --- La reixa que tapa la sala per davant (de moment, dins del formigó de sobre) ---
    for (let x = 13.0; x < 15.78; x += 0.17) caixa(0.05, SOSTRE - SALA + 0.05, 0.05, e.ferro, x, (SOSTRE - SALA) / 2, 0, this.reixa); for (const y of [0.3, 1.05, 1.8]) caixa(15.8 - 12.9, 0.07, 0.07, e.ferro, 14.35, y, 0.02, this.reixa); this.reixa.position.set(0, SALA, ZR); g.add(this.reixa);
    ajunta(this.reixa, []); g.visible = false; e.escena.add(g);
  }

  protected munta(): void { const { e } = this; this.g.visible = true; e.sala.quieta = true; e.sala.paper.visible = false; this.fet = -1; this.pinta(0); }
  protected desmunta(): void { const s = this.e.sala; this.g.visible = false; s.quieta = false; s.paper.visible = true; s.tub.emissiveIntensity = 4; s.llum.intensity = 12; for (const m of s.leds) m.emissiveIntensity = 3; }
  ull(): number { return -0.15; }

  /** Fins on ha dibuixat (0..1). */
  private pinta(k: number): void {
    const q = Math.round(k * 200) / 200; if (q === this.fet) return; this.fet = q; const x = this.tela.getContext('2d')!, w = 1024 * q;
    x.fillStyle = '#d9d3c2'; x.fillRect(0, 0, 1024, 683); if (w > 0) x.drawImage(this.ple, 0, 0, w, 683, 0, 0, w, 683); this.tex.needsUpdate = true;
  }

  camera(): [number, number, number] {
    const t = this.t, ps: [number, number, number, number][] = [[0, 14.95, -1.6, 3.2], [ACABA - 0.2, 15.0, -1.6, 3.0], [ALCA + 0.3, 14.6, -1.5, 2.7], [PARA, 14.5, -1.45, 2.5], [PLEGA + 0.5, 14.42, -1.38, 3.3], [REIXA - 0.1, 14.35, -1.3, 4.6], [CALLA, 14.35, -1.3, 4.5], [FI, 14.4, -1.45, 3.6]];
    const q = t - REIXA, s = q > 0 ? 0.09 * exp(-q * 5) * this.quiet : 0;
    return [corba(t, ps, 1) + sin(t * 61) * s, corba(t, ps, 2) + sin(t * 73 + 1) * s, corba(t, ps, 3)];
  }

  protected fa(): void {
    const { t, e } = this, s = e.sala, so = this.veu.so, un = this.un.bind(this);
    // --- La màquina dibuixa: el carro va d'una punta a l'altra del full i la ploma, amunt i avall ---
    const k = clamp((t - DIBUIXA) / (ACABA - DIBUIXA), 0, 1), dibuixant = t > DIBUIXA && t < ACABA; this.pinta(k);
    const cx = dibuixant ? TAULA[0] - PW / 2 + 0.03 + k * (PW - 0.06) : corba(t, [[ACABA, TAULA[0] + PW / 2 - 0.03], [ACABA + 0.6, TAULA[0]]]); s.carro.position.x = t < DIBUIXA ? TAULA[0] - PW / 2 + 0.03 : cx;
    this.ploma.position.set(s.carro.position.x, -1.48, TAULA[2] + (dibuixant ? 0.26 * sin(t * 9.3) * sin(t * 2.1 + 1) : 0));
    // --- El full: a la taula; a les mans de la Vet, de cara a ella; plegat i a la butxaca ---
    const f = this.full;
    if (t < ALCA) { f.position.set(TAULA[0], TAULA[1], TAULA[2]); f.quaternion.copy(this.q0); f.scale.setScalar(1); f.visible = true; }
    else {
      e.vet.grup.updateMatrixWorld(true); e.vet.grup.getObjectByName('maD')!.getWorldPosition(this.A); e.vet.grup.getObjectByName('maE')!.getWorldPosition(this.B); const m = this.A.add(this.B).multiplyScalar(0.5);
      const u = entre(t, ALCA, ALCA + 0.55), pl = entre(t, PLEGA, PLEGA + 0.6), dalt = new THREE.Vector3(m.x, m.y - 0.06 + 0.1 * pl, m.z + 0.12);
      f.position.lerpVectors(new THREE.Vector3(...TAULA), dalt, u); f.quaternion.slerpQuaternions(this.q0, this.q1, u); f.scale.set(1 - 0.85 * pl, 1 - 0.65 * pl, 1); f.visible = t < PLEGA + 0.7;
    }
    // --- Els llumets parpellegen, fins que tot s'atura: s'apaguen d'un en un, i el llum del sostre també ---
    s.leds.forEach((m, i) => { m.emissiveIntensity = t < PARA + i * 0.12 ? (sin(t * (1.3 + i * 0.7) + i * 2) > 0.2 ? 3 : 0.3) : 0; });
    const apaga = t < PARA + 0.35 ? 1 : t < PARA + 0.7 ? (sin(t * 80) > 0 ? 0.5 : 0.1) : 0.03; s.tub.emissiveIntensity = 4 * apaga; s.llum.intensity = 12 * apaga;
    // --- L'alarma: el llum vermell batega, fins que calla i es queda encès ---
    const al = t < ALARMA ? 0 : t < CALLA ? 0.25 + 0.75 * max(0, sin((t - ALARMA) * 6.5)) ** 2 : 0.35; this.vermell.emissiveIntensity = 6 * al; this.llumV.intensity = 14 * al;
    // --- La reixa ---
    const cau = clamp((t - REIXA + 0.35) / 0.35, 0, 1) ** 2, r = t - REIXA, sac = t > AGAFADA + 0.2 && t < AGAFADA + 0.95 ? sin((t - AGAFADA - 0.2) * 30) * sin(((t - AGAFADA - 0.2) / 0.75) * PI) : 0;
    this.reixa.position.y = SALA + 2.2 * (1 - cau) + (r > 0 ? 0.06 * Math.abs(sin(r * 15)) * exp(-r * 8) : 0); this.reixa.position.z = ZR + sac * 0.015;
    // --- El que se sent ---
    this.veu.dura('motor_bucle', t < PARA ? 0.12 : 0, 1.4); this.veu.dura('arrossega_metall_bucle', dibuixant ? 0.1 : 0, 2.2);
    un('acaba', ACABA, () => so('palanca', 0.3, 1.4, 15)); un('full', ALCA, () => so('xap', 0.12, 2.2, 15)); un('para', PARA, () => { so('brunzit', 0.4, 0.4, 14); so('palanca', 0.5, 0.6, 14); });
    for (let i = 0; i < 4; i++) un(`alarma${i}`, ALARMA + i * 0.97, () => so('vista', 0.45, 0.5, 14));
    un('reixa', REIXA, () => { so('reixa', 1, 0.7, 14); so('cop_metall', 0.8, 0.5, 14); so('terra_fort', 0.5, 0.7, 14); }); for (let i = 0; i < 3; i++) un(`sac${i}`, AGAFADA + 0.25 + i * 0.24, () => so('cop_metall', 0.3, 1.0 + i * 0.1, 14));
    e.iri.grup.visible = false;
  }

  /** La Vet: mira com dibuixa, agafa el full, se'l mira de cara; quan tot s'atura, el plega; i quan cau la reixa, hi va i s'hi agafa. */
  protected vet(): Gest {
    const t = this.t, g = (m: Partial<Gest>, cara: 1 | -1 = 1) => this.gest(XV, SALA, cara, m), cara0 = { rumb: 0 };
    if (t < ACABA) return g({ actua: { cap: [-0.35, 0.1 * sin(t * 0.9)], E: [0.42, 1.62, 0.04, 1.25], D: [0.62, 1.5, 0.04, 1.25], tronc: [0.05, 0] } });      // (de braços plegats, mirant la ploma)
    if (t < AGAFA) return g({ actua: { cap: [-0.4, 0], E: [0.1, 0.4, 0.15], D: [0.1, 0.4, 0.15], tronc: [0.1, 0] } });
    if (t < ALCA) return g({ toca: [TAULA[0] - PW / 2 + 0.05, TAULA[1]], actua: { cap: [-0.45, 0] } });
    if (t < PARA) return g({ ...cara0, actua: { cap: [-0.5, 0.05 * sin(t)], E: [0.95, 0.85, 0.3, 0.15], D: [0.95, 0.85, 0.3, 0.15], tronc: [0.12, 0] } });      // (el full a les mans)
    if (t < PARA + 0.4) return g({ ...cara0, mal: 'vista', actua: { E: [0.95, 0.85, 0.3, 0.15], D: [0.95, 0.85, 0.3, 0.15] } });
    if (t < PLEGA) return g({ ...cara0, actua: { cap: [0.45, 0.5 * sin((t - PARA) * 3)], E: [0.85, 0.85, 0.3, 0.15], D: [0.85, 0.85, 0.3, 0.15] } });      // (mira amunt: s'ha apagat tot)
    if (t < PLEGA + 0.7) return g({ ...cara0, actua: { cap: [-0.3, 0], E: [0.6, 1.8, 0.1, 0.9], D: [0.6, 1.8, 0.1, 0.9] } });      // (el plega i se'l desa)
    if (t < REIXA) return g({ ...cara0, actua: { cap: [0.3, 0.6 * sin((t - PLEGA) * 2)], E: [0.12, 0.45, 0.15], D: [0.12, 0.45, 0.15] } });
    if (t < REIXA + 0.45) return g({ ...cara0, mal: 'vista' });
    if (t < AGAFADA) return g({ ...cara0, actua: t < AVANCA ? { cap: [0.1, 0] } : null });
    const tremola = t > AGAFADA + 0.2 && t < AGAFADA + 0.95 ? 0.12 * sin((t - AGAFADA - 0.2) * 30) : 0;
    return g({ ...cara0, actua: { cap: [t < 17.6 ? -0.15 : 0.1, 0.08 * sin(t * 0.7)], E: [1.3, 0.55, 0.32, 0.1], D: [1.3, 0.55, 0.32, 0.1], tronc: [tremola, 0] } });      // (agafada als barrots)
  }
  protected iri(): Gest { return this.gest(30, -20, 1, { actua: null }); }
}
