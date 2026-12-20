/**
 * Les tecles i els botons tàctils, iguals a Cota 90 i a l'Orbital Aqua (vegeu IGUALS.md). Cada joc decideix què fa cada acció
 * (a la 90, ↑ és saltar i ↓ ajupir-se; a l'Orbital, ↑ i ↓ caminen per les parets), però les tecles són les mateixes.
 * Es llegeixen per `ev.code`, que és on és la tecla i no la lletra: WASD va igual amb un teclat AZERTY.
 */
export type Accio = 'esq' | 'dre' | 'amunt' | 'avall' | 'salt' | 'usa' | 'canvia' | 'enr' | 'torna' | 'so';

/** La tecla per passar a moure l'altra. */
export const CANVIA = 'Tab';
export const TECLES: Readonly<Record<string, Accio>> = {
  ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dre', KeyD: 'dre', ArrowUp: 'amunt', KeyW: 'amunt', ArrowDown: 'avall', KeyS: 'avall',
  Space: 'salt', KeyE: 'usa', Enter: 'usa', NumpadEnter: 'usa', [CANVIA]: 'canvia', KeyZ: 'enr', Backspace: 'enr', KeyR: 'torna', KeyM: 'so',
};

/** L'acció d'una tecla premuda, si és del joc. Amb Ctrl, Cmd o Alt, no: és del navegador. */
export function accioDe(ev: KeyboardEvent): Accio | null { return ev.ctrlKey || ev.metaKey || ev.altKey ? null : TECLES[ev.code] ?? null; }

/** Als menús: les fletxes (i W, S) passen d'un botó visible de `on` al següent. Torna si la tecla era per això. */
export function mouMenu(ev: KeyboardEvent, on: HTMLElement): boolean {
  const d = ({ ArrowDown: 1, ArrowRight: 1, KeyS: 1, ArrowUp: -1, ArrowLeft: -1, KeyW: -1 } as Record<string, number>)[ev.code]; if (!d) return false;
  const bs = [...on.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); if (!bs.length) return false;
  ev.preventDefault(); bs[(bs.indexOf(document.activeElement as HTMLButtonElement) + d + bs.length) % bs.length].focus(); return true;
}

/** A la tauleta, els botons de les cantonades queden lluny dels polzes: mitja pantalla sencera fa de botó. L'esquerra, caminar: cap a on és el dit
 *  respecte del mig dels dos botons o, si llisca, cap a on ha lliscat, sense aixecar-lo. La dreta, saltar. Els botons, a sobre, van com sempre. */
export function zonesTactils(mou: HTMLElement, salta: HTMLElement, esq: HTMLElement, dre: HTMLElement, bSalt: HTMLElement, prem: (a: 'esq' | 'dre' | 'salt') => void, deixa: (a: 'esq' | 'dre' | 'salt') => void): void {
  let dit = -1, x0 = 0, va: 'esq' | 'dre' | null = null;
  const LLISCA = 22, cap = (a: 'esq' | 'dre' | null) => { if (a === va) return; if (va) deixa(va); va = a; esq.classList.toggle('on', a === 'esq'); dre.classList.toggle('on', a === 'dre'); if (a) prem(a); };
  mou.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (dit >= 0) return; dit = ev.pointerId; mou.setPointerCapture(dit); x0 = ev.clientX; const a = esq.getBoundingClientRect(), b = dre.getBoundingClientRect(); cap(ev.clientX < (a.right + b.left) / 2 ? 'esq' : 'dre'); });
  // (x0 segueix el dit pel costat cap on va: per girar n'hi ha prou amb tornar una mica enrere)
  mou.addEventListener('pointermove', (ev) => { if (ev.pointerId !== dit) return; const x = ev.clientX; x0 = va === 'dre' ? Math.max(x0, x) : Math.min(x0, x); if (va === 'dre' ? x < x0 - LLISCA : x > x0 + LLISCA) { x0 = x; cap(va === 'dre' ? 'esq' : 'dre'); } });
  for (const f of ['pointerup', 'pointercancel'] as const) mou.addEventListener(f, (ev) => { if (ev.pointerId === dit) { dit = -1; cap(null); } });
  botoTactil(salta, () => { bSalt.classList.add('on'); prem('salt'); }, () => { bSalt.classList.remove('on'); deixa('salt'); });
}

/** Saltar endavant demana tenir la direcció premuda just quan s'enlaira, i amb dos polzes costa. A la tauleta es perdona: val la direcció deixada
 *  anar fa molt poc, i si encara no n'hi ha cap, el salt l'espera un moment. Només mira què es prem: el salt és el mateix. */
export class SaltAmbDireccio {
  private darrera = 0; private fa = 9; private espera = 0; private forca = 0;
  /** `salta`: hi ha un salt demanat; `terra`: pot saltar; `enlaira`: ja s'ajup per saltar. Torna la direcció, i si el salt s'ha d'esperar. */
  pas(dir: number, salta: boolean, terra: boolean, enlaira: boolean, dt: number): { dir: number; espera: boolean } {
    if (dir) { this.darrera = dir; this.fa = 0; } else this.fa += dt;
    if (dir || !(terra || enlaira)) this.forca = 0;
    if (!salta && !enlaira) { this.espera = 0; this.forca = 0; return { dir, espera: false }; }
    if (dir || (!terra && !enlaira)) return { dir, espera: false };
    if (this.forca) return { dir: this.forca, espera: false };
    if (this.fa < 0.15) { this.forca = this.darrera; return { dir: this.forca, espera: false }; }
    if (enlaira) return { dir, espera: false };
    this.espera += dt; return { dir, espera: this.espera < 0.1 };
  }
}

/** Un botó de la pantalla tàctil: mentre s'hi té el dit, l'acció és premuda (i el botó, encès). */
export function botoTactil(b: HTMLElement, prem: () => void, deixa: () => void): void {
  b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); b.classList.add('on'); prem(); });
  for (const f of ['pointerup', 'pointercancel'] as const) b.addEventListener(f, () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); deixa(); });
}
