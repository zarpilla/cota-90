/**
 * El joc de debò, en un marc, d'una tirada i pel camí de qui hi juga: portada, «Comença», l'escena de cada capítol (saltada), el cartell i les
 * sales, una darrere l'altra. A cada una mira que totes les que hi ha d'haver ES VEGIN: dibuixa la sala amb ella i sense, i compta els píxels
 * que canvien. Només es dibuixen aquestes fotos (a la CI no hi ha gràfica, i cada fotograma costa): la resta del joc corre igual, però sense
 * pintar, amb les esperes escurçades i sense creuar les portes a peu. Entrar a una sala amb `?sala=` no serveix: no passa per les escenes, que fan servir (i amaguen) les mateixes persones.
 */
import * as THREE from 'three';
import type { Persona } from '../../src/persona.ts';

const W = 480, H = 270, MINIM = 25;               // (píxels que ha d'ocupar com a mínim; a les sales més fosques, una persona en fa uns 65)
interface Joc { sala: string; mode: string; mon: { e: { fet: boolean }; cossos(): { qui: string }[]; sala: { casa?: unknown } }; vista: { creuant: boolean; passa: { corre: boolean } | null; jaHiSon(m: unknown): void; pintor: { pinta(): void }; r: THREE.WebGLRenderer; escena: THREE.Scene; cam: THREE.Camera; persones: Record<string, Persona> } }
const marc = document.getElementById('joc') as HTMLIFrameElement, envia = (d: object) => fetch('/resultat', { method: 'POST', body: JSON.stringify(d) });
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const fins = async (que: string, f: () => unknown, ms = 60_000): Promise<void> => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw new Error(`no arriba mai: ${que}`); await espera(30); } };
const joc = () => (marc.contentWindow as unknown as { joc: Joc }).joc, el = (id: string) => marc.contentDocument!.getElementById(id) as HTMLElement;

const tela = new THREE.WebGLRenderTarget(W, H);
function foto(v: Joc['vista']): Uint8Array { const p = new Uint8Array(W * H * 4), abans = v.r.getRenderTarget(); v.r.setRenderTarget(tela); v.r.render(v.escena, v.cam); v.r.readRenderTargetPixels(tela, 0, 0, W, H, p); v.r.setRenderTarget(abans); return p; }
/** Quants píxels de la sala són d'ella. */
function pixels(v: Joc['vista'], qui: string, amb: Uint8Array): number {
  const g = v.persones[qui].grup, es = g.visible; g.visible = false; const sense = foto(v); g.visible = es;
  let n = 0; for (let i = 0; i < amb.length; i += 4) if (Math.abs(amb[i] - sense[i]) + Math.abs(amb[i + 1] - sense[i + 1]) + Math.abs(amb[i + 2] - sense[i + 2]) > 6) n++; return n;
}

try {
  localStorage.clear();
  // (una càrrega pot fallar per culpa de l'ordinador; tres seguides, no)
  for (let k = 1; ; k++) { marc.src = `/index.html?prova=${k}`; try { await fins('la portada', () => marc.contentWindow?.location.search === `?prova=${k}` && joc()?.mode === 'portada' && el('portada').classList.contains('hi'), 90_000); break; } catch (e) { if (k === 3) throw e; } }
  const f = marc.contentWindow as Window & typeof globalThis, rellotge = f.setTimeout.bind(f), v = joc().vista;
  f.setTimeout = ((fes: () => void, ms = 0) => rellotge(fes, ms / 20)) as typeof f.setTimeout; v.pintor.pinta = () => {};
  el('m-nova').click(); let abans = '';
  for (;;) {
    // (entre capítols: el botó del capítol següent, i l'escena, que es deixa córrer una mica i se salta)
    const t = performance.now();
    while (!(joc().mode === 'joc' && joc().sala !== abans && !joc().vista.creuant)) {
      if (performance.now() - t > 90_000) throw new Error(`després de la sala «${abans}» no s'arriba enlloc`);
      if (joc().mode === 'joc' && v.passa?.corre) v.jaHiSon(joc().mon);      // (la porta, de cop)
      if (joc().mode === 'escena' && !el('salta').hidden) { await espera(300); el('salta').click(); await fins("el final de l'escena", () => joc().mode !== 'escena' || el('salta').hidden); }
      else if (!el('fi').hidden) { if (el('b-mes').hidden) break; el('b-mes').click(); await fins('el capítol següent', () => el('fi').hidden); }
      await espera(10);
    }
    if (!el('fi').hidden) break;
    for (let k = 0; k < 3; k++) await new Promise((ok) => f.requestAnimationFrame(ok));      // (que el joc les posi al seu lloc, ja fora de la porta)
    const j = joc(), qui = j.mon.cossos().map((c) => c.qui); abans = j.sala; const amb = foto(j.vista);
    void envia({ sala: j.sala, qui: Object.fromEntries(qui.map((q) => [q, pixels(j.vista, q, amb)])), minim: MINIM });
    await espera(60); j.mon.e.fet = true;      // (i cap a la següent, com si l'hagués feta)
  }
  await envia({ fi: true });
} catch (e) { await envia({ error: String(e) }); }
