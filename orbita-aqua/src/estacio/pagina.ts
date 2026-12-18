/** El plànol a la pantalla: roda o dos dits per acostar-s'hi, arrossegar per moure's, i recórrer-lo. */
import { cami, fesPla, llargada, type Tipus } from './pla.ts';
import { dibuixa, dibuixaPas, MARC } from './dibuix.ts';

const $ = (id: string) => document.getElementById(id)!, p = fesPla(), C = cami(p); $('pla').innerHTML = dibuixa(p);
const svg = $('pla').querySelector('svg')!, linia = svg.querySelector<SVGPathElement>('#cami')!, L = linia.getTotalLength();
const tot = [...p.sales, ...p.passos], am = Math.max(...tot.map((q) => q.x + q.w)) - Math.min(...tot.map((q) => q.x)), al = Math.max(...tot.map((q) => q.y + q.h)) - Math.min(...tot.map((q) => q.y));
$('xifres').textContent = `91 trencaclosques · ${am} × ${al} caselles, uns ${Math.round((am * 1.8) / 10) * 10} × ${Math.round((al * 1.8) / 10) * 10} metres · ${(llargada(C) * 1.8 / 1000).toFixed(1).replace('.', ',')} km de camí`;
const NOMS: [Tipus, string][] = [['porta', 'portes'], ['escala', 'escales'], ['escalav', 'escales verticals'], ['ascensor', 'ascensors'], ['plataforma', 'plataformes que es mouen'], ['pou', 'pous de gravetat'], ['comporta', 'comporta cap a fora']];
$('llegenda').innerHTML = NOMS.map(([t, nom]) => `<li>${dibuixaPas(t)}<span><b>${p.passos.filter((q) => q.tipus === t).length}</b> ${nom}</span></li>`).join('');

const ini = { x: MARC[0], y: -MARC[1] - MARC[3], w: MARC[2], h: MARC[3] }, v = { ...ini }; const posa = () => svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
const lloc = (e: { clientX: number; clientY: number }) => { const m = svg.getScreenCTM()!.inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); };
const zoom = (k: number, e: { clientX: number; clientY: number }) => { const q = lloc(e), w = Math.min(ini.w * 1.3, Math.max(40, v.w * k)); k = w / v.w; v.x = q.x - (q.x - v.x) * k; v.y = q.y - (q.y - v.y) * k; v.w *= k; v.h *= k; posa(); };
svg.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012), e); }, { passive: false });
const dits = new Map<number, PointerEvent>(); svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); dits.set(e.pointerId, e); }); for (const n of ['pointerup', 'pointercancel'] as const) svg.addEventListener(n, (e) => dits.delete(e.pointerId));
svg.addEventListener('pointermove', (e) => { const abans = dits.get(e.pointerId); if (!abans) return; const altre = [...dits.values()].find((q) => q.pointerId !== e.pointerId);
  if (altre) { const d = (a: PointerEvent) => Math.hypot(a.clientX - altre.clientX, a.clientY - altre.clientY); zoom(d(abans) / Math.max(1, d(e)), { clientX: (e.clientX + altre.clientX) / 2, clientY: (e.clientY + altre.clientY) / 2 }); } else { const a = lloc(abans), b = lloc(e); v.x -= b.x - a.x; v.y -= b.y - a.y; posa(); } dits.set(e.pointerId, e); });

const prem = (id: string, si: boolean) => $(id).setAttribute('aria-pressed', String(si));
function mode(sil: boolean): void { if (sil) atura(); svg.classList.toggle('silueta', sil); document.body.classList.toggle('nomes-silueta', sil); prem('b-sil', sil); prem('b-pla', !sil); }
let corre = 0; function atura(): void { cancelAnimationFrame(corre); corre = 0; linia.removeAttribute('stroke-dasharray'); svg.querySelector('#ella')?.remove(); prem('b-rec', false); }
function recorre(): void { // (en 45 segons, i s'allunya a mesura que avança)
  mode(false); prem('b-rec', true); const ella = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); ella.id = 'ella'; ella.setAttribute('r', '2.4'); ella.setAttribute('fill', '#fff'); ella.setAttribute('stroke', '#f0803c'); svg.append(ella); const t0 = performance.now();
  const pas = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 45000)), q = linia.getPointAtLength(L * k); linia.setAttribute('stroke-dasharray', `${L * k} ${L}`); ella.setAttribute('cx', String(q.x)); ella.setAttribute('cy', String(q.y));
    const z = k < 0.85 ? 0.3 + k * 0.25 : 0.5125 + 0.4875 * (1 - (1 - (k - 0.85) / 0.15) ** 2), m = k < 0.85 ? 0 : (k - 0.85) / 0.15, cx = ini.x + ini.w / 2, cy = ini.y + ini.h / 2; v.w = ini.w * z; v.h = ini.h * z; v.x = q.x + (cx - q.x) * m - v.w / 2; v.y = q.y + (cy - q.y) * m - v.h / 2; posa(); if (k < 1) corre = requestAnimationFrame(pas); else atura(); }; corre = requestAnimationFrame(pas);
}
$('b-pla').onclick = () => mode(false); $('b-sil').onclick = () => mode(true); $('b-tot').onclick = () => { atura(); Object.assign(v, ini); posa(); }; $('b-rec').onclick = () => (corre ? atura() : recorre());
if (location.hash === '#silueta') mode(true);
