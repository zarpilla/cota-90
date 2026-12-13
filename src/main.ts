import { atrapada } from './cerca.ts';
import { DT, Mon, type Entrada, type Estat, type Sala } from './sim.ts';
import { Vista } from './vista.ts';
import { So } from './so.ts';
import { MATERIALS, type Cos } from './sim.ts';

const llegides = Object.entries(import.meta.glob<Sala>('../sales/*.json', { eager: true, import: 'default' })).sort(([a], [b]) => a.localeCompare(b));
const sales = llegides.map(([, s]) => s), fitxers = llegides.map(([f]) => f.split('/').pop()!);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const vista = new Vista($<HTMLCanvasElement>('c'));
const so = new So();
const params = new URLSearchParams(location.search);

const QUI = { iri: 'Iri', vet: 'Vet', 'iri+vet': 'Iri i Vet', 'vet+iri': 'Vet i Iri' };
let num = Math.min(sales.length, Math.max(1, Number(params.get('sala')) || 1)) - 1;
let mon = new Mon(sales[num]);
let passat: { e: Estat; segur: boolean }[] = [];      // una foto cada dècima de segon, per anar enrere
let passos = 0, canviant = false, mal = 0, tornant = false, espera = false, pista = -1;
vista.sona = (nom, x) => so.toca(nom, nom === 'espurna' ? 0.16 : 0.12, x);
let enreres = 0, inici = performance.now();
let quieta = 0;                                       // passos que fa que no es mou res: al cap d'un segon, mira si està atrapada
let guio: number[][] | null = null;                   // ?demo: el joc es juga sol amb la solució del comprovador

/** De què és el terra que trepitja. */
function sola(c: Cos): 'pedra' | 'fusta' | 'ferro' {
  if (c.sobre >= 0) { const m = mon.e.blocs[c.sobre].material; return m === 'fusta' ? 'fusta' : m === 'pedra' ? 'pedra' : 'ferro'; }
  return mon.tiles[mon.mon(Math.round(c.y) - 1, 1)]?.[Math.floor(c.x)] === '%' ? 'ferro' : 'pedra';
}
/** El que ha passat a la simulació: com se sent i què es mou al dibuix. */
function passa(s: string, quant = 0, bloc = -1): void {
  const e = mon.e, x = e.x;
  if (s === 'salt') so.toca('salt', 0.4, x);
  else if (s === 'enfila') so.toca('enfila', 0.45, x);
  else if (s === 'terra') { so.toca(quant > 1.15 ? 'terra_fort' : 'terra', Math.min(0.75, 0.2 + quant * 0.25), x); vista.polseguera(x, mon.mon(e.y, 0), Math.min(1, quant * 0.4), 0.2); if (quant > 1.6) vista.cop(0.3); }
  else if (s === 'cop') {
    const b = e.blocs[bloc], m = MATERIALS[b.material], n = mon.aigua(b.x + 0.5, b.y), f = Math.min(1, (quant * m.pes) / 12);
    if (n !== null && n > b.y + 0.2) so.toca('xap', 0.35 + f * 0.4, b.x); else { so.toca(b.material === 'fusta' ? 'cop_fusta' : b.material === 'pedra' ? 'cop_pedra' : 'cop_metall', 0.35 + f * 0.6, b.x); vista.polseguera(b.x + 0.5, mon.mon(b.y, 0), f, 0.5); vista.cop(0.2 + f * 0.6); }
  } else if (s === 'empeny') { so.anima(); vista.polseguera(x + e.cara * 0.3, mon.mon(e.y, 0), 0.1, 0.2); }
  else if (s === 'porta') { so.toca('reixa', 0.5, mon.reixes[0]?.x ?? x, 1, 0.5); vista.cop(0.5); }
  else if (s === 'canvi') { so.toca('canvi', 0.3, x); so.anima(); vista.haCanviat(); }
  else {
    const f = mon.comandaments.find((c) => Math.abs(c.x + 0.5 - x) < 1), p = f && mon.sala.peces[f.lletra];
    if (f) vista.haTocat(f.x, f.y); so.toca(s, 0.55, x); so.anima();
    if (p?.tipus === 'palanca' && p.gravetat) { so.toca('gravetat', 0.6); vista.cop(0.4); }
  }
}
/** Els sons que duren: caixes que s'arrosseguen, màquines i aigua. */
function sonsLlargs(): void {
  const e = mon.e, viu = !canviant && !tornant && !premut.has('enr');
  for (const m of ['fusta', 'pedra', 'metall']) { const b = e.blocs.find((q) => q.desti !== null && Math.abs(q.vx) > 0.1 && (q.material === m || (m === 'metall' && !['fusta', 'pedra'].includes(q.material)))); so.dura(`arrossega_${m}_bucle`, viu && b ? 0.18 + Math.abs(b.vx) * 0.12 : 0, b ? 0.75 + Math.abs(b.vx) * 0.18 : 1); }
  so.dura('motor_bucle', viu && e.blocs.some((b, i) => b.material === 'plat' && (Math.abs(b.vy) > 0.01 || mou[i] !== b.x * 100 + b.y)) ? 0.3 : 0); mou = e.blocs.map((b) => b.x * 100 + b.y);
  so.dura('aigua_bucle', viu && !mon.aiguaQuieta() ? 0.5 : 0);
}
let mou: number[] = [];

async function obre(n: number): Promise<void> {
  const amb = params.get('ambient') ?? sales[n].ambient;
  canviant = true; await vista.vesteix(amb); canviant = false;
  num = n; mon = new Mon(sales[n]); passat = []; passos = 0; mal = 0; tornant = false; pista = -1; quieta = 0;
  $('avis').hidden = true; $('pista').hidden = true; $('nom').textContent = `${n + 1} / ${sales.length} · ${sales[n].nom} · ${QUI[sales[n].qui]}`;
  vista.munta(mon, n); document.body.classList.toggle('dues', !!mon.e.altra);
  mon.succeeix = passa; so.posaMusica(amb);
  for (const c of mon.cossos()) {
    const p = vista.persones[c.qui]!, jo = () => mon.cossos().find((o) => o.qui === c.qui) ?? c;
    p.trepitja = (q) => { so.pas(sola(jo()), q, jo().x); if (q < 0.7) vista.polseguera(jo().x - jo().cara * 0.2, mon.mon(jo().y, 0), 0, 0.1); };
    p.sona = (g) => so.toca(g, 0.3, jo().x); p.calla = () => so.calla();
  }
  if (params.has('demo')) void import('../eines/solucions.json').then((s) => { guio = (s.default as unknown as Record<string, { entrades: number[][] }>)[fitxers[n]].entrades.slice(); });
}

// --- Entrada: teclat i dits ---
const premut = new Set<string>(); let salta = 0, usa = false, canvia = false;
const TECLES: Record<string, string> = { ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dre', KeyD: 'dre', Space: 'salt', ArrowUp: 'salt', KeyW: 'salt', KeyE: 'usa', Enter: 'usa', ArrowDown: 'usa', KeyS: 'usa', KeyQ: 'canvia', Tab: 'canvia', KeyZ: 'enr', Backspace: 'enr' };
addEventListener('pointerdown', () => so.desperta());
document.addEventListener('visibilitychange', () => so.dorm(document.hidden));
function silenci(): void { so.desperta(); $('b-so').textContent = so.alterna() ? 'So: no' : 'So: sí'; }
function prem(a: string): void {
  so.desperta();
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
  if (ev.code === 'KeyM' && !ev.ctrlKey && !ev.metaKey && !ev.repeat) silenci();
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
$('b-so').textContent = so.apagat ? 'So: no' : 'So: sí'; $('b-so').onclick = () => { silenci(); $('b-so').blur(); };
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
  if (mon.e.mal) { mal = 0.6; so.toca(mon.e.mal === 'vista' ? 'vista' : mon.e.mal === 'aigua' ? 'ofega' : 'terra_fort', 0.6, mon.e.x); }
  if (mon.e.fet) { so.toca('surt', 0.5, mon.e.x); seguent(); }
}

let abans = performance.now(), deute = 0;
function volta(ara: number): void {
  requestAnimationFrame(volta);
  if (aturat) return;
  const dt = Math.min(0.1, (ara - abans) / 1000); abans = ara; deute += dt;
  while (deute >= DT) { pas(); deute -= DT; }
  $('enrere').style.opacity = tornant || (premut.has('enr') && !canviant) ? '1' : '0';
  sonsLlargs(); so.passa(dt, tornant || (premut.has('enr') && !canviant));
  vista.pinta(mon, dt);
}
await vista.prepara();
await obre(num);
$('carrega').hidden = true;
requestAnimationFrame(volta);
Object.assign(window, { joc: { get e() { return mon.e; }, get sala() { return num + 1; }, get mon() { return mon; }, vista,
  fes(n: number, t: Partial<Entrada> = {}) { aturat = true; for (let i = 0; i < n; i++) { prova = { dir: 0, salta: false, usa: false, ...t }; pas(); vista.pinta(mon, DT); } prova = null; } } });   // per a les proves
