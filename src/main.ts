import { atrapada } from './cerca.ts';
import { DT, Mon, NOTES, type Entrada, type Estat, type Sala } from './sim.ts';
import { Vista } from './vista.ts';
import type { NomActe } from './portada.ts';
import { So } from './so.ts';
import { TECLES as COMUNES, botoTactil, llegint, mouMenu, posaHistoria, preparaMobil, tactil, type Accio } from './comu.ts';
import { SaltAmbDireccio, zonesTactils } from './control.ts';      // (no pel comu.ts: si en canvia el text, l'Orbital torna a resoldre totes les sales)
import { tauleta } from './pantalla.ts';
import { MATERIALS, type Cos } from './sim.ts';
import { CAPITOLS, Escena, calla, cartell, diu } from './historia.ts';
import { comodins, nComodins, ofereix } from './comodi.ts';
import { statsFeta, statsJuga, statsSala } from './estadistiques.ts';
import { hiHaNova, recarrega, veDeRecarrega, vigila } from './versio.ts';
import { Vigila } from './vigila.ts';
import { Mesura } from './mesura.ts';
import { Qualitat } from './qualitat.ts';
import { ALTRE, IDIOMA, T, canviaIdioma, compta, omple, posaText, posaTextos, salaEn } from './text.ts';

const llegides = Object.entries(import.meta.glob<Sala>('../sales/*.json', { eager: true, import: 'default' })).sort(([a], [b]) => a.localeCompare(b));
posaTextos(); posaHistoria('cota-90', IDIOMA); preparaMobil();
const sales = llegides.map(([f, s]) => salaEn(f.split('/').pop()!.slice(0, 4), s)), fitxers = llegides.map(([f]) => f.split('/').pop()!);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const vista = new Vista($<HTMLCanvasElement>('c'));
const so = new So('resclosa.so', () => posaSo());
const params = new URLSearchParams(location.search);
/** A les tauletes, molts píxels i poca gràfica, es comença pel mig i es puja si hi va sobrat; a la resta, per dalt. */
const qualitat = new Qualitat('resclosa.qualitat.2', tauleta() ? 2 : 4, (g) => vista.qualitat(g)); let provat: string | null = null;      // (provat: el graó que mira ara `?fps`)

/** El nom del fitxer diu quina sala és: «1-03-la-caixa» és la tercera del capítol 1. Cada capítol en tindrà deu. */
const ID = fitxers.map((f) => f.slice(0, 4)), capDe = (n: number) => Number(ID[n][0]), NOM = fitxers.map((f) => f.replace('.json', '')), numero = (n: number) => (capDe(n) - 1) * 10 + Number(ID[n].slice(2));
const provada = params.get('sala'), demo = params.has('demo');

/** El que es recorda d'una visita a l'altra. */
const CLAU = 'resclosa.partida';
const partida: { sala: string; fetes: string[]; vistes: string[]; segons: number; enreres: number; total: number; mals: string[] } = { sala: '', fetes: [], vistes: [], segons: 0, enreres: 0, total: 0, mals: [], ...(JSON.parse(localStorage.getItem(CLAU) ?? '{}') as object) };      // (segons i enreres: del capítol; total: de tota la partida)
/** Els comodins: un per començar i un altre cada deu sales passades. El que es gasta en una sala (`vistes`: n'han ensenyat la solució) torna quan la fas tu. */
const passada = (n: number) => partida.fetes.includes(ID[n]) || partida.vistes.includes(ID[n]);
const queden = () => comodins(partida.fetes.length, partida.vistes.length);
const desa = () => { if (!demo) localStorage.setItem(CLAU, JSON.stringify(partida)); };

const QUI = T.qui, quines = (n: number) => (Object.values(sales[n].peces).some((p) => p.tipus === 'juana') ? QUI.totes : QUI[sales[n].qui]);
let num = Math.max(0, provada ? fitxers.findIndex((f) => f.startsWith(provada)) : 0);
let mode: 'portada' | 'escena' | 'joc' = 'joc', escena: Escena | null = null;
let mon = new Mon(sales[num]);
let passat: { e: Estat; segur: boolean }[] = [], darrera = '';      // una foto cada dècima de segon, per anar enrere
const COMPTADORS = new Set(['ferma', 'coiot', 'alerta', 'pausa', 'solta', 'empeny']);      // (comptadors que corren sense que es vegi res: per a anar enrere, no compten com a moure's)
let passos = 0, canviant = false, mal = 0, tornant = false, espera = false, pista = -1;
vista.sona = (nom, x) => { if (nom === 'encalla') { so.toca('cop_metall', 0.5, x, 0.7); so.toca('reixa', 0.22, x, 1.5); } else if (nom === 'encalla_fluix') so.toca('cop_metall', 0.14, x, 0.8); else so.toca(nom, nom === 'espurna' ? 0.16 : nom === 'reixa' ? 0.4 : 0.12, x); };      // (encalla: el crac d'una porta que no es pot tancar)
let trobades = false;                                 // ja s'han dit el que s'havien de dir (camp `trobada`)
let ensenyar = 0;                                     // segons de joc sense fer l'acció que ensenya la sala (`ensenya`); -1, ja feta
let quieta = 0;                                       // passos que fa que no es mou res: al cap d'un segon, mira si està atrapada
/** La sala encara té solució? Ho mira un altre fil (src/sortida.ts) cada cop que canvia alguna cosa, i ho diu de seguida (src/vigila.ts). */
const vigia = new Vigila<{ sala: Sala; e: Estat; maxim: number }>(() => new Worker(new URL('./sortida.ts', import.meta.url), { type: 'module' }), () => { if (mode === 'joc') avisa('perduda'); });
function miraSortida(): void {
  const e = mon.e, r = Math.round, qui = [e, e.altra, e.juana].filter((o) => !!o);
  const coses = [e.blocs.map((b) => (b.material === 'plat' ? '' : `${r(b.x)},${r(b.y)}`)), e.fases, e.obertes, e.girat, e.apagats, e.fusibles.map(Number), e.buidades, e.claus, e.plats.map(r), e.carros, qui.map((o) => `${o.fusible ? 'f' : ''}${r(o.y)}`)].join('|');
  vigia.mira(coses, e.qui + qui.map((o) => r(o.x * 2)).join(), quieta >= 60, () => { const c = mon.copia(); c.vx = 0; return { sala: sales[num], e: c, maxim: tactil ? 8000 : 30000 }; });      // (si camina, com si s'aturés aquí)
}
/** L'avís del mig: atrapada (no es pot moure d'on és) o perduda (es pot moure, però la sala ja no té solució). */
const avisa = (com: 'atrapada' | 'perduda' | null) => { $('avis').hidden = !com; $('avis').classList.toggle('perduda', com === 'perduda'); };
/** La primera vegada de la partida que es fa mal de cada manera, diu per què torna enrere. */
let tancaMal = 0;
function diuMal(com: 'aigua' | 'caiguda' | 'vista'): void {
  if (guio) return;                                    // (cada vegada, com a Orbital: no només la primera)
  $('mal').textContent = T.avis[com]; $('mal').hidden = false;
  clearTimeout(tancaMal); tancaMal = window.setTimeout(() => { $('mal').hidden = true; }, 3500);
}
let guio: number[][] | null = null;                   // ?demo, o el comodí: el joc es juga sol amb la solució del comprovador
let mostrant = false, ajudada = false, atura = 0;     // el comodí: ara s'ensenya la solució; s'ha ensenyat des que s'ha obert la sala; passos que falten perquè es vegi què va a fer

/** De què és el terra que trepitja. */
function sola(c: Cos): 'pedra' | 'fusta' | 'ferro' {
  if (c.sobre >= 0) { const m = mon.e.blocs[c.sobre].material; return m === 'fusta' ? 'fusta' : m === 'pedra' ? 'pedra' : 'ferro'; }
  return mon.tiles[mon.mon(Math.round(c.y) - 1, 1)]?.[Math.floor(c.x)] === '%' ? 'ferro' : 'pedra';
}
/** El que ha passat a la simulació: com se sent i què es mou al dibuix. */
function passa(s: string, quant = 0, bloc = -1): void {
  if (s === sales[num].ensenya) ensenyar = -1;
  const e = mon.e, x = e.x;
  if (s === 'salt') so.toca('salt', 0.4, x);
  else if (s === 'ajup') so.toca('enfila', 0.25, x, 0.8);
  else if (s === 'penja') so.toca('enfila', 0.4, x, 1.25);
  else if (s === 'enfila') so.toca('enfila', 0.45, x);
  else if (s === 'terra') { so.varia(quant > 1.15 ? 'terra_fort' : 'terra', Math.min(0.75, 0.2 + quant * 0.25), x); vista.polseguera(x, mon.mon(e.y, 0), Math.min(1, quant * 0.4), 0.2); if (quant > 1.6) vista.cop(0.3); }
  else if (s === 'cop') {
    const b = e.blocs[bloc], m = MATERIALS[b.material], n = mon.aigua(b.x + 0.5, b.y), f = Math.min(1, (quant * m.pes) / 12);
    if (n !== null && n > b.y + 0.2) so.toca('xap', 0.35 + f * 0.4, b.x); else { so.varia(b.material === 'fusta' ? 'cop_fusta' : b.material === 'pedra' ? 'cop_pedra' : 'cop_metall', 0.35 + f * 0.6, b.x); vista.polseguera(b.x + 0.5, mon.mon(b.y, 0), f, 0.5); vista.cop(0.2 + f * 0.6); }
  } else if (s === 'empeny') { so.anima(); vista.polseguera(x + e.cara * 0.3, mon.mon(e.y, 0), 0.1, 0.2); }
  else if (s === 'porta') { so.toca('reixa', 0.5, mon.reixes[0]?.x ?? x, 1, 0.5); vista.cop(0.5); }
  else if (s === 'copia') { so.toca('palanca', 0.14, e.blocs[mon.carros[quant].parts[0].i].x, 1.9); vista.haCopiat(quant, true); }
  else if (s === 'topa') { so.toca('cop_metall', 0.16, e.blocs[mon.carros[quant].parts[0].i].x, 1.35); vista.haCopiat(quant, false); }
  else if (s === 'comporta') { so.toca('reixa', 0.7, x, 0.6, 0.5); so.toca('roda', 0.6, x, 0.7); vista.cop(0.8); const f = mon.aMa(); if (f && mon.sala.peces[f.lletra].tipus === 'comporta') vista.haTocat(f.x, f.y); }
  else if (s === 'crida') { so.toca('canvi', 0.35, x, 1.7); so.anima(); }
  else if (s === 'volant') { so.toca('roda', 0.45, x, e.aguanta ? 1.15 : 0.8); so.anima(); }
  else if (s === 'canvi') { so.toca('canvi', 0.3, x); so.anima(); vista.haCanviat(); }
  else {
    if (s === 'fusible') { so.toca('espurna', 0.35, x); so.toca('palanca', 0.4, x, 1.5); }
    const f = mon.comandaments.find((c) => Math.abs(c.x + 0.5 - x) < 1), p = f && mon.sala.peces[f.lletra];
    const pica = p?.tipus === 'roda' && p.vidre; if (pica) { so.toca('cop_fusta', 0.4, x, 1.9); so.toca('roda', 0.4, x + 2, 1.1, 0.4); vista.hanPicat(); }
    if (f) vista.haTocat(f.x, f.y); if (s !== 'fusible' && !pica) so.toca(s, 0.55, x); so.anima();
    if (p?.tipus === 'palanca' && p.gravetat) { so.gira(0.7); vista.cop(0.4); }
  }
}
/** Els sons que duren: caixes que s'arrosseguen, màquines i aigua. */
function sonsLlargs(): void {
  const e = mon.e, viu = !canviant && !tornant && !premut.has('enr');
  for (const m of ['fusta', 'pedra', 'metall']) { const b = e.blocs.find((q) => q.desti !== null && Math.abs(q.vx) > 0.1 && (q.material === m || (m === 'metall' && !['fusta', 'pedra'].includes(q.material)))); so.dura(`arrossega_${m}_bucle`, viu && b ? 0.18 + Math.abs(b.vx) * 0.12 : 0, b ? 0.75 + Math.abs(b.vx) * 0.18 : 1); }
  const mogut = e.blocs.map((b, i) => b.material === 'plat' && (Math.abs(b.vy) > 0.01 || mou[i] !== b.x * 100 + b.y)), sola = (i: number) => mon.plataformes.some((p) => p.i === i && p.sola) || mon.carros.some((c) => c.parts.some((p) => p.i === i));
  so.dura('motor_bucle', !viu ? 0 : mogut.some((q, i) => q && !sola(i)) ? 0.3 : mogut.some(Boolean) ? 0.1 : 0);      // (les que van soles no paren: molt més fluix)
  mou = e.blocs.map((b) => b.x * 100 + b.y);
  so.dura('aigua_bucle', viu && !mon.aiguaQuieta() ? 0.5 : 0);
}
let mou: number[] = [];

async function obre(n: number, torna = false): Promise<void> {
  qualitat.decideix(); guio = null; mostrant = ajudada = false; $('mostrada').hidden = true;
  const amb = params.get('ambient') ?? sales[n].ambient;
  canviant = true; await vista.vesteix(amb, !!sales[n].casa); canviant = false;
  num = n; mon = new Mon(sales[n]); passat = []; darrera = ''; passos = 0; mal = 0; tornant = false; pista = -1; espera = true; salta = ajup = 0; usa = canvia = false;      // (una tecla que ja estava premuda no compta fins que es deixa anar)
  quieta = 0; anantHi = false; aPorta = 0; trobades = false; ensenyar = sales[n].ensenya ? 0 : -1;
  vigia.oblida(); avisa(null); $('mal').hidden = true; mostraPista(); $('nom').textContent = `${numero(n)} · ${sales[n].nom} · ${quines(n)}`;
  vista.munta(mon, numero(n) - 1); document.body.classList.toggle('dues', !!mon.e.altra); document.body.classList.toggle('barres', mon.barres.length > 0); document.body.classList.toggle('juntes', !!mon.sala.juntes); $('a-usa').textContent = mon.e.juana ? T.ajuda.usa_juana : mon.caixes.length ? T.ajuda.usa_fusible : T.ajuda.usa;
  mon.succeeix = passa; so.posaMusica(amb); so.espai(amb); mode = 'joc'; document.body.classList.add('joc'); vista.mida();
  if (!torna) { if (CAPITOLS[capDe(n) - 1].fet) partida.sala = ID[n]; desa(); if (sales[n].frases && !demo) void diu(sales[n].frases!); else calla(); }
  for (const c of mon.cossos()) {
    const p = vista.persones[c.qui]!, jo = () => mon.cossos().find((o) => o.qui === c.qui) ?? c;
    p.trepitja = (q) => { so.pas(sola(jo()), q, jo().x); if (q < 0.7 && !vista.creuant) vista.polseguera(jo().x - jo().cara * 0.2, mon.mon(jo().y, 0), 0, 0.1); };
    p.sona = (g) => so.toca(g, 0.3, jo().x); p.calla = () => so.calla();
  }
  if (!torna) { vista.aLaPorta(mon); canviant = true; }       // (surt de la porta quan es crida `entra`)
  if (params.has('demo')) void import('../eines/solucions.json').then((s) => { guio = (s.default as unknown as Record<string, { entrades: number[][] }>)[fitxers[n]].entrades.slice(); });
}

/** La pantalla s'aclareix i surten de la porta: fins que no hi són, no es juga. */
async function entra(): Promise<void> {
  if (!partida.fetes.includes(ID[num])) statsSala(NOM[num], 0);
  void fosc(false); canviant = true; so.toca('reixa', 0.22, mon.e.x, 1.3); await vista.creua(mon); so.toca('cop_metall', 0.2, mon.e.x, 0.8); canviant = false; espera = false;
}

// --- Entrada: teclat i dits ---
const premut = new Set<string>(); let salta = 0, usa = false, canvia = false, ajup = 0;
/** Les tecles són les comunes amb l'Orbital Aqua (src/control.ts); aquí ↑ salta i ↓ s'ajup. R i M van a part. */
const A90: Partial<Record<Accio, string>> = { esq: 'esq', dre: 'dre', amunt: 'salt', avall: 'baixa', salt: 'salt', usa: 'usa', canvia: 'canvia', enr: 'enr' };
const TECLES: Record<string, string> = Object.fromEntries(Object.entries(COMUNES).flatMap(([k, a]) => (A90[a] ? [[k, A90[a]!]] : [])));
addEventListener('pointerdown', () => so.desperta());
document.addEventListener('visibilitychange', () => so.dorm(document.hidden));
const posaSo = () => { const nom = so.apagat ? T.menu.so_no : T.menu.so_si; $('m-so').textContent = nom; $('b-so').classList.toggle('no', so.apagat); $('b-so').ariaLabel = nom; posaText($('b-so').querySelector('span')!, nom); };
function silenci(): void { so.desperta(); so.alterna(); posaSo(); }
function prem(a: string): void {
  so.desperta();
  if (premut.has(a)) return;
  if (mostrant) { agafa(); if (a !== 'esq' && a !== 'dre' && a !== 'enr') return; }      // (la tecla que atura la demostració no fa saltar ni tocar res)
  premut.add(a);
  if (a === 'salt') salta = 8;                        // (si es prem una mica abans de tocar a terra, també val)
  if (a === 'usa') usa = true;
  if (a === 'baixa') { if (mon.sala.juntes && !mon.e.penja) ajup = 8; else usa = true; }      // (↓: agenollar-se, o deixar-se anar de la barra)
  if (a === 'canvia') canvia = true;
  if (a === 'enr') partida.enreres++;
}
addEventListener('keydown', (ev) => {
  if (ev.code === 'KeyM' && !ev.ctrlKey && !ev.metaKey && !ev.repeat) silenci();
  if (mode !== 'joc' || !$('mostrada').hidden) { if (!ev.repeat) tecles(ev); return; }
  if (ev.code === 'Escape' && !canviant) { surt(); return; }
  if (ev.target instanceof HTMLButtonElement && (ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space')) return;
  const a = TECLES[ev.code]; if (a && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); if (!ev.repeat) prem(a); }
  if (ev.code === 'KeyR' && !ev.ctrlKey && !ev.metaKey && !canviant) void obre(num, true);
});
addEventListener('keyup', (ev) => { const a = TECLES[ev.code]; if (a) premut.delete(a); });
addEventListener('blur', () => premut.clear());
addEventListener('contextmenu', (ev) => ev.preventDefault());
for (const [id, a] of [['t-esq', 'esq'], ['t-dre', 'dre'], ['t-salt', 'salt'], ['t-usa', 'usa'], ['t-enr', 'enr'], ['t-canvia', 'canvia'], ['t-ajup', 'baixa']]) {
  botoTactil($(id), () => prem(a), () => premut.delete(a));      // (com a l'Orbital Aqua: src/control.ts)
}
const posaQualitat = () => { $('m-qualitat').textContent = T.menu.qualitat[qualitat.mode]; };
$('m-qualitat').onclick = () => { qualitat.canvia(); posaQualitat(); };
zonesTactils($('z-mou'), $('z-salt'), $('t-esq'), $('t-dre'), $('t-salt'), prem, (a) => premut.delete(a)); const saltEndavant = new SaltAmbDireccio();
posaSo(); posaQualitat(); $('m-so').onclick = silenci; $('b-so').onclick = () => { silenci(); $('b-so').blur(); };
$('b-torna').onclick = () => { if (!canviant) void obre(num, true); $('b-torna').blur(); };
/** La pista que toca, o cap si ja s'han vist totes (o si és -1). */
function mostraPista(): void {
  const ps = sales[num].pistes; if (pista === ps.length && !demo && !partida.fetes.includes(ID[num])) { oferta(); return; }      // (després de l'última, el comodí)
  const p = ps[pista]; if (!p) pista = -1;
  $('pista').hidden = !p; $('pista').textContent = p ?? ''; $('b-pista').ariaExpanded = String(!!p);
}
/** Després de l'última pista: que t'ensenyin la solució. Si ja t'ho han ensenyat en aquesta sala, tornar-ho a veure no gasta res. */
function oferta(): void { ofereix($('pista'), partida.vistes.includes(ID[num]), queden(), T.comodi, () => void ensenya()); $('b-pista').ariaExpanded = 'true'; }
/** El comodí: la sala torna a començar i es fa sola. Només es gasta si la solució s'ha pogut carregar. */
async function ensenya(): Promise<void> {
  const n = num; let es: number[][] | undefined;
  try { es = ((await import('../eines/solucions.json')).default as unknown as Record<string, { entrades: number[][] }>)[fitxers[n]]?.entrades; } catch { /* (sense connexió) */ }
  if (num !== n || mode !== 'joc' || canviant || mon.e.fet) return;
  if (!es) { $('pista').textContent = T.comodi.error; return; }
  if (!partida.vistes.includes(ID[n])) { partida.vistes.push(ID[n]); statsSala(NOM[n], 2); desa(); }
  await obre(n, true); guio = es.slice(); mostrant = ajudada = true; ensenyar = -1; atura = 40;
  $('pista').textContent = T.comodi[matchMedia('(pointer:coarse)').matches ? 'mira_dit' : 'mira_tecla']; $('pista').hidden = false;
}
/** Deixa d'ensenyar-ho: des d'aquí, es continua jugant. */
function agafa(): void { guio = null; mostrant = false; atura = 0; pista = -1; mostraPista(); }
/** S'ha acabat la demostració: ara tu, o la sala següent. */
function mostrada(): void { canviant = true; mostrant = false; guio = null; premut.clear(); pista = -1; mostraPista(); $('mostrada').hidden = false; $('b-jo').focus({ preventScroll: true }); }
$('b-jo').onclick = () => { $('b-jo').blur(); void obre(num, true).then(() => { canviant = false; }); }; $('b-segueix').onclick = () => { $('b-segueix').blur(); $('mostrada').hidden = true; void seguent(); };
$('b-pista').onclick = () => { if (mostrant) { $('b-pista').blur(); return; } if (!partida.fetes.includes(ID[num])) statsSala(NOM[num], 1); pista++; mostraPista(); $('b-pista').blur(); };
$('b-surt').onclick = () => { $('b-surt').blur(); if (!canviant) surt(); };

const fosc = (si: boolean) => { $('vel').style.opacity = si ? '1' : '0'; return new Promise<void>((ok) => setTimeout(ok, si ? 420 : 0)); };
async function seguent(): Promise<void> {
  canviant = true; calla();
  // (amb la solució ensenyada, la sala queda vista i no feta, encara que l'hagi acabat a mitges; si la fa des del principi, recupera el comodí)
  if (!ajudada && !partida.fetes.includes(ID[num])) { partida.fetes.push(ID[num]); partida.vistes = partida.vistes.filter((v) => v !== ID[num]); statsFeta(NOM[num]); }
  desa(); await vista.creua(mon); await fosc(true);
  const ultima = num + 1 >= sales.length, cap = capDe(num);
  // (si s'ha publicat una versió nova, aquest és bon moment per carregar-la: la pantalla és fosca i la sala següent ja és desada)
  if (hiHaNova() && !demo && !provada && !ultima && capDe(num + 1) === cap) { partida.sala = ID[num + 1]; desa(); recarrega(true); return; }
  if (!demo && (ultima || capDe(num + 1) !== cap) && CAPITOLS[cap - 1].fet) { await tancaCapitol(cap); return; }
  // (abans d'una sala gran, `silenci`: uns segons a les fosques i sense música, i la música torna a poc a poc)
  const calla1 = ultima || demo ? 0 : (sales[num + 1] as { silenci?: number }).silenci ?? 0; if (calla1) { so.baixa(0.25, calla1 + 2.5, 1.6); await new Promise((ok) => setTimeout(ok, calla1 * 1000)); }
  if (!ultima) { await obre(num + 1); await entra(); return; }
  acaba(T.fi.prou, T.fi.prou_text, false); void fosc(false);
}

// --- La portada, les escenes i el final de capítol ---
function acaba(titol: string, text: string, mes: boolean): void { $('fi-titol').textContent = titol; $('fi-text').textContent = text; $('b-mes').hidden = !mes; $('fi').hidden = false; $('b-fi').focus({ preventScroll: true }); }
function aPortada(iri = true, vet = true): void {
  vista.portada.comesta(); mode = 'portada'; canviant = true; premut.clear(); calla(); document.body.classList.remove('joc'); vista.portada.entra(false, iri, vet); so.posaMusica('poble'); so.espai(null);
}
function portada(): void {
  aPortada(); vista.portada.mira('portada', true); $('fi').hidden = $('salta').hidden = $('mostrada').hidden = true; $('portada').classList.add('hi');
  // (si la darrera que va jugar ja és feta, en toca la següent; si era l'última del que hi ha fet, no hi ha res per continuar)
  let n = ID.indexOf(partida.sala); const feta = n >= 0 && partida.fetes.includes(ID[n]), mes = feta && n + 1 < ID.length && !!CAPITOLS[capDe(n + 1) - 1].fet; if (mes) partida.sala = ID[++n];
  const hiHa = n >= 0 && partida.fetes.length + partida.vistes.length > 0 && (!feta || mes);
  $('m-continua').hidden = !hiHa; if (hiHa) $('m-continua').innerHTML = `${T.menu.continua} <small>${omple(T.menu.continua_sala, numero(n))}</small>`;
  $('m-nova').textContent = hiHa ? T.menu.de_nou : T.menu.comenca;
  $(hiHa ? 'm-continua' : 'm-nova').focus({ preventScroll: true });
}
function surt(): void { so.toca('canvi', 0.3); void fosc(true).then(() => { portada(); void fosc(false); }); }
async function juga(n: number): Promise<void> { statsJuga(partida.fetes.length === 0); so.desperta(); $('portada').classList.remove('hi'); await fosc(true); $('sales').hidden = true; await obre(n); await entra(); }
async function representa(nom: NomActe): Promise<void> {
  mode = 'escena'; escena = new Escena(vista.portada, (nom, vol, to, x = 16) => (nom === 'motor' ? so.toca('palanca', vol, x) : so.toca(nom, vol, x, to))); $('salta').hidden = false;
  await escena.acte(nom, T.escenes.actes[nom].frases, (n, vol, to) => so.dura(n, vol, to)); escena = null; $('salta').hidden = true;
}
/** Un capítol des del principi: l'escena que hi porta, el cartell i la primera sala. */
async function comenca(cap = 1): Promise<void> {
  const n = ID.findIndex((_, i) => capDe(i) === cap); statsJuga(cap === 1);
  so.desperta(); partida.segons = partida.enreres = 0; if (cap === 1) partida.total = 0; partida.sala = ID[n]; if (cap === 1) { const queda = (f: string) => !CAPITOLS[Number(f[0]) - 1].fet; partida.fetes = partida.fetes.filter(queda); partida.vistes = partida.vistes.filter(queda); } desa();
  await fosc(true); $('fi').hidden = $('sales').hidden = true; $('portada').classList.remove('hi');
  await actua(ACTES.find((a) => a.cap === cap)!); await fosc(true);
  const c = cartell(cap); await obre(n, true); vista.aLaPorta(mon); canviant = true; await c; await entra(); void diu(sales[n].frases ?? []);
}
/** Segueix on era; si li toca començar un capítol, des de l'escena que hi porta. */
function continua(): void { const n = ID.indexOf(partida.sala), c = capDe(n); if (c > 1 && (n === 0 || capDe(n - 1) !== c) && !partida.fetes.includes(ID[n])) void comenca(c); else void juga(n); }
async function tancaCapitol(cap: number): Promise<void> {
  const ultim = cap === CAPITOLS.length;
  // (només l'últim té escena al final, i els crèdits surten a sobre del seu darrer pla, el rètol; les altres van a l'inici del capítol següent i, de fons, el poble)
  if (ultim) await actua(ACTES.find((a) => a.nom === 'alba')!); else { aPortada(false, false); vista.portada.mira('fons', true); void fosc(false); }
  const min = (s: number) => compta(T.fi.minuts, Math.max(1, Math.round(s / 60))), e = partida.enreres; mode = 'portada';
  const text = ultim ? `${T.fi.total.replace('{n}', min(partida.total))}\n\n${T.fi.credits}` : min(partida.segons) + (e ? ` · ${compta(T.fi.enreres, e)}` : '');      // (sense «0 vegades»)
  acaba(ultim ? T.fi.final : omple(T.fi.capitol, cap), text, ID.some((_, i) => capDe(i) > cap));
  $('b-mes').textContent = CAPITOLS[cap]?.fet ? omple(T.capitol, cap + 1) : T.fi.proves; if (CAPITOLS[cap]?.fet) $('b-mes').focus({ preventScroll: true });      // (si encara no hi ha cap sala del següent, no hi surt)
}
// --- `?escenes`: totes les escenes, per tornar-les a veure sense jugar. No toca la partida desada ---
const ambEscenes = params.has('escenes');
let prouEscenes = false;      // (Esc: cap a la llista)
/** Les escenes del joc: la que obre cada capítol (la de l'1 és l'inici; les altres venen del capítol d'abans) i la del final. */
const ACTES: { id: string; nom: NomActe; cap: number; musica: string }[] = [{ id: 'inici', nom: 'inici', cap: 1, musica: 'galeries' }, { id: '1-2', nom: 'reixes', cap: 2, musica: 'galeries' }, { id: '2-3', nom: 'cop', cap: 3, musica: 'bombes' }, { id: '3-4', nom: 'celler', cap: 4, musica: 'poble' }, { id: '4-5', nom: 'teulada', cap: 5, musica: 'nucli' }, { id: '5-6', nom: 'planol', cap: 6, musica: 'maquines' }, { id: '6-7', nom: 'moll', cap: 7, musica: 'bombes' }, { id: '7-8', nom: 'espelma', cap: 8, musica: 'poble' }, { id: '8-9', nom: 'encalla', cap: 9, musica: 'poble_sec' }, { id: 'fi', nom: 'alba', cap: 0, musica: 'alba' }];
/** Una escena nova, a la portada buida i amb la seva música; comença a les fosques i les aclareix. */
async function actua({ nom, musica }: { nom: NomActe; musica: string }): Promise<void> { aPortada(false, false); so.posaMusica(musica); so.espai(null); const fi = representa(nom); void fosc(false); await fi; }
async function veuActe({ id, nom, cap, musica }: (typeof ACTES)[0]): Promise<void> {
  prouEscenes = false; so.desperta(); (document.activeElement as HTMLElement | null)?.blur();
  await fosc(true); $('sales').hidden = true; $('portada').classList.remove('hi'); $('quina').textContent = T.escenes.actes[nom].nom; $('quina').hidden = false;
  await actua({ nom, musica }); await fosc(true); if (!prouEscenes && cap) await cartell(cap);
  $('quina').hidden = true; portada(); llistaEscenes(id); void fosc(false);
}
function llistaEscenes(darrera = ''): void {
  const l = $('s-llista'), boto = (id: string, titol: string, sota: string, veu: () => void) => {
    const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'), p = document.createElement('small');
    b.dataset.escena = id; b.style.gridTemplateColumns = '0 1fr'; s.style.gridColumn = '2'; s.textContent = titol; p.textContent = sota; b.append(s, p); b.onclick = veu; li.append(b); return li;
  };
  l.replaceChildren(); $('s-ordre').hidden = true; $('s-titol').textContent = T.escenes.titol;
  const ol = document.createElement('ol'); ol.append(...ACTES.map((a) => boto(a.id, T.escenes.actes[a.nom].nom, T.escenes.actes[a.nom].que, () => void veuActe(a)))); l.append(ol);
  $('sales').hidden = false; (l.querySelector<HTMLElement>(`[data-escena="${darrera}"]`) ?? l.querySelector('button'))?.focus();
}
/** Les notes de cada sala (`valoracio`), per comparar-les mentre es fa el joc: només en desenvolupament, o amb ?notes. */
const ambNotes = import.meta.env.DEV || params.has('notes');
/** A la llista de sales només es pot triar la que ja has fet i la següent; amb `?totes` (o `?notes`, o en dev), qualsevol. */
const totesObertes = ambNotes || params.has('totes');
const oberta = (n: number) => totesObertes || n === 0 || passada(n) || passada(n - 1);
type Nota = (typeof NOTES)[number];
let ordre: Nota | null = null;      // null: per capítols
const lletres = (k: Nota) => T.notes.noms[k];
function fitxa(n: number): HTMLLIElement {
  const li = document.createElement('li'), b = document.createElement('button'), q = document.createElement('b'), nom = document.createElement('span'), s = document.createElement('small'), feta = partida.fetes.includes(ID[n]);
  q.textContent = String(numero(n)); nom.textContent = sales[n].nom; s.textContent = quines(n) + (feta ? T.sales.feta : passada(n) ? T.sales.vista : ''); li.classList.toggle('feta', feta); li.classList.toggle('vista', !feta && passada(n)); b.append(q, nom, s); b.onclick = () => void juga(n); li.append(b);
  if (!oberta(n)) { b.disabled = true; b.title = T.sales.tancada; li.classList.add('tancada'); }
  const v = sales[n].valoracio;
  if (ambNotes && v) {
    const t = document.createElement('span'); t.className = 'notes';
    for (const k of NOTES) { const i = document.createElement('i'), si = !!v.confirmades?.includes(k); i.dataset.n = lletres(k).slice(0, 3); i.textContent = String(v[k]); i.title = `${lletres(k)}: ${v[k]}${` (${si ? T.notes.confirmada : T.notes.estimada})`}`; i.classList.toggle('si', si); i.classList.toggle('ara', k === ordre); t.append(i); }
    b.append(t);
  }
  return li;
}
function llista(): void {
  const l = $('s-llista'), totes = sales.map((_, n) => n); l.replaceChildren(); $('s-titol').textContent = T.sales.titol; { const s = document.createElement('small'); s.textContent = nComodins(T.comodi.queden, queden()); $('s-titol').append(s); }
  const grup = (titol: string, seves: number[], nota = '') => {
    if (!seves.length) return;
    const h = document.createElement('h3'), ol = document.createElement('ol'); h.textContent = titol; if (nota) { const s = document.createElement('small'); s.textContent = nota; h.append(s); }
    ol.append(...seves.map(fitxa)); l.append(h, ol);
  };
  const o = ordre;
  if (o) for (let v = 5; v >= 1; v--) { const seves = totes.filter((n) => sales[n].valoracio?.[o] === v); grup(`${lletres(o)} ${v}`, seves, compta(T.notes.sales, seves.length)); }
  else CAPITOLS.forEach((c, i) => grup(`${i + 1}. ${c.nom}`, totes.filter((n) => capDe(n) === i + 1), c.fet ? '' : T.sales.obres));
  if (ambNotes) {
    const que = document.createElement('span'); que.textContent = T.notes.ordena;
    $('s-ordre').replaceChildren(que, ...[null, ...NOTES].map((k) => { const b = document.createElement('button'); b.textContent = k ? lletres(k) : T.notes.capitol; b.setAttribute('aria-pressed', String(k === ordre)); b.onclick = () => { ordre = k; llista(); $('s-ordre').querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true }); }; return b; }));
    $('s-ordre').hidden = false;
  }
  $('sales').hidden = false; l.querySelector('button')?.focus({ preventScroll: true });
}
const tancaSales = () => { $('sales').hidden = true; $('m-sales').focus({ preventScroll: true }); };
$('m-continua').onclick = continua; $('m-nova').onclick = () => void comenca(); $('m-sales').onclick = llista; $('m-idioma').textContent = ALTRE.nom; $('m-idioma').lang = ALTRE.id; $('m-idioma').onclick = canviaIdioma; $('s-tanca').onclick = tancaSales;
$('b-fi').onclick = () => { void fosc(true).then(() => { portada(); void fosc(false); }); }; $('b-mes').onclick = () => { const c = capDe(num) + 1; if (CAPITOLS[c - 1].fet) void comenca(c); else { $('fi').hidden = true; void juga(ID.findIndex((_, i) => capDe(i) >= c)); } };
$('salta').onclick = () => escena?.fora();
/** Tecles fora del joc: en una escena, Esc la salta; als menús, moure's. */
function tecles(ev: KeyboardEvent): void {
  if (mode === 'escena') { if (ev.code === 'Escape') { prouEscenes = true; escena?.fora(); } return; }
  if (ev.code === 'Escape' && !$('mostrada').hidden) { surt(); return; }
  if (ev.code === 'Escape' && !$('sales').hidden) { tancaSales(); return; }
  mouMenu(ev, $(!$('mostrada').hidden ? 'mostrada' : !$('sales').hidden ? 'sales' : !$('fi').hidden ? 'fi' : 'menu'));      // (com a l'Orbital Aqua: src/control.ts)
}

function enrere(): void {
  const f = passat.pop(); if (f) mon.e = f.e; darrera = '';
  if (!passat.length) passat.push({ e: mon.copia(), segur: true });
}

/** Ja són juntes a la sortida: es miren, es diuen el que s'han de dir, i llavors surten. */
async function esTroben(fs: Parameters<typeof diu>[0]): Promise<void> {
  const e = mon.e, o = e.altra, n = num; if (o) { e.cara = o.x > e.x ? 1 : -1; o.cara = o.x > e.x ? -1 : 1; e.vx = o.vx = 0; }
  canviant = true; await diu(fs); if (num === n && mode === 'joc' && mon.e.fet) void seguent();
}
let tocava = false;                                   // (el comodí: el pas d'abans ja tocava alguna cosa)
let anantHi = false, aPorta = 0;                         // l'altra va sola cap a la sortida; quants passos fa que qui es porta s'hi espera, quieta
let prova: Entrada | null = null, aturat = false;      // (proves: window.joc.fes avança pas a pas amb aquestes tecles)
function pas(): void {
  if (canviant) return;
  if (mal > 0 || tornant || premut.has('enr')) { anantHi = false; aPorta = 0; }
  if (mal > 0) {                                      // s'ha fet mal: un moment, i enrere fins a l'últim lloc segur
    mal -= DT; if (mal > 0) return;
    tornant = true;
  }
  if (tornant) {
    vigia.oblida(); avisa(null); enrere();
    const f = passat[passat.length - 1];
    if (f.segur) { mon.e = f.e; mon.e = mon.copia(); tornant = false; espera = true; }
    return;
  }
  if (premut.has('enr')) { quieta = 0; vigia.oblida(); $('avis').hidden = true; if (++passos % 2 === 0) enrere(); espera = true; salta = ajup = 0; usa = canvia = false; return; }
  let dir = (premut.has('dre') ? 1 : 0) - (premut.has('esq') ? 1 : 0);
  if (espera) { if (dir === 0) espera = false; else dir = 0; }   // (cal deixar anar la tecla abans de tornar a caminar)
  let aguanta = false; if (tauleta() && !espera && !mon.e.penja && !mon.e.puja) { const r = saltEndavant.pas(dir, salta > 0, mon.e.terra, mon.e.prepara > 0, DT); dir = r.dir; aguanta = r.espera; if (aguanta) salta++; }      // (++: que no caduqui mentre s'espera)
  let t: Entrada = { dir: dir as Entrada['dir'], salta: salta > 0 && !aguanta, usa, canvia, ajup: ajup > 0 };
  if (prova) t = { ...prova };
  if (mostrant && guio) {                              // (el comodí: abans de tocar res, si tot és quiet, un moment aturades, que es vegi què van a fer. El rellotge del món no corre: la solució hi quadra igual)
    const g = guio[0]; if (!g) { agafa(); return; }
    if (atura > 0 && --atura > 0) return;
    const toca = !!(g[2] || g[3] || g[4]);
    if (toca && !tocava && mon.e.terra && Math.abs(mon.e.vx) < 0.05) { tocava = true; atura = 24; return; }
    tocava = toca;
  }
  if (guio) { const g = guio.shift(); t = g ? { dir: g[0] as Entrada['dir'], salta: !!g[1], usa: !!g[2], canvia: !!g[3], ajup: !!g[4] } : { dir: 0, salta: false, usa: false }; }
  // Una ja és a la sortida i a l'altra només li cal caminar: hi va sola (com a l'Orbital Aqua). Qualsevol tecla ho atura
  if (guio || mostrant || t.dir || t.salta || t.usa || t.canvia || t.ajup || !mon.e.altra || mon.e.vx || !mon.aLaSortida(mon.e)) { anantHi = false; aPorta = 0; }
  else if (!anantHi && ++aPorta % 30 === 15) anantHi = mon.potAnarSola();      // (de seguida que s'hi atura, i cada mig segon per si ha canviat res)
  if (anantHi) { const altra = mon.vaSola(); if (altra === null) anantHi = false; else t.altra = altra; }
  if (salta > 0) salta--;
  usa = canvia = false;
  if (passos++ % 6 === 0) {                           // (si no s'ha mogut res des de l'última foto, no se'n fa cap altra: anar enrere no ha de desfer l'estona quieta)
    const ara = JSON.stringify(mon.e, (k, v) => (COMPTADORS.has(k) ? undefined : v));
    if (ara !== darrera) { passat.push({ e: mon.copia(), segur: mon.segur() }); darrera = ara; if (passat.length > 6000) passat.shift(); }
  }
  const vy = mon.e.vy;
  const dreta = !mon.e.ajupida; mon.pas(t); if (ajup > 0) ajup = mon.e.ajupida === dreta ? 0 : ajup - 1;
  if ((mon.e.vy > 0 && vy <= 0) || mon.e.prepara > 0 || mon.e.puja) salta = 0;
  quieta = !t.dir && !t.salta && !anantHi && mon.e.terra && mon.quiet() ? quieta + 1 : 0;
  if (quieta === 60 && !guio && !vigia.perduda) avisa(atrapada(sales[num], mon.copia()) ? 'atrapada' : null);
  if (!guio && !mon.e.fet && !mon.e.mal && mon.e.terra && !mon.e.puja && !mon.e.prepara && mon.quiet()) miraSortida();
  const tr = sales[num].trobada; if (tr?.y !== undefined && !trobades && mon.e.y <= tr.y && mon.e.terra && mon.quiet()) { trobades = true; const c = sales[num].casa; if (c) mon.e.cara = c.x0 > mon.e.x ? 1 : -1; void diu(tr.frases); }
  if (mon.e.mal) { mal = 0.6; diuMal(mon.e.mal); so.toca(mon.e.mal === 'vista' ? 'vista' : mon.e.mal === 'aigua' ? 'ofega' : 'terra_fort', 0.6, mon.e.x); }
  if (mon.e.fet) { so.toca('surt', 0.5, mon.e.x); if (mostrant) mostrada(); else if (tr && tr.y === undefined && !guio) void esTroben(tr.frases); else void seguent(); }
}

let abans = performance.now(), deute = 0;
function volta(ara: number): void {
  requestAnimationFrame(volta);
  if (aturat) return;
  const real = (ara - abans) / 1000, dt = Math.min(0.1, real), t0 = performance.now(); abans = ara; if (!canviant || mode !== 'joc') qualitat.mesura(real);
  if (mode !== 'joc') { sonsLlargs(); so.dura('aigua_bucle', 0.1); so.anima(); so.passa(dt, false); const t1 = performance.now(); vista.pintaPortada(dt); mesura?.pren(real * 1000, t1 - t0, performance.now() - t1); return; }
  deute += dt; if (!canviant) { partida.segons += dt; partida.total += dt; }
  if (ensenyar >= 0 && !canviant && !guio && !document.body.classList.contains('parlen') && (ensenyar += dt) > 12) { ensenyar = -1; if (pista < 0) { pista = 0; mostraPista(); } }      // (fa estona que no ho prova: la primera pista)
  while (deute >= DT) { pas(); deute -= DT; }
  $('enrere').style.opacity = tornant || (premut.has('enr') && !canviant) ? '1' : '0';
  sonsLlargs(); so.passa(dt, tornant || (premut.has('enr') && !canviant));
  const t1 = performance.now(); vista.pinta(mon, dt); mesura?.pren(real * 1000, t1 - t0, performance.now() - t1);
}
await vista.prepara();
await Promise.all(['400 20px "Saira Stencil One"', '700 20px "Saira Condensed"', '500 20px "Saira Condensed"'].map((f) => document.fonts.load(f).catch(() => {})));      // (si una lletra no es pot baixar, es juga amb una altra)
await vista.portada.prepara(vista.pbr);
qualitat.posa();
const mesura = params.has('fps') ? new Mesura(() => ({ lloc: mode === 'joc' ? `sala ${numero(num)}` : mode, grao: provat ?? String(qualitat.ara), ...vista.cost() }), (nom, g) => { provat = nom; if (g) vista.qualitat(g); else qualitat.posa(); }) : null;
const segueix = !provada && !demo && veDeRecarrega() && ID.includes(partida.sala);       // (ve d'una recarrega per versió nova)
if (segueix) num = ID.indexOf(partida.sala);
if (provada || demo || segueix) await obre(num); else portada();
if (ambEscenes && !provada && !demo) { const a = ACTES.find((x) => x.id === params.get('escenes')); if (a) void veuActe(a); else llistaEscenes(); }
$('carrega').hidden = true;
requestAnimationFrame(volta); if (provada || demo || segueix) void entra();
vigila(() => { if (mode === 'portada' && !escena && $('sales').hidden && $('fi').hidden && !llegint()) recarrega(); });
Object.assign(window, { joc: { get e() { return mon.e; }, get sala() { return ID[num]; }, get mode() { return mode; }, guia(g: number[][]) { guio = g; }, get mon() { return mon; }, vista,
  fes(n: number, t: Partial<Entrada> = {}) { aturat = true; if (!mon.e.fet && vista.creuant) { vista.jaHiSon(mon); canviant = false; } for (let i = 0; i < n; i++) { prova = { dir: 0, salta: false, usa: false, ...t }; pas(); vista.pinta(mon, DT); } prova = null; } } });   // per a les proves
