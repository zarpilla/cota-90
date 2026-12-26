/**
 * L'estació sencera és una sola escena, feta de desenes de milers de peces petites. Pintar-la peça a peça ofega la CPU d'un mòbil encara que només
 * se'n vegi una sala. Aquí, en acabar de construir-la:
 * - `ajunta`: tot el que no es mou i és del mateix material es fon en una malla per cada tros de l'estació; i el que es mou (una caixa, una porta, un llum) es fon
 *   per dins, en una malla per material.
 * - `Trossos`: el que és lluny de la càmera surt de l'escena, i hi torna quan s'hi acosta. Al mapa hi és tot.
 */
import * as THREE from 'three';

/** La mida dels trossos en què es parteix el que no es mou (caselles). */ const TROS = 14;
/** Quant més enllà de la vista hi ha de ser tot: el que fa ombra cap endins i el que es veu de biaix al fons. */ const MARGE = 5;
/** Al mapa, el que faria menys píxels que això no es pinta. */ const PIXELS = 3;
/** Una malla més gran que això ja va prou junta. */ const GRAN = 4000;

const esFon = (o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => {
  if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || Array.isArray(o.material) || o.material.transparent || o.material instanceof THREE.ShaderMaterial || !o.frustumCulled) return false;
  const g = o.geometry as THREE.BufferGeometry, a = g.attributes; return !!a.normal && !a.color && a.position.count < GRAN;
};

/** Moltes malles d'un mateix material en una de sola, amb les coordenades de `matrius`. */
function fon(os: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[], matrius: THREE.Matrix4[]): THREE.Mesh {
  let nv = 0, ni = 0; for (const { geometry: g } of os) { nv += g.attributes.position.count; ni += g.index?.count ?? g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let p = 0, i = 0;
  os.forEach(({ geometry: g }, k) => {
    const { position, normal, uv } = g.attributes, M = matrius[k], n = position.count; nm.getNormalMatrix(M);
    for (let j = 0; j < n; j++) { v.fromBufferAttribute(position, j).applyMatrix4(M).toArray(P, (p + j) * 3); v.fromBufferAttribute(normal, j).applyNormalMatrix(nm).toArray(N, (p + j) * 3); if (uv) { U[(p + j) * 2] = uv.getX(j); U[(p + j) * 2 + 1] = uv.getY(j); } }
    // (una peça emmirallada té les cares al revés)
    const m = g.index?.count ?? n, gira = M.determinant() < 0; for (let j = 0; j < m; j++) { const q = gira ? j - (j % 3) + (2 - (j % 3)) : j; I[i++] = p + (g.index ? g.index.getX(q) : q); } p += n;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const o = new THREE.Mesh(g, os[0].material); o.castShadow = os[0].castShadow; o.receiveShadow = os[0].receiveShadow; o.renderOrder = os[0].renderOrder; o.matrixAutoUpdate = false; return o;
}

/**
 * Fon el que penja d'`arrel`. `vius`: tot el que el joc mou, encongeix o amaga: es queda com és, i el que porta a dins es fon amb ell. `salta`: el que no s'ha de tocar.
 * Si `arrel` és l'escena, el que no es mou es parteix en trossos.
 */
export function ajunta(arrel: THREE.Object3D, vius: ReadonlySet<THREE.Object3D> = new Set(), salta: ReadonlySet<THREE.Object3D> = new Set()): void {
  arrel.updateMatrixWorld(true);
  type Pila = { os: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]; ms: THREE.Matrix4[] };
  const piles = new Map<THREE.Object3D, Map<string, Pila>>(), buits: THREE.Object3D[] = [];
  const mira = (o: THREE.Object3D, ancora: THREE.Object3D, inv: THREE.Matrix4): void => {
    if (salta.has(o)) return;
    if (o !== arrel && (vius.has(o) || !o.visible)) { ancora = o; inv = o.matrixWorld.clone().invert(); }
    else if (o !== arrel && esFon(o) && !o.children.length) {
      const M = inv.clone().multiply(o.matrixWorld), e = M.elements, tros = ancora === arrel && arrel instanceof THREE.Scene ? `${Math.floor(e[12] / TROS)},${Math.floor(e[13] / TROS)}` : '', clau = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, tros].join();
      let q = piles.get(ancora); if (!q) piles.set(ancora, (q = new Map())); let l = q.get(clau); if (!l) q.set(clau, (l = { os: [], ms: [] })); l.os.push(o); l.ms.push(M); return;
    } else if (o !== arrel && o instanceof THREE.Group) buits.push(o);
    for (const f of o.children) mira(f, ancora, inv);
  };
  mira(arrel, arrel, arrel.matrixWorld.clone().invert());
  for (const [ancora, q] of piles) for (const { os, ms } of q.values()) { if (os.length < 2) continue; const o = fon(os, ms); for (const v of os) v.parent!.remove(v); ancora.add(o); }
  for (const o of buits.reverse()) if (!o.children.length) o.removeFromParent();      // (els grups que s'han quedat sense res)
}

type Zona = { o: THREE.Object3D; x0: number; x1: number; y0: number; y1: number; hi: boolean };
export class Trossos {
  private zones: Zona[] = []; private v = [-Infinity, Infinity, -Infinity, Infinity];
  /** `sempre`: el que no surt mai de l'escena. `on`: on és el que va canviant de lloc (si no, on és ara). */
  constructor(private escena: THREE.Scene, sempre: ReadonlySet<THREE.Object3D>, on: ReadonlyMap<THREE.Object3D, readonly [number, number, number, number]>) {
    escena.updateMatrixWorld(true); const b = new THREE.Box3();
    for (const o of escena.children) {
      // (els llums, sempre: si el nombre de llums canvia, Three.js torna a compilar tots els materials)
      let llum = false; o.traverse((q) => { llum ||= q instanceof THREE.Light; }); if (llum || sempre.has(o)) continue;
      const q = on.get(o); if (q) { this.zones.push({ o, x0: q[0], x1: q[1], y0: q[2], y1: q[3], hi: true }); continue; }
      b.setFromObject(o); if (!b.isEmpty()) this.zones.push({ o, x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, hi: true });
    }
  }
  private minim = 0;      // (caselles que ha de fer una cosa perquè es vegi)
  /** Si el que hi ha a (x, y), d'una casella, és a la vista, o a prop. */
  aprop(x: number, y: number): boolean { if (this.minim > 1) return false; const [x0, x1, y0, y1] = this.v; return x > x0 && x < x1 && y > y0 && y < y1; }
  /** Si un tros del rectangle és a la vista, o a prop. */
  toca(z: { x0: number; x1: number; y0: number; y1: number }): boolean { const [x0, x1, y0, y1] = this.v; return z.x1 > x0 && z.x0 < x1 && z.y1 > y0 && z.y0 < y1; }
  /** La càmera mira a (cx, cy) i s'hi veuen `w` per `h` caselles, en `alt` píxels. */
  mira(cx: number, cy: number, w: number, h: number, alt: number): void {
    this.minim = (PIXELS * h) / alt;
    this.v = [cx - w / 2 - MARGE, cx + w / 2 + MARGE, cy - h / 2 - MARGE, cy + h / 2 + MARGE];
    for (const z of this.zones) { const hi = this.toca(z) && Math.max(z.x1 - z.x0, z.y1 - z.y0) > this.minim; if (hi === z.hi) continue; z.hi = hi; if (hi) this.escena.add(z.o); else this.escena.remove(z.o); }
  }
}
