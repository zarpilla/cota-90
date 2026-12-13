import { atrapada } from './cerca.ts';
import { DT, Mon, type Entrada, type Estat, type Sala } from './sim.ts';
import { Vista } from './vista.ts';

const sales = Object.entries(import.meta.glob<Sala>('../sales/*.json', { eager: true, import: 'default' }))
  .sort(([a], [b]) => a.localeCompare(b)).map(([, s]) => s);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const vista = new Vista($<HTMLCanvasElement>('c'));
const params = new URLSearchParams(location.search);

const QUI = { iri: 'Iri', vet: 'Vet', 'iri+vet': 'Iri i Vet', 'vet+iri': 'Vet i Iri' };
let num = Math.min(sales.length, Math.max(1, Number(params.get('sala')) || 1)) - 1;
let mon = new Mon(sales[num]);
let passat: { e: Estat; segur: boolean }[] = [];      // una foto cada dècima de segon, per anar enrere
let passos = 0, canviant = false, mal = 0, tornant = false, espera = false, pista = -1;
let enreres = 0, inici = performance.now();
let quieta = 0;                                       // passos que fa que no es mou res: al cap d'un segon, mira si està atrapada
let guio: number[][] | null = null;                   // ?demo: el joc es juga sol amb la solució del comprovador

async function obre(n: number): Promise<void> {
  const amb = params.get('ambient') ?? sales[n].ambient;
  canviant = true; await vista.vesteix(amb); canviant = false;
  num = n; mon = new Mon(sales[n]); passat = []; passos = 0; mal = 0; tornant = false; pista = -1; quieta = 0;
  $('avis').hidden = true; $('pista').hidden = true; $('nom').textContent = `${n + 1} / ${sales.length} · ${sales[n].nom} · ${QUI[sales[n].qui]}`;
  vista.munta(mon, n); document.body.classList.toggle('dues', !!mon.e.altra);
  mon.succeeix = (s) => { if (s === 'roda' || s === 'palanca') { const f = mon.comandaments.find((c) => Math.abs(c.x + 0.5 - mon.e.x) < 1); if (f) vista.haTocat(f.x, f.y); } if (s === 'porta') vista.cop(0.5); };
  if (params.has('demo')) void import('../eines/solucions.json').then((s) => { guio = (s.default as number[][][])[n].slice(); });
}

// --- Entrada: teclat i dits ---
const premut = new Set<string>(); let salta = 0, usa = false, canvia = false;
const TECLES: Record<string, string> = { ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dre', KeyD: 'dre', Space: 'salt', ArrowUp: 'salt', KeyW: 'salt', KeyE: 'usa', Enter: 'usa', ArrowDown: 'usa', KeyS: 'usa', KeyQ: 'canvia', Tab: 'canvia', KeyZ: 'enr', Backspace: 'enr' };
function prem(a: string): void {
  if (premut.has(a)) return;
  premut.add(a);
  if (a === 'salt') salta = 8;                        // (si es prem una mica abans de tocar a terra, també val)
  if (a === 'usa') usa = true;
  if (a === 'canvia') canvia = true;
  if (a === 'enr') enreres++;
}
addEventListener('keydown', (ev) => {
  if (ev.target instanceof HTMLButtonElement && (ev.code === 'Enter' || ev.code === 'Space')) return;
  const a = TECLES[ev.code]; if (a && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); if (!ev.repeat) prem(a); }
  if (ev.code === 'KeyR' && !ev.ctrlKey && !ev.metaKey && !canviant) void obre(num);
});
addEventListener('keyup', (ev) => { const a = TECLES[ev.code]; if (a) premut.delete(a); });
addEventListener('blur', () => premut.clear());
addEventListener('contextmenu', (ev) => ev.preventDefault());
for (const [id, a] of [['t-esq', 'esq'], ['t-dre', 'dre'], ['t-salt', 'salt'], ['t-usa', 'usa'], ['t-enr', 'enr'], ['t-canvia', 'canvia']]) {
  const b = $(id);
  b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); b.classList.add('on'); prem(a); });
  for (const f of ['pointerup', 'pointercancel']) b.addEventListener(f, () => { b.classList.remove('on'); premut.delete(a); });
}
$('b-torna').onclick = () => { if (!canviant) void obre(num); $('b-torna').blur(); };
$('b-pista').onclick = () => {
  const p = sales[num].pistes; pista++;
  $('pista').hidden = pista >= p.length; if (pista >= p.length) pista = -1; else $('pista').textContent = p[pista];
  $('b-pista').blur();
};
$('b-fi').onclick = () => { $('fi').hidden = true; enreres = 0; inici = performance.now(); void obre(0); };

function seguent(): void {
  canviant = true; $('vel').style.opacity = '1';
  setTimeout(() => {
    if (num + 1 < sales.length) { void obre(num + 1).then(() => { $('vel').style.opacity = '0'; }); return; }
    $('vel').style.opacity = '0';
    const s = Math.round((performance.now() - inici) / 1000);
    $('fi-text').textContent = `${Math.floor(s / 60)} min ${s % 60} s · has anat enrere ${enreres} ${enreres === 1 ? 'vegada' : 'vegades'}`;
    $('fi').hidden = false;
  }, 450);
}

function enrere(): void {
  const f = passat.pop(); if (f) mon.e = f.e;
  if (!passat.length) passat.push({ e: mon.copia(), segur: true });
}

let prova: Entrada | null = null, aturat = false;      // (proves: window.joc.fes avança pas a pas amb aquestes tecles)
function pas(): void {
  if (canviant) return;
  if (mal > 0) {                                      // s'ha fet mal: un moment, i enrere fins a l'últim lloc segur
    mal -= DT; if (mal > 0) return;
    tornant = true;
  }
  if (tornant) {
    enrere();
    const f = passat[passat.length - 1];
    if (f.segur) { mon.e = f.e; mon.e = mon.copia(); tornant = false; espera = true; }
    return;
  }
  if (premut.has('enr')) { quieta = 0; $('avis').hidden = true; if (++passos % 2 === 0) enrere(); espera = true; salta = 0; usa = canvia = false; return; }
  let dir = (premut.has('dre') ? 1 : 0) - (premut.has('esq') ? 1 : 0);
  if (espera) { if (dir === 0) espera = false; else dir = 0; }   // (cal deixar anar la tecla abans de tornar a caminar)
  let t: Entrada = { dir: dir as Entrada['dir'], salta: salta > 0, usa, canvia };
  if (prova) t = { ...prova };
  if (guio) { const g = guio.shift(); t = g ? { dir: g[0] as Entrada['dir'], salta: !!g[1], usa: !!g[2], canvia: !!g[3] } : { dir: 0, salta: false, usa: false }; }
  if (salta > 0) salta--;
  usa = canvia = false;
  if (passos++ % 6 === 0) { passat.push({ e: mon.copia(), segur: mon.segur() }); if (passat.length > 6000) passat.shift(); }
  const vy = mon.e.vy;
  mon.pas(t);
  if ((mon.e.vy > 0 && vy <= 0) || mon.e.prepara > 0 || mon.e.puja) salta = 0;
  quieta = !t.dir && !t.salta && mon.e.terra && mon.quiet() ? quieta + 1 : 0;
  if (quieta === 60 && !guio) $('avis').hidden = !atrapada(sales[num], mon.copia());
  if (mon.e.mal) mal = 0.6;
  if (mon.e.fet) seguent();
}

let abans = performance.now(), deute = 0;
function volta(ara: number): void {
  requestAnimationFrame(volta);
  if (aturat) return;
  const dt = Math.min(0.1, (ara - abans) / 1000); abans = ara; deute += dt;
  while (deute >= DT) { pas(); deute -= DT; }
  $('enrere').style.opacity = tornant || (premut.has('enr') && !canviant) ? '1' : '0';
  vista.pinta(mon, dt);
}
await vista.prepara();
await obre(num);
$('carrega').hidden = true;
requestAnimationFrame(volta);
Object.assign(window, { joc: { get e() { return mon.e; }, get sala() { return num + 1; }, get mon() { return mon; }, vista,
  fes(n: number, t: Partial<Entrada> = {}) { aturat = true; for (let i = 0; i < n; i++) { prova = { dir: 0, salta: false, usa: false, ...t }; pas(); vista.pinta(mon, DT); } prova = null; } } });   // per a les proves
