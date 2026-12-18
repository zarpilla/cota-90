/** El plànol, en SVG. Una unitat = una casella. El mateix dibuix val de plànol (`pla`) i de silueta: ho canvia la classe de l'arrel. */
import { cami, type Pas, type Pla, type Sala } from './pla.ts';

const rnd = (n: number, k = 0): number => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const f = (v: number): string => String(Math.round(v * 100) / 100);
const cx = (x: number, y: number, r: number, a = ''): string => `<circle cx="${f(x)}" cy="${f(-y)}" r="${f(r)}" ${a}/>`;
const capsa = (x: number, y: number, w: number, h: number, a = ''): string => `<rect x="${f(x)}" y="${f(-y - h)}" width="${f(w)}" height="${f(h)}" ${a}/>`;
const ratlla = (p: [number, number][], a = ''): string => `<path d="M${p.map(([x, y]) => `${f(x)} ${f(-y)}`).join('L')}" ${a}/>`;
const text = (x: number, y: number, t: string, a = ''): string => `<text x="${f(x)}" y="${f(-y)}" ${a}>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
/** [x, y (a baix), amplada, alçada] de tot el que es veu, rètols inclosos. */
export const MARC: readonly [number, number, number, number] = [-240, -62, 480, 480];

export const ESTIL = `
.pla text{font-family:"Saira Condensed",sans-serif;fill:#e6e0d2}
.casc{fill:#59646c;stroke:#59646c;stroke-width:5;stroke-linejoin:round}.vora{fill:#aebbc2;stroke:#aebbc2;stroke-width:6.2;stroke-linejoin:round}
.sala{fill:#33291f;stroke:#14181b;stroke-width:.5}.finestra{fill:#2f7f95;stroke:#15120e;stroke-width:.35}.terra{stroke:#dff3fa;stroke-width:.55;fill:none}.lleixa{fill:#8b979e}.cau{fill:#c2542c}.caixa{fill:#9fc0cf;stroke:#1b2226;stroke-width:.25}
.aigua{fill:#2a9ab8;opacity:.85}.ona{stroke:#a5ecfb;stroke-width:.5;fill:none}.llum{fill:#ffcf8a}
.forat{fill:#1a1f23;stroke:#0d1012;stroke-width:.4}.ferro{stroke:#d9c9a4;stroke-width:.5;fill:none}.fi{stroke-width:.28}.cabina{fill:#f0a45c;stroke:#1a1206;stroke-width:.3}.vidre{fill:#2f7f9555;stroke:#a5dcec;stroke-width:.4}
.porta{fill:#f0803c}.pou{stroke:#7fe3ff;stroke-width:.6;fill:none}.fora{fill:#7fe3ff0d;stroke:#7fe3ff;stroke-width:.45;stroke-dasharray:2 1.6}
.placa{fill:#23408a;stroke:#9db4e6;stroke-width:.3}.tub{stroke:#7c8990;fill:none;stroke-linecap:round}.pal{stroke:#c9d4d8;stroke-width:.5;fill:none;stroke-linecap:round}
.cami{fill:none;stroke:#ffb866;stroke-width:.7;stroke-linejoin:round;stroke-linecap:round;opacity:.6}
.num{font-weight:700;font-size:4.8px;text-anchor:middle;paint-order:stroke;stroke:#14100b;stroke-width:1.1;stroke-linejoin:round}
.pla .cn{font-family:"Saira Stencil One",sans-serif;font-size:9px;fill:#f0a45c}.retol text{paint-order:stroke;stroke:#05070c;stroke-width:1.6;stroke-linejoin:round}.cq{font-size:5.6px;opacity:.85}.cr{font-size:5.6px;font-weight:700;opacity:.7}
.silueta .detall,.silueta .retol,.silueta .num,.silueta .cami{display:none}.silueta .casc,.silueta .vora{fill:#07090d;stroke:#07090d}.silueta .vora{stroke:#07090d}.silueta .sala{fill:#ffc67c;stroke:#07090d;stroke-width:2.6}.silueta .placa{fill:#07090d;stroke:#07090d}.silueta .tub,.silueta .pal{stroke:#07090d}.silueta .seda{stroke:#e9f4f7}.fons{display:none}.silueta .fons{display:inline}.silueta .planeta{display:none}.silueta .fora{display:none}.silueta .diposit{fill:#c8f6ff}
.sense-cami .cami{display:none}`;

/** Una llavor: el pal i la borla. */
function llavor(x: number, y: number, a: number, l: number, g = 1): string {
  const c = Math.cos(a), s = Math.sin(a), X = x + c * l, Y = y + s * l; let r = ratlla([[x, y], [X, Y]], 'class="pal"');
  for (let i = -4; i <= 4; i++) { const b = a + i * 0.3, q = (7 - Math.abs(i) * 0.35) * g; r += ratlla([[X, Y], [X + Math.cos(b) * q, Y + Math.sin(b) * q]], 'class="pal seda fi"'); } return r + cx(X, Y, 1 * g, 'class="llum"');
}

function dinsSala(s: Sala): string {
  let r = ''; const { x, y, w, h, n } = s, z = (k: number) => rnd(n, k);
  if (s.forma === 'diposit') { const c = x + w / 2, m = y + h / 2; r += `<clipPath id="dip"><circle cx="${c}" cy="${-m}" r="23"/></clipPath><g clip-path="url(#dip)">${capsa(x, y, w, h * 0.74, 'class="aigua"')}`;
    for (let k = 0; k < 5; k++) { const p: [number, number][] = []; for (let i = 0; i <= 24; i++) p.push([x + i * 2, y + h * 0.74 - k * 7 + Math.sin(i * 0.7 + k) * (k ? 0.5 : 0.9)]); r += ratlla(p, `class="ona" opacity="${k ? 0.25 : 1}"`); } return r + '</g>'; }
  if (z(1) < 0.7) { const a = Math.round(w * (0.3 + z(2) * 0.25)), b = Math.max(3, Math.round(h * 0.38)); r += capsa(x + 2 + Math.floor(z(3) * (w - a - 4)), y + h - b - 2, a, b, 'class="finestra"'); }
  const aigua = s.cap === 4 ? z(4) < 0.65 : s.cap === 5 && z(4) < 0.5; if (aigua) { const dalt = z(5) < 0.4, t = Math.round(h * 0.34), m = 3; r += capsa(x + m, dalt ? y + h - 1 - t : y + 0.6, w - 2 * m, t, 'class="aigua"'); r += ratlla([[x + m, dalt ? y + h - 1 - t : y + 0.6 + t], [x + w - m, dalt ? y + h - 1 - t : y + 0.6 + t]], 'class="ona"'); }
  const q = 1 + Math.floor(z(6) * 2.6); for (let i = 0; i < q; i++) { const a = 3 + Math.floor(z(7 + i) * 3), X = x + 2 + Math.floor(z(10 + i) * (w - a - 4)), Y = y + 3 + Math.floor(z(13 + i) * Math.max(1, h - 6)); r += capsa(X, Y, a, 0.9, `class="${s.cap === 2 && i === 0 ? 'cau' : 'lleixa'}"`); }
  if (z(20) < 0.45 && !aigua) r += capsa(x + 3 + Math.floor(z(21) * (w - 7)), y + 0.9, 1.9, 1.9, 'class="caixa"');
  return r + ratlla([[x + 0.6, y + 0.7], [x + w - 0.6, y + 0.7]], 'class="terra"');
}

function dinsPas(q: Pas): string {
  const { x, y, w, h } = q, m = x + w / 2; if (q.tipus === 'porta') return capsa(x - 0.6, y + 0.6, 1.2, 3, 'class="porta"');
  let r = capsa(x, y, w, h, `class="${q.tipus === 'ascensor' && h > 30 ? 'vidre' : 'forat'}"`); const A = q.entra, B = q.surt, torna = A[0] === B[0], puja = B[1] >= A[1];
  if (q.tipus === 'ascensor') { r += ratlla([[m - 1.3, y + 0.5], [m - 1.3, y + h - 0.5]], 'class="ferro fi"') + ratlla([[m + 1.3, y + 0.5], [m + 1.3, y + h - 0.5]], 'class="ferro fi"') + capsa(m - 1.8, y + h * 0.42, 3.6, 3.4, 'class="cabina"') + ratlla([[m - 0.8, y + h * 0.42 + 1.4], [m, y + h * 0.42 + 2.3], [m + 0.8, y + h * 0.42 + 1.4]], 'stroke="#1a1206" stroke-width=".4" fill="none"'); }
  else if (q.tipus === 'escalav') { for (const d of [-0.8, 0.8]) r += ratlla([[m + d, y + 0.4], [m + d, y + h - 1]], 'class="ferro"'); for (let k = y + 1; k < y + h - 1; k += 1) r += ratlla([[m - 0.8, k], [m + 0.8, k]], 'class="ferro fi"'); }
  else if (q.tipus === 'escala' && torna) { // (trams que van i vénen)
    const n = Math.max(2, Math.round((h - 4) / 4.5) * 2), p: [number, number][] = []; const s = A[0] <= x ? 1 : -1, a = s > 0 ? x + 0.8 : x + w - 0.8, b = s > 0 ? x + w - 0.8 : x + 0.8; for (let i = 0; i <= n; i++) p.push([i % 2 ? b : a, y + 0.4 + ((h - 4) * i) / n]); r += ratlla(p, 'class="ferro"'); for (let i = 1; i < n; i++) r += ratlla([[p[i][0] - 0.8, p[i][1]], [p[i][0] + 0.8, p[i][1]]], 'class="ferro"'); }
  else if (q.tipus === 'escala') { const d = Math.max(1, Math.abs(B[1] - A[1])), s = Math.sign(B[0] - A[0]), p: [number, number][] = [[A[0], A[1] + 0.5]], v = puja ? 1 : -1; for (let i = 0; i < d; i++) { const X = A[0] + (s * w * (i + 0.5)) / d; p.push([X, A[1] + 0.5 + v * i], [X, A[1] + 0.5 + v * (i + 1)]); } p.push([B[0], B[1] + 0.5]); r += ratlla(p, 'class="ferro"'); }
  else if (q.tipus === 'plataforma' && torna) { r += ratlla([[m, y + 0.8], [m, y + h - 0.8]], 'class="ferro fi" stroke-dasharray="1 .8"'); for (const k of [0.12, 0.45, 0.76]) r += capsa(m - 2, y + h * k, 4, 0.9, 'class="cabina"'); }
  else if (q.tipus === 'plataforma') { r += ratlla([[x + 1, y + 0.9], [x + w - 1, y + 0.9]], 'class="ferro fi" stroke-dasharray="1 .8"') + capsa(m - 2.4, y + 0.6, 4.8, 0.9, 'class="cabina"'); }
  else if (q.tipus === 'pou') for (let k = y + 1.5; k < y + h - 1.5; k += 2.6) r += ratlla([[m - 1.1, k], [m, k + 1.1], [m + 1.1, k]], 'class="pou"');
  else r += capsa(x + 0.5, y + h - 1.6, w - 1, 1.2, 'class="porta"') + capsa(x + 0.5, y + h / 2, w - 1, 1.2, 'class="porta"') + ratlla([[m, y + 1], [m, y + h / 2 - 1]], 'class="ferro fi"');
  const boca = (p: [number, number]) => capsa(p[0] - 0.45, p[1] + 0.6, 0.9, 2.8, 'class="porta"'); return r + boca(A) + boca(B);
}

/** Tot el planeta al darrere, a la silueta: a contrallum s'entén la forma. */
export function dibuixa(p: Pla, classe = ''): string {
  const [mx, my, mw, mh] = MARC, F = p.flor, o: string[] = [], S = (c: number) => p.sales.filter((s) => s.cap === c), C = cami(p);
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" class="pla ${classe}" viewBox="${mx} ${-my - mh} ${mw} ${mh}"><style>${ESTIL}</style>`);
  o.push('<defs><radialGradient id="planeta"><stop offset=".55" stop-color="#5a4630"/><stop offset=".9" stop-color="#9c7c52"/><stop offset=".97" stop-color="#c9b48e"/><stop offset=".985" stop-color="#ece6da"/><stop offset="1" stop-color="#ece6da" stop-opacity="0"/></radialGradient></defs>');
  o.push(capsa(mx - 900, my - 900, mw + 1800, mh + 1800, 'fill="#05070c"')); for (let i = 0; i < 700; i++) o.push(cx(mx - 300 + rnd(i, 1) * (mw + 600), my - 100 + rnd(i, 2) * (mh + 300), 0.2 + rnd(i, 3) ** 4 * 0.7, `fill="#dfe9f0" opacity="${f(0.25 + rnd(i, 4) * 0.6)}"`));
  o.push(cx(0, -470, 640, 'class="planeta" fill="url(#planeta)"'), cx(0, 150, 262, 'class="fons" fill="url(#planeta)"'));
  // l'arrel: les mànegues que pugen l'aigua dels núvols
  o.push(`<path class="tub" stroke-width="4" d="M0 0C0 30 6 40 2 140"/>`, `<path class="tub" stroke-width="2" d="M-20 -14C-34 6 -30 30 -48 130"/>`, `<path class="tub" stroke-width="2" d="M24 -20C44 0 34 30 54 130"/>`, `<path class="tub" stroke-width="1.3" d="M-36 -34C-60 -20 -54 14 -92 120"/>`, `<path class="tub" stroke-width="1.3" d="M32 -34C62 -22 60 10 98 120"/>`);
  // la flor: les antenes; a dalt ja se n'han anat
  for (let d = -38; d <= 218; d += 8) { if (d > 48 && d < 128) continue; const a = (d * Math.PI) / 180; o.push(llavor(F.x + Math.cos(a) * F.r, F.y + Math.sin(a) * F.r, a, 20 + rnd(d, 5) * 7)); }
  // les fulles: plaques solars com dents
  for (const c of [1, 2]) { const e = c === 1 ? -1 : 1, fora = S(c).slice(0, 6); for (const s of fora) { const ar = e > 0 ? s.x : s.x + s.w, v: [number, number][] = [[ar + e * 2, s.y], [ar + e * (s.w - 1), s.y], [ar - e * 1, s.y - 11]]; o.push(ratlla(v, 'class="placa"').replace('" class', 'Z" class')); for (const t of [0.3, 0.6]) o.push(ratlla([[v[0][0] + (v[2][0] - v[0][0]) * t, v[0][1] + (v[2][1] - v[0][1]) * t], [v[1][0] + (v[2][0] - v[1][0]) * t, v[1][1] + (v[2][1] - v[1][1]) * t]], 'class="detall" stroke="#9db4e6" stroke-width=".3"')); } }
  // el casc: tot el que hi ha, una mica més gros
  const tip = [1, 2].map((c) => { const e = c === 1 ? -1 : 1, s = S(c)[5], t = S(c)[6], g = p.passos.find((q) => q.de === s.n)!, X = e > 0 ? g.x + g.w : g.x; return `M${X} ${-s.y}L${X + e * 16} ${-t.y - 1}L${X} ${-t.y - 4}Z`; }).join('');
  const vidre = p.passos.find((q) => q.tipus === 'ascensor' && q.h > 30), d = [...p.sales.filter((s) => s.forma !== 'fora'), ...p.passos.filter((q) => q.w && q !== vidre).map((q) => ({ ...q, h: q.h + (q.entra[0] === q.surt[0] ? 0 : q.tipus === 'plataforma' ? 6 : 3) }))]   /* (els que van de costat, una mica més alts: si no, queden forats) */.map((q) => `M${q.x} ${-q.y}h${q.w}v${-q.h}h${-q.w}Z`).join('') + tip;
  for (const k of ['vora', 'casc']) o.push(`<path class="${k}" d="${d}"/>`, cx(F.x, F.y, F.r, `class="${k}"`)); if (vidre) o.push(ratlla([[-1, vidre.y + 8], [-1, vidre.y + vidre.h]], 'class="tub" stroke-width="7"'));
  // dins
  for (const s of p.sales) { if (s.forma === 'fora') o.push(capsa(s.x, s.y, s.w, s.h, 'class="fora" rx="8"')); else if (s.forma === 'diposit') { o.push(cx(s.x + s.w / 2, s.y + s.h / 2, 23.4, 'class="sala diposit"'), `<g class="detall">${capsa(s.x, s.entra[1], 10, 3.6, 'class="aigua"')}${capsa(s.x + s.w - 13, s.surt[1] + 0.4, 13, 3.2, 'class="aigua"')}${dinsSala(s)}</g>`); } else o.push(capsa(s.x + 0.3, s.y + 0.3, s.w - 0.6, s.h - 0.6, 'class="sala"'), `<g class="detall">${dinsSala(s)}</g>`); }
  o.push('<g class="detall">'); for (const q of p.passos) o.push(dinsPas(q)); o.push('</g>');
  // les que se'n van
  const [lx, ly] = p.llavor; o.push(llavor(lx - 7, ly - 10, 0.95, 12, 1.3), llavor(lx + 24, ly + 6, 0.7, 9, 0.8), llavor(lx + 54, ly - 6, 0.5, 9, 0.8), llavor(lx + 78, ly + 14, 0.6, 7, 0.6));
  const P = C.map(([x, y]) => [x, y + 1.6] as [number, number]); o.push(ratlla(P, 'class="cami" id="cami"'));
  for (const s of p.sales) o.push(text(s.x + s.w / 2, s.y + s.h / 2 - 1.4, String(s.n), 'class="num"'));
  o.push('<g class="retol">'); for (const c of p.capitols) { const a = `text-anchor="${c.banda}"`; o.push(text(c.rx, c.ry + 8, c.de === c.a ? String(c.de) : `${c.de}–${c.a}`, `class="cr" ${a}`), text(c.rx, c.ry, c.nom, `class="cn" ${a}`), text(c.rx, c.ry - 7, c.que, `class="cq" ${a}`)); }
  // l'escala
  o.push(ratlla([[-225, -48], [-225, -50], [-169.4, -50], [-169.4, -48]], 'class="ferro"'), text(-197, -46, '100 metres', 'class="cq" text-anchor="middle"')); return o.join('') + '</g></svg>';
}

/** Una mostra petita d'un pas, per a la llegenda. */
export function dibuixaPas(tipus: Pas['tipus']): string {
  const q: Pas = tipus === 'porta' ? { tipus, de: 0, x: 5, y: 3, w: 0, h: 3, entra: [5, 3], surt: [5, 3] } : { tipus, de: 0, x: 2, y: 0, w: 6, h: 10, entra: [2, 0], surt: [2, 6] };
  return `<svg class="pla" viewBox="0 -10 10 10">${dinsPas(q)}</svg>`;
}
