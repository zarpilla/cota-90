/**
 * Els ginys de paret que es mouen sols, comuns a Resclosa 90 (vida.ts) i a l'Orbital Aqua (orbita-aqua/src/vida.ts): un ventilador i una
 * pantalla. Es fan amb el fons a z = 0; qui els fa servir els posa a lloc i en crida `pinta` a cada fotograma.
 */
import * as THREE from 'three';

type Mats = Record<'ferro' | 'fosc' | 'negre', THREE.Material>;
export interface Giny { o: THREE.Group; pinta: (t: number, dt: number) => void }

export const poli = (p: number[][]) => new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))));
export const pla = (color: string, opacity = 1, suma = false) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1 || suma, opacity, depthWrite: opacity === 1 && !suma, side: THREE.DoubleSide, fog: false, blending: suma ? THREE.AdditiveBlending : THREE.NormalBlending });
/** Un feix de llum, que s'apaga cap als costats i cap a la punta. */
export function feix(llarg: number, obre: number, color: string, opacity: number): THREE.Mesh {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, llarg * 0.55, obre, 0, llarg * 0.5, 0, 0, llarg * 0.55, -obre, 0, llarg, 0, 0], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 0, 0, 0, 0.55, 0.55, 0.55, 0, 0, 0, 0, 0, 0], 3)); g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]);
  const m = pla(color, opacity, true); m.vertexColors = true; return new THREE.Mesh(g, m);
}

/** Un ventilador de 0,8 de radi, amb la claror de darrere que passa entre les pales. Gira més de pressa o més a poc a poc, a estones. */
export function fesVentilador(mats: Mats, darrere: string, claror: string): Giny {
  const g = new THREE.Group();
  const fons = new THREE.Mesh(new THREE.CircleGeometry(0.66, 30), pla(darrere)); g.add(fons);
  const ar = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.1, 10, 36), mats.ferro); ar.castShadow = true; g.add(ar);
  const pales = new THREE.Group(); pales.position.z = 0.06; g.add(pales); for (let i = 0; i < 5; i++) { const a = new THREE.Mesh(poli([[0.06, -0.05], [0.62, -0.24], [0.64, 0.14], [0.06, 0.09]]), mats.negre); a.rotation.z = (i * Math.PI * 2) / 5; pales.add(a); }
  for (let k = -2; k <= 2; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, Math.sqrt(0.46 - (k * 0.24) ** 2) * 2, 0.03), mats.fosc); b.position.set(k * 0.24, 0, 0.14); g.add(b); }
  const raig = new THREE.Group(); raig.position.set(0, 0, 0.2); for (let i = 0; i < 5; i++) { const a = feix(3, 0.45, claror, 0.1); a.rotation.z = (i * Math.PI * 2) / 5; raig.add(a); } g.add(raig);
  return { o: g, pinta: (t, dt) => { pales.rotation.z -= (2.4 + Math.sin(t * 0.23) * 1.6) * dt; raig.rotation.z = pales.rotation.z + 0.6; } };
}

/** Una pantalla d'1,35 x 0,9 (per `k`), amb una ona i unes barres que es mouen. */
export function fesPantalla(mats: Mats, k = 1): Giny {
  const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = c.getContext('2d')!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; const caixa = new THREE.Mesh(new THREE.BoxGeometry(1.35 * k, 0.9 * k, 0.22), mats.fosc); caixa.position.set(0, 0, 0.1); caixa.castShadow = true;
  const v = new THREE.Mesh(new THREE.PlaneGeometry(1.2 * k, 0.75 * k), new THREE.MeshBasicMaterial({ map: tex })); v.position.set(0, 0, 0.215); const o = new THREE.Group(); o.add(caixa, v); let seg = 0;
  return { o, pinta: (t, dt) => { seg -= dt; if (seg > 0) return; seg = 0.1; x.fillStyle = '#071512'; x.fillRect(0, 0, 128, 80); x.strokeStyle = '#5affc0'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= 128; i += 4) x.lineTo(i, 34 + Math.sin(i * 0.09 + t * 2) * 10 + Math.sin(i * 0.31 - t * 3.3) * 5); x.stroke(); x.fillStyle = '#2f8f6c'; for (let i = 0; i < 10; i++) x.fillRect(8 + i * 12, 74 - (8 + Math.abs(Math.sin(t * 0.7 + i * 1.7)) * 12), 8, 20); x.fillStyle = '#0006'; for (let i = 0; i < 80; i += 3) x.fillRect(0, i, 128, 1); if (Math.random() < 0.04) { x.fillStyle = '#bfffe640'; x.fillRect(0, Math.random() * 80, 128, 6); } tex.needsUpdate = true; } };
}
