/**
 * La portada, tecles, anar enrere i avisos. `?qui=iri`, per jugar-la amb l'Iri; `?tram=3`, per començar per un puzle sense passar per la portada.
 * Es desa el tram on s'és i el més llunyà on s'ha arribat (Continua i Sales).
 * Anar enrere (Z): es desa abans de cada cosa que no es desfà caminant i, si no, cada cop que és a un lloc nou. R: torna a començar el tram.
 */
import { Mon, type Dades, type Estat } from './mon.ts';
import { Vista } from './vista.ts';
import { So } from '@resclosa/comu.ts';
import { fesPla } from './estacio/pla.ts';
import { ALTRE, T as TX, canviaIdioma, omple, posaText, posaTextos, tramEn } from './text.ts';

const $ = (id: string) => document.getElementById(id)!, par = new URLSearchParams(location.search), qui = par.get('qui') === 'iri' ? 'iri' : 'vet', NOM = qui === 'iri' ? 'Iri' : 'Vet';
const PROTO = par.has('prototip'), fitxers = (PROTO ? import.meta.glob('../trams/prototip/*.json', { eager: true, import: 'default' }) : import.meta.glob('../trams/*.json', { eager: true, import: 'default' })) as Record<string, Dades>;
posaTextos();
const m = new Mon(Object.entries(fitxers).sort(([a], [b]) => a.localeCompare(b)).map(([f, d]) => tramEn(f.replace(/^.*\/|\.json$/g, ''), d))), so = new So('orbita.so', ['pas_pedra_0', 'pas_pedra_1', 'pas_pedra_2', 'pas_pedra_3', 'salt', 'enfila', 'terra', 'terra_fort', 'palanca', 'gravetat', 'cop_metall', 'cop_pedra', 'surt', 'xap', 'reixa', 'aigua_bucle', 'arrossega_metall_bucle']), vista = new Vista(), PUZLES = m.trams.filter((T) => T.num).length;
type Desat = { e: Estat; cami: number };
let enPortada = true, enrere: Desat[] = [], inici!: Desat, estable!: Desat, acabat = false, rellotge = 0, ultim = { x: 0, y: 0, t: 0 }, vist = -1; const cami: { x: number; y: number }[] = [];
const desat = (): Desat => ({ e: m.copia(), cami: cami.length });
function desa(d: Desat): void { if (enrere[enrere.length - 1] === d) return; enrere.push(d); if (enrere.length > 400) enrere.shift(); ultim = { x: d.e.jo.x, y: d.e.jo.y, t: rellotge }; }
function recupera(d: Desat): void { m.posa(d.e); cami.length = Math.min(cami.length, d.cami); estable = d; acabat = false; vista.mapa = false; avis(''); vista.posa(); ultim = { x: m.e.jo.x, y: m.e.jo.y, t: rellotge }; titol(); }
function desfes(): void { const d = enrere.pop(); recupera(d && d.e.t === m.e.t ? d : inici); }
function tornaTram(): void { if (acabat) obre(0); else { enrere = []; recupera(inici); } }
function obre(i: number): void { m.comenca(i); guarda(); enrere = []; cami.length = 0; inici = estable = desat(); vist = -1; acabat = false; avis(''); vista.posa(); vista.sala = 3.5; titol(); }

let fraseT = 0;
function frase(t: string): void { const e = $('frase'); e.innerHTML = `<b>${NOM}</b> ${t}`; e.classList.add('si'); clearTimeout(fraseT); fraseT = window.setTimeout(() => e.classList.remove('si'), 4500); }
function avis(t: string): void { $('avis').textContent = t; $('avis').classList.toggle('si', !!t); }
function titol(): void { const T = m.trams[m.e.t]; $('nom').textContent = T.num ? `${omple(TX.tram, { n: T.num, m: PUZLES })} · ${T.d.nom}` : T.d.nom; if (!enPortada && vist < m.e.t) { vist = m.e.t; if (T.d.frases?.[0]) frase(T.d.frases[0]); } so.posaMusica(T.d.musica); }

const premudes = new Set<string>(); let salta = false, usa = false;
addEventListener('keydown', (ev) => {
  so.desperta(); const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
  if (enPortada) { if (k === 'Escape' && !$('sales').hidden) tancaSales(); return; }
  if (k === 'Escape') { mostraPortada(); return; }
  if (k.startsWith('Arrow')) { ev.preventDefault(); premudes.add(k); }
  else if (k === ' ') { ev.preventDefault(); if (!ev.repeat) salta = true; }
  else if (k === 'Enter') { ev.preventDefault(); if (!ev.repeat) usa = true; }
  else if (ev.repeat && k !== 'z') return;
  else if (k === 'e') usa = true;
  else if (k === 'z' || k === 'Backspace') desfes();
  else if (k === 'r') tornaTram();
  else if (k === 'v') { if (vista.mapa) vista.mapa = false; else if (vista.salaFixa || !vista.salaGran()) { vista.salaFixa = false; vista.mapa = true; } else vista.salaFixa = true; }      // (V: la sala sencera, si no hi cap; després, l'estació; i torna)
  else if (k === 'n') obre(Math.min(m.trams.length - 1, m.e.t + 1)); else if (k === 'p') obre(Math.max(0, m.e.t - 1));
  else if (k === 'm') { so.alterna(); posaSo(); }
});
addEventListener('keyup', (ev) => premudes.delete(ev.key)); addEventListener('blur', () => premudes.clear()); posaSo();
function direccio(): { dx: number; dy: number } { const n = (k: string) => (premudes.has(k) ? 1 : 0); return { dx: n('ArrowRight') - n('ArrowLeft'), dy: n('ArrowUp') - n('ArrowDown') }; }

function passa(): void {
  for (const f of m.fets.splice(0)) {
    vista.fet(f); if (['palanca', 'empeny', 'porta', 'despren', 'ascensor', 'aigua'].includes(f.que)) so.anima();      // (la sala es mou: el tema entra)
    if (f.que === 'palanca') { desa(estable); so.toca('palanca'); so.toca('gravetat', 0.8); } else if (f.que === 'salt') so.toca('salt', 0.6); else if (f.que === 'terra') so.toca('terra', Math.min(0.8, 0.2 + f.f * 0.06)); else if (f.que === 'terraFort') so.toca('terra_fort', 0.8); else if (f.que === 'enfila') so.toca('enfila', 0.6); else if (f.que === 'xap') so.toca('xap', 0.7);
    else if (f.que === 'aigua') { so.toca('xap'); so.toca('terra_fort', 0.7); } else if (f.que === 'cop') so.toca('cop_metall', Math.min(0.9, 0.2 + f.f * 0.05)); else if (f.que === 'despren') { desa(estable); so.toca('cop_metall', 0.5); } else if (f.que === 'porta') so.toca('reixa', 0.7); else if (f.que === 'ascensor') so.toca('reixa', 0.5);
    else if (f.que === 'tram') { vista.sala = 3.5; so.toca('reixa', 0.4); enrere = []; inici = estable = desat(); titol(); guarda(); }
    else if (f.que === 'caixa') { avis(TX.caixa); setTimeout(() => { if (m.e.jo.manera === 'fora') recupera(estable); }, 2200); }      // (la caixa li acaba de caure al cap: que es vegi)
    else if (f.que === 'raig') { so.toca('cop_metall', 0.9); avis(TX.raig); setTimeout(() => { if (m.e.jo.manera === 'fora') recupera(estable); }, 1300); }
    else if (f.que === 'fora') { avis(TX.fora); setTimeout(() => { if (m.e.jo.manera === 'fora') recupera(estable); }, 1300); }
    else if (f.que === 'fi' && !acabat) { acabat = true; so.toca('surt'); vista.mapa = true; avis(omple(PROTO ? TX.fi_prototip : TX.fi, { n: PUZLES })); }
  }
}

const PAS = 1 / 120; let resta = 0, calma = 0;
function juga(dt: number): void {
  rellotge += dt; resta += dt;
  while (resta >= PAS) { resta -= PAS; if (acabat || vista.mapa || enPortada) { salta = usa = false; m.pas(PAS, { dx: 0, dy: 0, salta: false, usa: false }); if (acabat) m.fets.length = 0; } else { m.pas(PAS, { ...direccio(), salta, usa }); salta = usa = false; } passa(); }
  const j = m.e.jo, quiets = m.quiet() && (j.manera === 'terra' || j.manera === 'neda' || j.manera === 'flota' || j.manera === 'escala'); calma = quiets ? calma + dt : 0;
  if (calma > 0.15 && Math.hypot(j.x - estable.e.jo.x, j.y - estable.e.jo.y) > 0.25) { const abans = estable; estable = desat(); if (JSON.stringify(abans.e.blocs.map((b) => b.c)) !== JSON.stringify(estable.e.blocs.map((b) => b.c))) desa(abans); else if (Math.hypot(j.x - ultim.x, j.y - ultim.y) > 2.2) desa(estable); }
  const c = cami[cami.length - 1]; if (!acabat && j.manera !== 'fora' && (!c || Math.hypot(c.x - j.x, c.y - j.y) > 0.33)) cami.push({ x: j.x, y: j.y });
  const emp = m.e.blocs.find((b) => b.emp && b.vp > 0.1); so.dura('arrossega_metall_bucle', emp ? 0.18 + emp.vp * 0.12 : 0, emp ? 0.75 + emp.vp * 0.18 : 1); so.passa(dt, false);      // (com a Resclosa 90)
  so.dura('aigua_bucle', j.manera === 'neda' ? 0.3 : m.e.aigua.some((a) => Math.abs(a.v) > 1) ? 0.9 : 0);
  const t = !acabat && !vista.mapa && m.aMa() && j.manera !== 'aire' ? TX.pista : ''; if ($('pista').textContent !== t) { $('pista').textContent = t; $('pista').classList.toggle('si', !!t); }
  vista.frame(dt, cami);
}

// --- La portada: Continua, Torna a començar, Sales i So ---
const CLAU = PROTO ? 'orbita.prototip' : 'orbita.desat';
function llegeix(): { t: number; lluny: number } { try { const d = JSON.parse(localStorage.getItem(CLAU) ?? '{}'); return { t: Math.min(m.trams.length - 1, Math.max(0, d.t | 0)), lluny: Math.min(m.trams.length - 1, Math.max(0, d.lluny | 0)) }; } catch { return { t: 0, lluny: 0 }; } }
function guarda(): void { if (enPortada) return; const d = llegeix(); try { localStorage.setItem(CLAU, JSON.stringify({ t: m.e.t, lluny: Math.max(d.lluny, m.e.t) })); } catch { /* (sense desar) */ } }
/** El número de sala d'un tram: el d'un pas és el de la sala d'abans. */
const sala = (i: number): number => { for (let k = i; k >= 0; k--) if (m.trams[k].num) return m.trams[k].num; return 1; };
function posaSo(): void { const t = so.apagat ? TX.menu.so_no : TX.menu.so_si; $('m-so').textContent = t; $('b-so').classList.toggle('no', so.apagat); $('b-so').ariaLabel = t; posaText($('b-so').querySelector('span')!, t); }
function mostraPortada(): void {
  enPortada = true; vista.portada = true; obre(0); document.body.classList.remove('joc'); $('portada').classList.add('hi');
  const d = llegeix(), b = $('m-continua'); b.hidden = d.t <= 0; b.replaceChildren(TX.menu.continua + ' '); const sm = document.createElement('small'); sm.textContent = omple(TX.menu.continua_sala, { n: sala(d.t) }); b.append(sm); $('m-nova').textContent = d.t > 0 ? TX.menu.de_nou : TX.menu.comenca; posaSo();
  $(d.t > 0 ? 'm-continua' : 'm-nova').focus({ preventScroll: true });
}
function comenca(i: number): void { $('sales').hidden = true; $('portada').classList.remove('hi'); document.body.classList.add('joc'); enPortada = false; vista.portada = false; (document.activeElement as HTMLElement | null)?.blur(); so.desperta(); obre(i); }
function obreSales(): void {
  const d = llegeix(), l = $('s-llista'); l.innerHTML = '';
  m.trams.forEach((T, i) => { if (!T.num) return; const li = document.createElement('li'), b = document.createElement('button'), obert = i <= d.lluny; li.className = !obert ? 'tancada' : i < d.lluny ? 'feta' : ''; const nb = document.createElement('b'), nm = document.createElement('span'); nb.textContent = String(T.num); nm.textContent = obert ? T.d.nom : '· · ·'; b.append(nb, nm); if (!obert) b.title = TX.sales.tancada; b.disabled = !obert; b.onclick = () => comenca(i); li.append(b); l.append(li); });
  $('sales').hidden = false; ($('s-llista').querySelector('button:not([disabled])') as HTMLButtonElement | null)?.focus();
}
function tancaSales(): void { $('sales').hidden = true; $('m-sales').focus(); }
$('m-continua').onclick = () => comenca(llegeix().t); $('m-nova').onclick = () => comenca(0); $('m-sales').onclick = obreSales; $('s-tanca').onclick = tancaSales; $('m-so').onclick = () => { so.desperta(); so.alterna(); posaSo(); };
// la botonera de dalt, com a Resclosa 90
const boto = (id: string, f: () => void) => { $(id).onclick = () => { so.desperta(); $(id).blur(); if (!enPortada) f(); }; };
boto('b-so', () => { so.alterna(); posaSo(); }); boto('b-enrere', desfes); boto('b-torna', tornaTram); boto('b-surt', mostraPortada);
$('m-idioma').textContent = ALTRE.nom; $('m-idioma').lang = ALTRE.id; $('m-idioma').onclick = canviaIdioma;

let abans = performance.now();
function bucle(t: number): void { const dt = Math.min(0.05, (t - abans) / 1000); abans = t; juga(dt); requestAnimationFrame(bucle); }
await document.fonts.load('400 40px "Saira Stencil One"'); await document.fonts.load('700 20px "Pixelify Sans"'); await document.fonts.load('700 20px "Saira Condensed"');
vista.trepitja = (k) => { const j = m.e.jo; if (j.manera !== 'terra') return; so.pas('pedra', k, 10); if (k < 0.7) vista.polseguera(j.x, j.y, 0, 0.1); };      // (i una mica de pols a cada pas, com a la 90)      // (els passos de la 90: els de ferro sonaven malament)
await vista.carrega(m, qui, PROTO ? null : fesPla()); if (par.has('tram')) comenca(Math.max(0, m.trams.findIndex((T) => T.num === Number(par.get('tram'))))); else { mostraPortada(); vista.deCop = true; } requestAnimationFrame(bucle);
(window as unknown as { joc: unknown }).joc = { m, vista, premudes, obre, cami, usa: () => (usa = true), comenca, mostraPortada };
