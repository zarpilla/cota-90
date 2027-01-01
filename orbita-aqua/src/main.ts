/**
 * La portada, tecles, anar enrere i avisos. `?tram=3`, per començar per un puzle sense passar per la portada. Les tecles i els botons tàctils
 * són els comuns amb la 90 (../src/control.ts): fletxes o WASD, Espai, E o Enter, Tab (l'altra), Z, R, M; a més, V (el mapa) i Esc.
 * Es desa el tram on s'és i el més llunyà on s'ha arribat (Continua i Sales).
 * Anar enrere (Z): es desa abans de cada cosa que no es desfà caminant i, si no, cada cop que és a un lloc nou. R: torna a començar el tram.
 */
import { AVALL, Mon, type Dades, type Entrada, type Estat, type Qui } from './mon.ts';
import { DURA } from './aixeta.ts';
import { Vista } from './vista.ts';
import { So, TECLES, accioDe, botoTactil, hiHaNova, llegint, mouMenu, posaHistoria, preparaMobil, recarrega, statsFeta, statsJoc, statsJuga, statsSala, tactil, veDeRecarrega, versioJoc, vigila, type Accio } from '@resclosa/comu.ts';
import { comodins, nComodins, ofereix } from '@resclosa/comodi.ts';
import { Mesura } from '@resclosa/mesura.ts';
import { Qualitat } from '@resclosa/qualitat.ts';
import { Vigila } from '@resclosa/vigila.ts';
import { tauleta } from '@resclosa/pantalla.ts';
import { DT } from './cerca.ts';
import { demostra, type Pas } from './demostra.ts';
import { fesPla } from './estacio/pla.ts';
import { ALTRE, IDIOMA, T as TX, canviaIdioma, omple, posaText, posaTextos, tramEn } from './text.ts';

const $ = (id: string) => document.getElementById(id)!, par = new URLSearchParams(location.search), NOM = (q: 'vet' | 'iri') => (q === 'iri' ? 'Iri' : 'Vet');
const PROTO = par.has('prototip'), fitxers = (PROTO ? import.meta.glob('../trams/prototip/*.json', { eager: true, import: 'default' }) : import.meta.glob('../trams/*.json', { eager: true, import: 'default' })) as Record<string, Dades>;
posaTextos(); posaHistoria('orbital-aqua', IDIOMA); statsJoc('orbital-aqua'); versioJoc('orbital-aqua');      // (les estadístiques i l'avís de versió nova, comuns amb la 90)
const IDS = Object.keys(fitxers).sort((a, b) => a.localeCompare(b)).map((f) => f.replace(/^.*\/|\.json$/g, ''));      // (el nom del fitxer de cada tram: no canvia si se n'hi afegeixen)
const m = new Mon(Object.entries(fitxers).sort(([a], [b]) => a.localeCompare(b)).map(([f, d]) => tramEn(f.replace(/^.*\/|\.json$/g, ''), d))), so = new So('orbita.so', () => posaSo(), ['pas_pedra_0', 'pas_pedra_1', 'pas_pedra_2', 'pas_pedra_3', 'salt', 'enfila', 'terra', 'terra_fort', 'palanca', 'gir', 'cop_metall', 'cop_pedra', 'surt', 'xap', 'reixa', 'canvi', 'enrere_bucle', 'aigua_bucle', 'arrossega_metall_bucle', 'espurna', 'vapor', 'brunzit']), vista = new Vista(), PUZLES = m.trams.filter((T) => T.num).length;
/** La qualitat del dibuix, com a la 90: comença per dalt i, si el joc va lent, es baixa un graó en canviar de sala. */
const qualitat = new Qualitat('orbita.qualitat', tauleta() ? 2 : 4, (g) => vista.qualitat(g)); let provat: string | null = null;      // (provat: el graó que mira ara `?fps`)
type Desat = { e: Estat; cami: number };
let enPortada = true, enrere: Desat[] = [], inici!: Desat, estable!: Desat, acabat = false, rellotge = 0, ultim = { x: 0, y: 0, t: 0 }, vist = -1; const cami: { x: number; y: number }[] = [];
const desat = (): Desat => ({ e: m.copia(), cami: cami.length });
function desa(d: Desat): void { if (enrere[enrere.length - 1] === d) return; enrere.push(d); if (enrere.length > 400) enrere.shift(); ultim = { x: d.e.jo.x, y: d.e.jo.y, t: rellotge }; }
function recupera(d: Desat): void { vigia.oblida(); sola = false; m.posa(d.e); cami.length = Math.min(cami.length, d.cami); estable = d; acabat = false; vista.mapa = false; avis(''); vista.posa(); ultim = { x: m.e.jo.x, y: m.e.jo.y, t: rellotge }; titol(); }
/** Ha caigut o l'han tocada: es fa fosc un moment i torna on era. */
function torna(ms: number): void { const vel = $('vel').style; setTimeout(() => { if (m.fora()) vel.opacity = '1'; }, ms - 300); setTimeout(() => { if (m.fora()) recupera(estable); vel.opacity = ''; }, ms); }
function desfes(): void { partida.enreres++; enrereFins = rellotge + 0.3;      // (la vora blava i el so, com a la 90: un moment a cada pas, i seguit si es manté la Z)
  const d = enrere.pop(), hi = d && d.e.t === m.e.t; if (!hi) ajudada = false; recupera(hi ? d : inici); }
function tornaTram(): void { if (acabat) obre(0); else { agafa(); ajudada = false; enrere = []; recupera(inici); } }
function obre(i: number): void { qualitat.decideix(); vigia.oblida(); calla(); guio = null; sola = false; ajudada = false; $('mostrada').hidden = true; $('fi').hidden = true; vista.mapa = false; vista.aixeta?.para(); m.comenca(i); guarda(); enrere = []; cami.length = 0; inici = estable = desat(); vist = -1; acabat = false; avis(''); vista.posa(); vista.sala = 3.5; titol(); }

let fraseT = 0, pistaDe = -1, enrereFins = 0;
function frase(t: string, qui = m.e.jo.qui): void { const e = $('frase'), b = document.createElement('b'); b.textContent = NOM(qui); b.className = qui; e.replaceChildren(b, ' ' + t);      // (el color del nom, comú amb la 90)
  e.classList.add('si'); document.body.classList.add('parlen'); clearTimeout(fraseT); fraseT = window.setTimeout(() => { e.classList.remove('si'); document.body.classList.remove('parlen'); }, 4500); }      // (mentre parlen, la barra d'ajuda s'amaga, com a la 90)
/** Les frases d'un tram, una darrere l'altra. `segueix`: si la conversa del passadís encara dura, primer s'acaba. */
let dir: [string, Qui | undefined][] = [], dirT = 0;
function parlen(f: [string, Qui | undefined][], segueix: boolean): void { const sona = dirT > 0; dir = segueix && sona ? [...dir, ...f] : f; if (!(segueix && sona)) { clearTimeout(dirT); seguent(); } }
function seguent(): void { const f = dir.shift(); if (!f || enPortada) { dir = []; dirT = 0; return; } frase(...f); dirT = window.setTimeout(seguent, 1500 + f[0].length * 45); }
function calla(): void { clearTimeout(dirT); dirT = 0; dir = []; }
function avis(t: string): void { const a = $('avis'); if (!t && vigia.perduda) posaText(a, tactil ? TX.perduda_dit : TX.perduda_tecla); else a.textContent = t; a.classList.toggle('si', !!t || vigia.perduda); }      // (si la sala ja no té solució, ho torna a dir quan s'acaba l'altre avís)
const vigia = new Vigila<{ e: Estat }>(() => { const f = new Worker(new URL('./sortida.ts', import.meta.url), { type: 'module' }); f.postMessage({ dades: m.trams.map((T) => T.d) }); return f; }, () => { if (!enPortada && !acabat) avis(''); });
function titol(): void { const T = m.trams[m.e.t]; if (pistaDe !== m.e.t) { pistaDe = m.e.t; posaPistes(); } $('nom').textContent = T.num ? `${omple(TX.tram, { n: T.num, m: PUZLES })} · ${T.d.nom}` : T.d.nom; if (!enPortada && vist < m.e.t) { vist = m.e.t; const abans = m.trams[m.e.t - 1]; if (T.d.frases?.length) parlen(T.d.frases.map((t, i) => [t, T.d.diuen?.[i] ?? T.d.parla]), !!T.num && !!abans && !abans.num); } so.posaMusica(T.d.musica); so.espai(enPortada ? null : ressona(T)); }
/** Com ressona un tram: com més gran, més estona; els pous, llargs i metàl·lics; a dins del dipòsit, gran i apagat; a fora, gens. */
function ressona(T: (typeof m.trams)[number]): [number, number, number] | null { return T.d.fora ? null : T.pes < 1 ? [3.2, 1500, 0.5] : T.W <= 6 ? [2.2, 6000, 0.45] : [Math.round(Math.min(2.2, 0.35 + Math.sqrt(T.W * T.H) * 0.07) * 10) / 10, 4200, 0.36]; }

const premudes = new Set<Accio>(); let salta = false, usa = false, canvia = false;
/** Una acció comuna (de tecla o de botó tàctil). Les fletxes es mantenen premudes; la resta, un cop. Z es pot mantenir (es va repetint). */
function prem(a: Accio, repeteix = false): void {
  if (enEscena()) { if (!repeteix && a !== 'so') { acabaEscena(); return; } if (a !== 'so') return; }
  if (!$('mostrada').hidden && a !== 'so') return;
  if (a === 'esq' || a === 'dre' || a === 'amunt' || a === 'avall') {
    if (guio && !repeteix) agafa(); premudes.add(a);
    if (!repeteix && !enPortada && !guio && m.saltaAmunt(a === 'dre' ? 1 : a === 'esq' ? -1 : 0, a === 'amunt' ? 1 : a === 'avall' ? -1 : 0)) salta = true;      // (la fletxa que per a ella és amunt també fa saltar, com a la 90)
    return;
  }
  if (a === 'so') { if (!repeteix) { so.alterna(); posaSo(); } return; }
  if (enPortada) return;
  if (guio) { if (repeteix) return; agafa(); if (a !== 'enr' && a !== 'torna') return; }      // (la tecla que atura la demostració no fa saltar ni tocar res)
  if (a === 'enr') desfes(); else if (repeteix) return; else if (a === 'salt') salta = true; else if (a === 'usa') usa = true; else if (a === 'canvia') canvia = true; else if (a === 'torna') tornaTram();
}
addEventListener('keydown', (ev) => {
  so.desperta();
  if (enPortada) { if (ev.code === 'Escape' && !$('sales').hidden) tancaSales(); else if (ev.code === 'KeyM' && !ev.repeat) prem('so'); else mouMenu(ev, $(!$('sales').hidden ? 'sales' : 'menu')); return; }
  if (ev.code === 'Escape') { if (enEscena()) acabaEscena(); else surt(); return; }
  if (!$('mostrada').hidden) { if (accioDe(ev) !== 'so' && mouMenu(ev, $('mostrada'))) return; }
  if (!$('fi').hidden) { if (accioDe(ev) !== 'so' && mouMenu(ev, $('fi'))) return; }      // (al final: les fletxes van pels botons)
  if (ev.target instanceof HTMLButtonElement && (ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space')) return;      // (un botó enfocat: és per al botó)
  const a = accioDe(ev); if (a) { ev.preventDefault(); prem(a, ev.repeat); return; }
  if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.code === 'KeyV' && !guio && $('mostrada').hidden) { if (vista.mapa) vista.mapa = false; else if (vista.salaFixa || !vista.salaGran()) { vista.salaFixa = false; vista.mapa = true; } else vista.salaFixa = true; }      // (V: la sala sencera, si no hi cap; després, l'estació; i torna)
  else if (import.meta.env.DEV && ev.code === 'KeyN') obre(Math.min(m.trams.length - 1, m.e.t + 1)); else if (import.meta.env.DEV && ev.code === 'KeyP') obre(Math.max(0, m.e.t - 1));      // (només per provar)
});
addEventListener('keyup', (ev) => { const a = TECLES[ev.code]; if (a) premudes.delete(a); }); addEventListener('blur', () => premudes.clear()); posaSo();
addEventListener('contextmenu', (ev) => ev.preventDefault()); addEventListener('pointerdown', () => { so.desperta(); if (enEscena() && vista.aixeta!.t > 1) acabaEscena(); }); document.addEventListener('visibilitychange', () => so.dorm(document.hidden));      // (com a la 90)
// els botons tàctils (només es veuen amb el dit): els mateixos que a la 90, amb ↑ i ↓ per les parets
for (const [id, a] of [['t-esq', 'esq'], ['t-dre', 'dre'], ['t-amunt', 'amunt'], ['t-avall', 'avall'], ['t-salt', 'salt'], ['t-usa', 'usa'], ['t-canvia', 'canvia']] as const) botoTactil($(id), () => { so.desperta(); prem(a); }, () => premudes.delete(a));
preparaMobil();
function direccio(): { dx: number; dy: number } { const n = (k: Accio) => (premudes.has(k) ? 1 : 0); return { dx: n('dre') - n('esq'), dy: n('amunt') - n('avall') }; }

function passa(): void {
  for (const f of m.fets.splice(0)) {
    vista.fet(f); if (['palanca', 'empeny', 'porta', 'despren', 'ascensor', 'aigua'].includes(f.que)) so.anima();      // (la sala es mou: el tema entra)
    if (f.que === 'canvia') { so.toca('canvi', 0.3); frase(TX.ara); vista.haCanviat(); } else if (f.que === 'espera') { if (!guio && m.potAnarSola()) sola = true; else if (!sola) { const a = m.e.altra; if (a) avis(TX.espera[a.qui]); setTimeout(() => avis(''), 2200); } } else if (f.que === 'penja') so.toca('enfila', 0.45); else if (f.que === 'fusible') { desa(estable); so.toca('palanca', 0.7); }
    else if (f.que === 'palanca') { desa(estable); so.toca('palanca'); so.gira(); } else if (f.que === 'salt') so.toca('salt', 0.6); else if (f.que === 'terra') so.varia('terra', Math.min(0.8, 0.2 + f.f * 0.06)); else if (f.que === 'terraFort') so.toca('terra_fort', 0.8); else if (f.que === 'enfila') so.toca('enfila', 0.6); else if (f.que === 'xap') so.toca('xap', 0.7);
    else if (f.que === 'aigua') { so.toca('xap'); so.toca('terra_fort', 0.7); } else if (f.que === 'cop') so.varia('cop_metall', Math.min(0.9, 0.2 + f.f * 0.05)); else if (f.que === 'despren') { desa(estable); so.toca('cop_metall', 0.5); } else if (f.que === 'porta') so.toca('reixa', 0.7); else if (f.que === 'ascensor') so.toca('reixa', 0.5); else if (f.que === 'tub') { so.toca('surt', 0.7); so.toca('cop_metall', 0.3); }
    else if (f.que === 'tram') { qualitat.decideix(); sola = false; const mostrat = !!guio; guio = null; vista.sala = 3.5; so.toca('reixa', 0.4); enrere = []; inici = estable = desat(); titol(); feta(m.e.t - 1); ajudada = false; entra(m.e.t); guarda(); if (mostrat) mostrada(); else if (hiHaNova() && !PROTO) { recarrega(true); return; } }      // (versió nova: es recarrega aquí, entre sala i sala, i continua on era)
    else if (f.que === 'caixa') { avis(TX.caixa); torna(2200); }      // (la caixa li acaba de caure al cap: que es vegi)
    else if (f.que === 'raig') { so.toca('cop_metall', 0.9); avis(TX.raig); torna(1300); }
    else if (f.que === 'fora') { avis(TX.fora); torna(1300); }
    else if (f.que === 'fi' && !acabat) { if (guio) agafa(); feta(m.e.t); guarda(); acabat = true; so.toca('surt'); if (vista.aixeta) { avis(''); vista.aixeta.comenca(); so.anima(); } else { vista.mapa = true; acaba(); } }
    else if (f.que === 'roda') { if (f.f) { so.toca('reixa', 0.8); so.anima(); frase(TX.roda_juntes); } else { so.toca('cop_metall', 0.5); if (m.e.altra?.roda === undefined) { vista.aixeta?.sacseja(); frase(TX.roda_sola); } } }
  }
}

/** L'escena del final (src/aixeta.ts): mentre dura, qualsevol tecla o toc la salta. En acabar, tota l'estació i els crèdits. */
const enEscena = (): boolean => acabat && !!vista.aixeta && vista.aixeta.t >= 0 && $('fi').hidden;
function acabaEscena(): void { vista.mapa = true; acaba(); }
vista.sona = (q) => { if (q === 'encalla') { so.toca('cop_metall', 0.5, 10, 0.7); so.toca('reixa', 0.25, 10, 1.5); } else if (q === 'encalla_fluix') so.toca('cop_metall', 0.14, 10, 0.8); else if (q === 'espurna' || q === 'vapor' || q === 'brunzit') so.toca(q, q === 'espurna' ? 0.16 : 0.12); else if (q === 'gota') so.toca('xap', 0.6, 10, 0.7); else so.toca('xap', 0.22, 10, 0.9 + Math.random() * 0.3); };
/** El que fa qui juga. Si l'altra va sola cap a la porta, la de la porta l'espera; una tecla que no hi vagi ho atura. */
function entrada(): Entrada {
  const d = direccio(), [cx, cy] = m.trams[m.e.t].cap, ve = sola && !salta && !usa && !canvia && d.dx * cx + d.dy * cy >= 0 && !(d.dx * cy) && !(d.dy * cx) ? m.vaSola() : null; sola = !!ve; return ve ?? { ...d, salta, usa, canvia };
}
const PAS = 1 / 120; let resta = 0, calma = 0;
function juga(dt: number): void {
  rellotge += dt; resta += dt; if (!enPortada && !acabat) partida.segons += dt; document.body.classList.toggle('dues', !!m.e.altra);      // (dues: surt el botó de canviar)
  while (resta >= PAS) { if (guio) { if (resta < DT) break; resta -= DT; if (!vista.mapa) mostra(); continue; }
    resta -= PAS; if (acabat || !$('mostrada').hidden || vista.mapa || enPortada) { salta = usa = canvia = false; m.pas(PAS, { dx: 0, dy: 0, salta: false, usa: false }); if (acabat) m.fets.length = 0; } else { m.pas(PAS, entrada()); salta = usa = canvia = false; } passa(); }
  const j = m.e.jo, quiets = m.quiet() && (j.manera === 'terra' || j.manera === 'neda' || j.manera === 'flota' || j.manera === 'escala' || j.manera === 'penja'); calma = quiets ? calma + dt : 0;
  if (calma > 0.15 && Math.hypot(j.x - estable.e.jo.x, j.y - estable.e.jo.y) > 0.25) { const abans = estable; estable = desat(); if (JSON.stringify(abans.e.blocs.map((b) => b.c)) !== JSON.stringify(estable.e.blocs.map((b) => b.c)) || abans.e.jo.qui !== estable.e.jo.qui) desa(abans); else if (Math.hypot(j.x - ultim.x, j.y - ultim.y) > 2.2) desa(estable); }
  document.body.classList.toggle('escena', enEscena()); const c = cami[cami.length - 1]; if (!acabat && j.manera !== 'fora' && (!c || Math.hypot(c.x - j.x, c.y - j.y) > 0.33)) cami.push({ x: j.x, y: j.y });
  const emp = m.e.blocs.find((b) => b.emp && b.vp > 0.1); so.dura('arrossega_metall_bucle', emp ? 0.18 + emp.vp * 0.12 : 0, emp ? 0.75 + emp.vp * 0.18 : 1); const tornant = rellotge < enrereFins; $('enrere').style.opacity = tornant ? '1' : '0'; so.passa(dt, tornant);      // (com a Cota 90)
  so.dura('aigua_bucle', m.cossos().some((q) => q.manera === 'neda') ? 0.3 : m.e.aigua.some((a) => Math.abs(a.v) > 1) ? 0.9 : enEscena() ? 0.35 : 0);
  const t = acabat || vista.mapa || j.manera === 'aire' ? '' : m.endollAMa() >= 0 ? (j.fus ? TX.pista_posa : TX.pista_treu) : m.rodaAMa() ? (j.roda === undefined ? TX.pista_roda : '') : m.aMa() ? TX.pista : ''; if ($('ma').textContent !== t) { $('ma').textContent = t; $('ma').classList.toggle('si', !!t); }
  if (enEscena() && vista.aixeta!.t > DURA) acabaEscena(); if (!acabat && m.e.roda) so.dura('arrossega_metall_bucle', 0.35, 0.6);
  vigilaSortida();
  vista.frame(dt, cami);
}

// --- «Així, la sala ja no té solució»: ho mira un altre fil (src/sortida.ts) cada cop que canvia alguna cosa, com a la 90 (../src/vigila.ts) ---
/** Cada fotograma que tot és quiet: les caixes, la gravetat, els fusibles, l'aigua, les portes i a quina alçada són elles; i, a part, on són. */
function vigilaSortida(): void {
  if (calma < 0.1 || acabat || guio || vista.mapa || enPortada || !m.trams[m.e.t].num || m.trams[m.e.t].roda) return;
  const e = m.e, t = e.t, r = Math.round, qui = [e.jo, ...(e.altra && !e.altra.amb ? [e.altra] : [])];
  const alt = (j: Estat['jo']) => { const g = j.g ?? e.g[t]; return g < 0 || (j.manera !== 'terra' && j.manera !== 'penja') ? '' : r(AVALL[g][0] ? j.x : j.y); };
  const coses = [t, e.g[t], e.blocs.filter((b) => b.t === t).map((b) => b.c).join(';'), e.fusibles.map(Number).join(''), e.fora, e.portes[t], e.asc[t].fet, e.aigua[t]?.r.map(r), qui.map((j) => `${j.fus ? 'f' : ''}${j.g ?? ''}:${alt(j)}`)].join('|');
  vigia.mira(coses, e.jo.qui + qui.map((j) => `${r(j.x * 2)},${r(j.y * 2)}`).join(), calma >= 1 && Math.hypot(e.jo.vt, e.jo.vn) < 0.05, () => { const c = m.copia(); if (c.jo.manera === 'terra') c.jo.vt = 0; return { e: c }; });      // (si camina, com si s'aturés aquí)
}

// --- El final i les pistes, com a la 90 ---
const compta = (f: string[], n: number) => (n === 1 ? f[0] : f[1]).replace('{n}', String(n));
/** La pantalla del final, damunt de tota l'estació: el temps, els enreres, on s'ha arribat i els crèdits. Mentre l'estació no és sencera, «Fins aquí, de moment». */
function acaba(): void {
  const F = TX.final, min = compta(F.minuts, Math.max(1, Math.round(partida.segons / 60))), e = partida.enreres, sencer = PUZLES >= 91 && !PROTO;
  $('fi-titol').textContent = sencer ? F.titol : F.prou; $('fi-text').textContent = `${min}${e ? ` · ${compta(F.enreres, e)}` : ''}\n\n${sencer ? '' : omple(PROTO ? TX.fi_prototip : TX.fi, { n: PUZLES }) + '\n\n'}${F.credits}`;
  $('fi').hidden = false; $('b-fi').focus({ preventScroll: true });
}
$('b-fi').onclick = () => surt();
let pista = -1;
/** Les pistes de la sala (`pistes` del tram): cada toc, la següent; després de l'última, s'amaguen. Sense pistes, el botó no es veu. */
function mostraPista(): void { const ps = m.trams[m.e.t].d.pistes; if (ps?.length && pista === ps.length && !PROTO && !partida.fetes.includes(IDS[m.e.t])) { ofereix($('pista'), partida.vistes.includes(IDS[m.e.t]), queden(), TX.comodi, () => void ensenya()); $('b-pista').ariaExpanded = 'true'; return; }      // (després de l'última, el comodí)
  const p = ps?.[pista]; if (!p) pista = -1; $('pista').hidden = !p; $('pista').textContent = p ?? ''; $('b-pista').ariaExpanded = String(!!p); }
function posaPistes(): void { pista = -1; mostraPista(); $('b-pista').classList.toggle('cap', !m.trams[m.e.t].d.pistes?.length); }
$('b-pista').onclick = () => { so.desperta(); $('b-pista').blur(); if (enPortada || guio) return; if (pista < 0 && !partida.fetes.includes(IDS[m.e.t])) statsSala(IDS[m.e.t], 1); pista++; mostraPista(); };

// --- El comodí, com a la 90 (../src/comodi.ts): després de l'última pista, la sala es fa sola ---
let sola = false;      // (l'altra va sola cap a la porta)
let guio: Pas[] | null = null, ajudada = false, atura = 0;      // (les tecles que queden; s'ha ensenyat des que ha començat la sala; passos que falten per moure's)
const queden = () => comodins(partida.fetes.length, partida.vistes.length);
/** Comprova que la solució desada encara val i, si val, gasta el comodí, torna a començar la sala i la fa. */
async function ensenya(): Promise<void> {
  const t = m.e.t, id = IDS[t]; let es: Pas[] | null = null;
  try { const c = ((await import('../eines/solucions.json')).default as unknown as Record<string, { cami: string[] }>)[id + '.json']?.cami; if (c) es = demostra(m.trams.map((T) => T.d), t, c); } catch { /* (sense connexió) */ }
  if (m.e.t !== t || enPortada || acabat) return;
  if (!es) { $('pista').textContent = TX.comodi.error; return; }
  if (!partida.vistes.includes(id)) { partida.vistes.push(id); statsSala(id, 2); }
  vista.mapa = false; obre(t); guio = es; ajudada = true; atura = 40; resta = 0; pista = -1; $('pista').textContent = tactil ? TX.comodi.mira_dit : TX.comodi.mira_tecla; $('pista').hidden = false;
}
/** Un pas de la demostració. Aturades, el món no corre: la solució hi quadra igual. */
function mostra(): void {
  if (atura > 0) { atura--; return; }
  const p = guio![0]; if (!p) { agafa(); return; }
  if (p.pausa) { p.pausa = false; atura = 24; return; }
  guio!.shift(); m.pas(DT, p); passa();
}
/** Deixa d'ensenyar-ho: des d'aquí, es continua jugant. */
function agafa(): void { if (!guio) return; guio = null; salta = usa = canvia = false; pista = -1; mostraPista(); }
/** Ja són a la sala següent: tornar a fer aquesta, o seguir. */
let vistaDe = 0;
function mostrada(): void { vistaDe = m.e.t - 1; premudes.clear(); $('mostrada').hidden = false; $('b-jo').focus({ preventScroll: true }); }
$('b-jo').onclick = () => { $('b-jo').blur(); obre(vistaDe); }; $('b-segueix').onclick = () => { $('b-segueix').blur(); $('mostrada').hidden = true; vista.sala = 3.5; vist = m.e.t - 1; titol(); };

// --- La portada: Continua, Torna a començar, Sales i So ---
const CLAU = PROTO ? 'orbita.prototip' : 'orbita.desat';
/** El que es recorda d'una visita a l'altra, com a la 90: on és (t) i on ha arribat (lluny), les sales fetes (pel nom del fitxer) i, de tota la partida, el temps i els enreres. */
type Partida = { t: number; lluny: number; fetes: string[]; /** Les sales que només s'han vist fer (comodins gastats). */ vistes: string[]; segons: number; enreres: number };
function llegeix(): Partida { const lim = (n: unknown) => Math.min(m.trams.length - 1, Math.max(0, Number(n) | 0)); const noms = (q: unknown): string[] => (Array.isArray(q) ? q.filter((f: unknown) => typeof f === 'string') : []); try { const d = JSON.parse(localStorage.getItem(CLAU) ?? '{}'); return { t: lim(d.t), lluny: lim(d.lluny), fetes: noms(d.fetes), vistes: noms(d.vistes), segons: Number(d.segons) || 0, enreres: Number(d.enreres) | 0 }; } catch { return { t: 0, lluny: 0, fetes: [], vistes: [], segons: 0, enreres: 0 }; } }
const partida = llegeix();
function guarda(): void { if (enPortada) return; partida.t = m.e.t; partida.lluny = Math.max(partida.lluny, m.e.t); try { localStorage.setItem(CLAU, JSON.stringify({ ...partida, segons: Math.round(partida.segons) })); } catch { /* (sense desar) */ } }
/** S'entra a una sala (un puzle) que encara no s'ha fet: per al panell. */
function entra(i: number): void { if (m.trams[i]?.num && !partida.fetes.includes(IDS[i])) statsSala(IDS[i], 0); }
/** Una sala (un puzle) feta: la primera vegada, es desa i es diu al panell. */
function feta(i: number): void { if (!m.trams[i]?.num || ajudada || partida.fetes.includes(IDS[i])) return; partida.fetes.push(IDS[i]); partida.vistes = partida.vistes.filter((v) => v !== IDS[i]); statsFeta(IDS[i]); }
addEventListener('pagehide', guarda); document.addEventListener('visibilitychange', () => { if (document.hidden) guarda(); });
/** El número de sala d'un tram: el d'un pas és el de la sala d'abans. */
const sala = (i: number): number => { for (let k = i; k >= 0; k--) if (m.trams[k].num) return m.trams[k].num; return 1; };
function posaSo(): void { const t = so.apagat ? TX.menu.so_no : TX.menu.so_si; $('m-so').textContent = t; $('b-so').classList.toggle('no', so.apagat); $('b-so').ariaLabel = t; posaText($('b-so').querySelector('span')!, t); }
/** Cap a la portada, com a la 90: un so i fos a negre. */
const fosc = (si: boolean) => { $('vel').style.opacity = si ? '1' : '0'; return new Promise<void>((ok) => setTimeout(ok, si ? 420 : 0)); };
let sortint = false;
function surt(): void { if (sortint) return; sortint = true; so.toca('canvi', 0.3); void fosc(true).then(() => { mostraPortada(); void fosc(false); sortint = false; }); }
function mostraPortada(): void {
  $('fi').hidden = true; enPortada = true; vista.portada = true; obre(0); document.body.classList.remove('joc'); $('portada').classList.add('hi');
  const d = llegeix(), b = $('m-continua'); b.hidden = d.t <= 0; b.replaceChildren(TX.menu.continua + ' '); const sm = document.createElement('small'); sm.textContent = omple(TX.menu.continua_sala, { n: sala(d.t) }); b.append(sm); $('m-nova').textContent = d.t > 0 ? TX.menu.de_nou : TX.menu.comenca; posaSo();
  $(d.t > 0 ? 'm-continua' : 'm-nova').focus({ preventScroll: true });
}
function comenca(i: number): void { statsJuga(partida.fetes.length === 0); $('sales').hidden = true; $('portada').classList.remove('hi'); document.body.classList.add('joc'); enPortada = false; vista.portada = false; (document.activeElement as HTMLElement | null)?.blur(); so.desperta(); obre(i); entra(i); }
const PLA = PROTO ? null : fesPla();
function obreSales(): void {
  // com a la 90: per capítols, i «feta» a sota de les que s'han fet. S'hi pot anar fins on s'ha arribat.
  $('s-comodins').textContent = nComodins(TX.comodi.queden, queden()); const l = $('s-llista'); l.replaceChildren(); let ol: HTMLOListElement | null = null, cap = -1;
  m.trams.forEach((T, i) => { if (!T.num) return;
    const c = PLA ? PLA.capitols.findIndex((q) => T.num >= q.de && T.num <= q.a) : -1; if (!ol || c !== cap) { cap = c; if (c >= 0) { const h = document.createElement('h3'); h.textContent = TX.sales.capitols[c] ?? ''; l.append(h); } ol = document.createElement('ol'); l.append(ol); }
    const li = document.createElement('li'), b = document.createElement('button'), obert = i <= partida.lluny, feta = partida.fetes.includes(IDS[i]); const vista1 = !feta && partida.vistes.includes(IDS[i]); li.className = !obert ? 'tancada' : feta ? 'feta' : vista1 ? 'vista' : '';
    const nb = document.createElement('b'), nm = document.createElement('span'), s = document.createElement('small'); nb.textContent = String(T.num); nm.textContent = obert ? T.d.nom : '· · ·'; s.textContent = feta ? TX.sales.feta.replace(/^ · /, '') : vista1 ? TX.sales.vista.replace(/^ · /, '') : '';
    b.append(nb, nm, s); if (!obert) b.title = TX.sales.tancada; b.disabled = !obert; b.onclick = () => comenca(i); li.append(b); ol.append(li); });
  $('sales').hidden = false; ($('s-llista').querySelector('button:not([disabled])') as HTMLButtonElement | null)?.focus();
}
function tancaSales(): void { $('sales').hidden = true; $('m-sales').focus(); }
$('m-continua').onclick = () => comenca(llegeix().t); $('m-nova').onclick = () => { if (llegeix().t > 0) Object.assign(partida, { fetes: [], vistes: [], segons: 0, enreres: 0 }); comenca(0); };      /* (de nou: la partida torna a començar) */ $('m-sales').onclick = obreSales; $('s-tanca').onclick = tancaSales; $('m-so').onclick = () => { so.desperta(); so.alterna(); posaSo(); };
// la botonera de dalt, com a Cota 90
const boto = (id: string, f: () => void) => { $(id).onclick = () => { so.desperta(); $(id).blur(); if (!enPortada) f(); }; };
boto('b-so', () => { so.alterna(); posaSo(); }); boto('b-enrere', desfes); boto('b-torna', tornaTram); boto('b-surt', surt);
$('m-idioma').textContent = ALTRE.nom; $('m-idioma').lang = ALTRE.id; $('m-idioma').onclick = canviaIdioma;

let abans = performance.now();
function bucle(t: number): void { const real = (t - abans) / 1000, t0 = performance.now(); abans = t; if (!enPortada && !vista.mapa && !acabat && !provat) qualitat.mesura(real); juga(Math.max(0, Math.min(0.05, real))); if (mesura) { const tot = performance.now() - t0; mesura.pren(real * 1000, tot - vista.trigat, vista.trigat); } requestAnimationFrame(bucle); }
const mesura = par.has('fps') ? new Mesura(() => ({ lloc: enPortada ? 'portada' : m.trams[m.e.t].num ? `sala ${m.trams[m.e.t].num}` : `pas ${IDS[m.e.t]}`, grao: provat ?? String(qualitat.ara), ...vista.cost() }), (nom, g) => { provat = nom; if (g) vista.qualitat(g); else qualitat.posa(); }) : null;      // (`?fps`, com a la 90)
await document.fonts.load('400 40px "Saira Stencil One"'); await document.fonts.load('700 20px "Pixelify Sans"'); await document.fonts.load('700 20px "Saira Condensed"');
vista.trepitja = (k) => { const j = m.e.jo; if (j.manera !== 'terra') return; so.pas('pedra', k, 10); if (k < 0.7) vista.polseguera(j.x, j.y, 0, 0.1); };      // (i una mica de pols a cada pas, com a la 90)      // (els passos de la 90: els de ferro sonaven malament)
await vista.carrega(m, PLA); qualitat.posa(); $('carrega').hidden = true; if (par.has('tram')) comenca(Math.max(0, m.trams.findIndex((T) => T.num === Number(par.get('tram'))))); else if (!PROTO && veDeRecarrega()) comenca(partida.t); else { mostraPortada(); vista.deCop = true; } requestAnimationFrame(bucle);
vigila(() => { if (enPortada && $('sales').hidden && !llegint()) recarrega(); });      // (versió nova: a la portada, es recarrega de seguida; jugant, en passar de sala)
if (import.meta.env.DEV) (window as unknown as { joc: unknown }).joc = { m, vista, premudes, obre, cami, juga, get guio() { return guio; }, usa: () => (usa = true), comenca, mostraPortada };
