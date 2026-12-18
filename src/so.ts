/** El so: sons solts de public/so (els mateixos de Resclosa 90). Fins que no es toca una tecla, el navegador no en deixa sonar cap. */
const NOMS = ['pas_ferro_0', 'pas_ferro_1', 'pas_ferro_2', 'pas_ferro_3', 'salt', 'enfila', 'terra', 'terra_fort', 'palanca', 'gravetat', 'cop_metall', 'cop_pedra', 'surt', 'xap', 'reixa', 'aigua_bucle', 'arrossega_metall_bucle'];
const CLAU = 'orbita.so';

export class So {
  private ctx: AudioContext | null = null; private sortida!: GainNode;
  private a = new Map<string, AudioBuffer>(); private passos = 0;
  apagat = localStorage.getItem(CLAU) === '0';

  desperta(): void {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext()); this.sortida = c.createGain(); this.sortida.gain.value = this.apagat ? 0 : 0.8; this.sortida.connect(c.destination);
      for (const n of NOMS) fetch(`so/${n}.ogg`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => this.a.set(n, b), () => {});
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.vol && this.pista?.nom !== this.vol) this.musica(this.vol);
  }
  alterna(): boolean { this.apagat = !this.apagat; localStorage.setItem(CLAU, this.apagat ? '0' : '1'); if (this.ctx) this.sortida.gain.value = this.apagat ? 0 : 0.8; return this.apagat; }
  fes(nom: string, vol = 1): void {
    const b = this.a.get(nom); if (!b || !this.ctx) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = vol; s.playbackRate.value = 0.95 + Math.random() * 0.1;
    s.connect(g).connect(this.sortida); s.start();
  }
  /** La música d'un ambient: les dues capes de Resclosa 90 alhora, en bucle (el fons sempre; el tema, més fluix). */
  private pista: { nom: string; capes: { f: AudioBufferSourceNode; g: GainNode }[] } | null = null; private vol = '';
  musica(nom: string): void {
    this.vol = nom; if (!this.ctx) return;
    if (this.pista?.nom === nom) return;
    const c = this.ctx, vella = this.pista; this.pista = { nom, capes: [] };
    for (const q of vella?.capes ?? []) { q.g.gain.setTargetAtTime(0, c.currentTime, 0.6); q.f.stop(c.currentTime + 4); }
    for (const [capa, v] of [['fons', 0.55], ['tema', 0.35]] as const) {
      fetch(`so/musica/${nom}-${capa}.ogg`).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => {
        if (this.pista?.nom !== nom) return;
        const f = c.createBufferSource(), g = c.createGain(); f.buffer = b; f.loop = true; g.gain.value = 0; f.connect(g).connect(this.sortida); f.start();
        g.gain.setTargetAtTime(v, c.currentTime, 1.2); this.pista.capes.push({ f, g });
      }, () => {});
    }
  }
  pas(k: number, de = 'ferro'): void { this.fes(`pas_${de}_${this.passos++ % 4}`, 0.35 + 0.4 * k); }
  /** Un so que dura (l'aigua que se'n va, el dipòsit que s'arrossega): cada fotograma se li diu com de fort ha de sonar. */
  private bucles = new Map<string, GainNode>();
  bucle(nom: string, vol: number): void {
    let g = this.bucles.get(nom); if (!g) { const b = this.a.get(nom); if (!b || !this.ctx || vol <= 0) return; const f = this.ctx.createBufferSource(); g = this.ctx.createGain(); f.buffer = b; f.loop = true; g.gain.value = 0; f.connect(g).connect(this.sortida); f.start(); this.bucles.set(nom, g); }
    g.gain.setTargetAtTime(vol, this.ctx!.currentTime, 0.15);
  }
}
