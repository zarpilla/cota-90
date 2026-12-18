/**
 * Les tecles i els botons tàctils, iguals a Resclosa 90 i a l'Orbital Aqua (vegeu IGUALS.md). Cada joc decideix què fa cada acció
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

/** Un botó de la pantalla tàctil: mentre s'hi té el dit, l'acció és premuda (i el botó, encès). */
export function botoTactil(b: HTMLElement, prem: () => void, deixa: () => void): void {
  b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); b.classList.add('on'); prem(); });
  for (const f of ['pointerup', 'pointercancel'] as const) b.addEventListener(f, () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); deixa(); });
}
