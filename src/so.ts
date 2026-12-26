/**
 * El so. Els fitxers són a public/so (els fan eines/sons.py i eines/musica.py). El navegador no en deixa sonar cap fins que
 * qui juga toca una tecla o la pantalla: ho fa `desperta()`. La M, o el botó, l'apaga i l'encén, i es recorda, també a les
 * altres pestanyes obertes del mateix joc. Cada joc ho desa pel seu compte.
 * La música de cada ambient són dues capes alhora: el fons hi és sempre; el tema entra quan la sala es posa en marxa.
 */
const CLAU = 'resclosa.so';
const SOLTS = ['pas_pedra_0', 'pas_pedra_1', 'pas_pedra_2', 'pas_pedra_3', 'pas_fusta_0', 'pas_fusta_1', 'pas_fusta_2', 'pas_fusta_3', 'pas_ferro_0', 'pas_ferro_1', 'pas_ferro_2', 'pas_ferro_3', 'cop_fusta', 'cop_pedra', 'cop_metall',
  'salt', 'enfila', 'terra', 'terra_fort', 'xap', 'roda', 'palanca', 'reixa', 'gravetat', 'gir', 'espurna', 'vapor', 'brunzit', 'vista', 'ofega', 'surt', 'canvi', 'xiula', 'taralleja', 'clau',
  'arrossega_fusta_bucle', 'arrossega_pedra_bucle', 'arrossega_metall_bucle', 'motor_bucle', 'aigua_bucle', 'enrere_bucle'];
/** Els que en tenen més d'una versió (`cop_fusta`, `cop_fusta_1`...): `varia` en tria una, i mai dues vegades seguides la mateixa. */
const VERSIONS: Record<string, number> = { cop_fusta: 4, cop_pedra: 4, cop_metall: 4, terra: 4 };
/** Com ressona cada lloc: quants segons dura la cua, fins a quina freqüència hi arriba (menys, més apagat) i quant se'n sent. */
export type Espai = [cua: number, fosc: number, humit: number];
const ESPAIS: Record<string, Espai> = {
  galeries: [2.6, 2600, 0.5], servei: [0.7, 7000, 0.36], bombes: [1.9, 3200, 0.42], maquines: [1.2, 4500, 0.32], nucli: [0.9, 5500, 0.3],
  poble: [1.4, 900, 0.6], poble_sec: [0.45, 3500, 0.16], torre: [3.2, 3800, 0.5],      // (poble: sota l'aigua, tot arriba apagat; alba, a fora: no hi ha ressò)
};
type Capa = { font: AudioBufferSourceNode; g: GainNode };

export class So {
  private ctx: AudioContext | null = null; private sortida!: GainNode; private efectes!: GainNode; private musica!: GainNode; private filtre!: BiquadFilterNode; private duc!: GainNode;
  private lloc: Espai | null = null; private ressona: { conv: ConvolverNode; g: GainNode; clau: string } | null = null; private cues = new Map<string, AudioBuffer>(); private darreres = new Map<string, number>();
  private bufers = new Map<string, Promise<AudioBuffer | null>>(); private a = new Map<string, AudioBuffer>();
  private bucles = new Map<string, Capa>(); private ambient = ''; private pista: { fons: Capa; tema: Capa; nom: string } | null = null;
  private viu = 0; private ultims = new Map<string, number>(); private llargs = new Map<string, Capa>();
  apagat: boolean; private solts: string[];
  /** `clau`: on es recorda si està apagat; `canviat`: s'ha apagat o encès des d'una altra pestanya; `solts`: els sons que es carreguen en despertar (l'Orbital Aqua en fa servir menys). */
  constructor(private clau = CLAU, canviat: () => void = () => {}, solts: readonly string[] = SOLTS) { this.solts = solts.flatMap((n) => [n, ...Array.from({ length: (VERSIONS[n] ?? 1) - 1 }, (_, i) => `${n}_${i + 1}`)]); this.apagat = this.desat();
    const rellegeix = () => { if (this.senseDesar) return; const a = this.desat(); if (a !== this.apagat) { this.apagat = a; this.volum(); canviat(); } };
    addEventListener('storage', rellegeix); addEventListener('pageshow', rellegeix); document.addEventListener('visibilitychange', () => { if (!document.hidden) rellegeix(); });
  }
  private senseDesar = false;      // (si no s'ha pogut desar, mana el que hi ha a la memòria)
  private desat(): boolean { try { return localStorage.getItem(this.clau) === '0'; } catch { return false; } }
  private volum(): void { if (this.ctx) this.sortida.gain.setTargetAtTime(this.apagat ? 0 : 1, this.ctx.currentTime, 0.05); }

  desperta(): void {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext()); this.sortida = c.createGain(); this.sortida.gain.value = this.apagat ? 0 : 1;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; this.sortida.connect(comp).connect(c.destination);
      this.efectes = c.createGain(); this.efectes.gain.value = 0.75; this.efectes.connect(this.sortida);
      this.filtre = c.createBiquadFilter(); this.filtre.type = 'lowpass'; this.filtre.frequency.value = 18000;
      this.musica = c.createGain(); this.musica.gain.value = 0.85; this.duc = c.createGain(); this.musica.connect(this.filtre).connect(this.duc).connect(this.sortida);
      for (const n of this.solts) void this.carrega(n);
      const nom = this.ambient; this.ambient = ''; if (nom) this.posaMusica(nom); this.posaRessona();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
  }
  dorm(si: boolean): void { if (this.ctx) void (si ? this.ctx.suspend() : this.ctx.resume()); }
  alterna(): boolean { this.apagat = !this.apagat; try { localStorage.setItem(this.clau, this.apagat ? '0' : '1'); this.senseDesar = false; } catch { this.senseDesar = true; } this.volum(); return this.apagat; }

  private carrega(nom: string): Promise<AudioBuffer | null> {
    let p = this.bufers.get(nom);
    if (!p) { p = fetch(`so/${nom}.ogg`).then((r) => r.arrayBuffer()).then((b) => this.ctx!.decodeAudioData(b)).then((b) => { this.a.set(nom, b); return b; }, () => null); this.bufers.set(nom, p); }
    return p;
  }

  /** Un so solt. `x` és la columna (0..20): de quin costat ve. No es repeteix més sovint que cada `cada` segons. */
  toca(nom: string, vol = 1, x = 10, to = 1, cada = 0.04, dAqui = 0): void {
    const c = this.ctx, b = this.a.get(nom); if (!c || !b || this.apagat) return;
    if (c.currentTime - (this.ultims.get(nom) ?? -9) < cada) return; this.ultims.set(nom, c.currentTime);
    const f = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); f.buffer = b; f.playbackRate.value = to; g.gain.value = vol; p.pan.value = Math.max(-0.7, Math.min(0.7, (x - 10) / 14));
    f.connect(g).connect(p).connect(this.efectes); f.start(c.currentTime + dAqui);
    if (nom === 'xiula' || nom === 'taralleja' || nom === 'clau') this.llargs.set(nom, { font: f, g });
  }
  pas(terra: 'pedra' | 'fusta' | 'ferro', quant: number, x: number): void { this.toca(`pas_${terra}_${Math.floor(Math.random() * 4)}`, 0.16 + quant * 0.16, x, 0.92 + Math.random() * 0.16); }
  /** Un cop o una caiguda: cada vegada, una versió i un to una mica diferents. */
  varia(nom: string, vol = 1, x = 10, to = 1): void {
    const n = VERSIONS[nom] ?? 1, abans = this.darreres.get(nom) ?? -1; let i = Math.floor(Math.random() * n); if (i === abans) i = (i + 1) % n; this.darreres.set(nom, i);
    this.toca(i ? `${nom}_${i}` : nom, vol, x, to * (0.95 + Math.random() * 0.1));
  }
  /** Gira la gravetat: la música s'enfonsa de cop, hi ha un instant de res i llavors ve l'estrebada. Els cops de cada cosa en caure, els fan les regles. */
  gira(vol = 0.8): void { this.baixa(0.02, 0.6, 0.5); this.toca('gir', vol, 10, 1, 0.04, 0.13); }
  /** La música calla (en `cau` segons de constant), s'hi està `s` segons i torna a poc a poc. */
  baixa(cau: number, s: number, torna: number): void { const c = this.ctx; if (!c) return; const g = this.duc.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.04, t, cau); g.setTargetAtTime(1, t + s, torna); }
  /** On som: el nom d'un ambient, o com ressona. `null`, sense ressò (a fora, i a les escenes, que ja porten el seu). */
  espai(e: string | Espai | null): void { this.lloc = typeof e === 'string' ? ESPAIS[e] ?? null : e; this.posaRessona(); }
  private posaRessona(): void {
    const c = this.ctx; if (!c) return; const e = this.lloc, clau = e ? e.map((n) => n.toFixed(1)).join() : '', vella = this.ressona; if ((vella?.clau ?? '') === clau) return; this.ressona = null;
    if (vella) { vella.g.gain.setTargetAtTime(0, c.currentTime, 0.25); setTimeout(() => { this.efectes.disconnect(vella.conv); vella.conv.disconnect(); vella.g.disconnect(); }, 2000); }
    if (!e) return;
    let b = this.cues.get(clau); if (!b) { b = this.cua(e); this.cues.set(clau, b); }
    const conv = c.createConvolver(), g = c.createGain(); conv.normalize = false; conv.buffer = b; g.gain.value = 0; g.gain.setTargetAtTime(e[2], c.currentTime, 0.15); this.efectes.connect(conv).connect(g).connect(this.sortida); this.ressona = { conv, g, clau };
  }
  /** La cua d'un lloc: soroll que s'apaga, cada cop més fosc, i diferent a cada orella. */
  private cua([s, fosc]: Espai): AudioBuffer {
    const c = this.ctx!, sr = c.sampleRate, n = Math.ceil(s * sr), b = c.createBuffer(2, n, sr);
    for (let k = 0; k < 2; k++) {
      const d = b.getChannelData(k); let y = 0, z = 0, e = 0;
      for (let i = 0; i < n; i++) { const t = i / n, a = 1 - Math.exp((-2 * Math.PI * fosc * (1 - 0.65 * t)) / sr), v = (Math.random() * 2 - 1) * Math.exp(-6.2 * t) * Math.min(1, i / (sr * 0.012)); y += (v - y) * a; z += (y - z) * 0.012; d[i] = y - z; e += d[i] * d[i]; }      // (z: sense els greus, que farien fang)
      const m = 1 / Math.sqrt(e || 1); for (let i = 0; i < n; i++) d[i] *= m;
    }
    return b;
  }
  /** Ha deixat de fer el que feia: calla. */
  calla(): void { const c = this.ctx; if (c) for (const { g } of this.llargs.values()) g.gain.setTargetAtTime(0, c.currentTime, 0.08); this.llargs.clear(); }

  /** Un so que dura: a cada fotograma se li diu a quin volum ha d'anar (0 = callat). */
  dura(nom: string, vol: number, to = 1): void {
    const c = this.ctx, b = this.a.get(nom); if (!c || !b) return; let q = this.bucles.get(nom);
    if (!q) { if (vol <= 0) return; const font = c.createBufferSource(), g = c.createGain(); font.buffer = b; font.loop = true; g.gain.value = 0; font.connect(g).connect(this.efectes); font.start(); q = { font, g }; this.bucles.set(nom, q); }
    q.g.gain.setTargetAtTime(vol, c.currentTime, vol > 0 ? 0.04 : 0.09); q.font.playbackRate.setTargetAtTime(to, c.currentTime, 0.1);
  }

  posaMusica(nom: string): void {
    if (nom === this.ambient) return; this.ambient = nom; if (!this.ctx) return;
    void Promise.all([this.carrega(`musica/${nom}-fons`), this.carrega(`musica/${nom}-tema`)]).then(([f, t]) => {
      const c = this.ctx!; if (this.ambient !== nom || !f || !t) return;
      const vella = this.pista, quan = c.currentTime + 0.05, des = Math.random() < 0.5 ? 0 : f.duration / 2;
      const capa = (b: AudioBuffer): Capa => { const font = c.createBufferSource(), g = c.createGain(); font.buffer = b; font.loop = true; g.gain.value = 0; font.connect(g).connect(this.musica); font.start(quan, des); return { font, g }; };
      this.pista = { nom, fons: capa(f), tema: capa(t) }; this.pista.fons.g.gain.setTargetAtTime(1, quan, 1.6);
      if (vella) for (const q of [vella.fons, vella.tema]) { q.g.gain.setTargetAtTime(0, quan, 1.1); q.font.stop(quan + 7); }
    });
  }
  /** La sala s'ha mogut: el tema entra, i es queda una estona. */
  anima(): void { this.viu = 38; }
  /** A cada fotograma: `enrere`, si s'està tornant enrere en el temps (la música se sent com des de sota l'aigua). */
  passa(dt: number, enrere: boolean): void {
    const c = this.ctx; if (!c) return; this.viu = Math.max(0, this.viu - dt);
    this.pista?.tema.g.gain.setTargetAtTime(this.viu > 0 ? 0.9 : 0, c.currentTime, this.viu > 0 ? 2.2 : 4);
    this.filtre.frequency.setTargetAtTime(enrere ? 420 : 18000, c.currentTime, 0.12); this.dura('enrere_bucle', enrere ? 0.22 : 0);
  }
}
