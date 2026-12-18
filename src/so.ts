/**
 * El so. Els fitxers són a public/so (els fan eines/sons.py i eines/musica.py). El navegador no en deixa sonar cap fins que
 * qui juga toca una tecla o la pantalla: ho fa `desperta()`. La M, o el botó, l'apaga i l'encén, i es recorda.
 * La música de cada ambient són dues capes alhora: el fons hi és sempre; el tema entra quan la sala es posa en marxa.
 */
const CLAU = 'resclosa.so';
const SOLTS = ['pas_pedra_0', 'pas_pedra_1', 'pas_pedra_2', 'pas_pedra_3', 'pas_fusta_0', 'pas_fusta_1', 'pas_fusta_2', 'pas_fusta_3', 'pas_ferro_0', 'pas_ferro_1', 'pas_ferro_2', 'pas_ferro_3', 'cop_fusta', 'cop_pedra', 'cop_metall',
  'salt', 'enfila', 'terra', 'terra_fort', 'xap', 'roda', 'palanca', 'reixa', 'gravetat', 'espurna', 'vapor', 'brunzit', 'vista', 'ofega', 'surt', 'canvi', 'xiula', 'taralleja', 'clau',
  'arrossega_fusta_bucle', 'arrossega_pedra_bucle', 'arrossega_metall_bucle', 'motor_bucle', 'aigua_bucle', 'enrere_bucle'];
type Capa = { font: AudioBufferSourceNode; g: GainNode };

export class So {
  private ctx: AudioContext | null = null; private sortida!: GainNode; private efectes!: GainNode; private musica!: GainNode; private filtre!: BiquadFilterNode;
  private bufers = new Map<string, Promise<AudioBuffer | null>>(); private a = new Map<string, AudioBuffer>();
  private bucles = new Map<string, Capa>(); private ambient = ''; private pista: { fons: Capa; tema: Capa; nom: string } | null = null;
  private viu = 0; private ultims = new Map<string, number>(); private llargs = new Map<string, Capa>();
  apagat: boolean;
  /** `clau`: on es recorda si està apagat; `solts`: els sons que es carreguen en despertar (l'Orbital Aqua en fa servir menys). */
  constructor(private clau = CLAU, private solts: readonly string[] = SOLTS) { this.apagat = localStorage.getItem(clau) === '0'; }

  desperta(): void {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext()); this.sortida = c.createGain(); this.sortida.gain.value = this.apagat ? 0 : 1;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; this.sortida.connect(comp).connect(c.destination);
      this.efectes = c.createGain(); this.efectes.gain.value = 0.75; this.efectes.connect(this.sortida);
      this.filtre = c.createBiquadFilter(); this.filtre.type = 'lowpass'; this.filtre.frequency.value = 18000;
      this.musica = c.createGain(); this.musica.gain.value = 0.85; this.musica.connect(this.filtre).connect(this.sortida);
      for (const n of this.solts) void this.carrega(n);
      const nom = this.ambient; this.ambient = ''; if (nom) this.posaMusica(nom);
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
  }
  dorm(si: boolean): void { if (this.ctx) void (si ? this.ctx.suspend() : this.ctx.resume()); }
  alterna(): boolean { this.apagat = !this.apagat; localStorage.setItem(this.clau, this.apagat ? '0' : '1'); if (this.ctx) this.sortida.gain.setTargetAtTime(this.apagat ? 0 : 1, this.ctx.currentTime, 0.05); return this.apagat; }

  private carrega(nom: string): Promise<AudioBuffer | null> {
    let p = this.bufers.get(nom);
    if (!p) { p = fetch(`so/${nom}.ogg`).then((r) => r.arrayBuffer()).then((b) => this.ctx!.decodeAudioData(b)).then((b) => { this.a.set(nom, b); return b; }, () => null); this.bufers.set(nom, p); }
    return p;
  }

  /** Un so solt. `x` és la columna (0..20): de quin costat ve. No es repeteix més sovint que cada `cada` segons. */
  toca(nom: string, vol = 1, x = 10, to = 1, cada = 0.04): void {
    const c = this.ctx, b = this.a.get(nom); if (!c || !b || this.apagat) return;
    if (c.currentTime - (this.ultims.get(nom) ?? -9) < cada) return; this.ultims.set(nom, c.currentTime);
    const f = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); f.buffer = b; f.playbackRate.value = to; g.gain.value = vol; p.pan.value = Math.max(-0.7, Math.min(0.7, (x - 10) / 14));
    f.connect(g).connect(p).connect(this.efectes); f.start();
    if (nom === 'xiula' || nom === 'taralleja' || nom === 'clau') this.llargs.set(nom, { font: f, g });
  }
  pas(terra: 'pedra' | 'fusta' | 'ferro', quant: number, x: number): void { this.toca(`pas_${terra}_${Math.floor(Math.random() * 4)}`, 0.16 + quant * 0.16, x, 0.92 + Math.random() * 0.16); }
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
