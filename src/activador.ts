/**
 * L'activador de la gravetat, igual a Resclosa 90 i a l'Orbital Aqua (ve de l'Orbital): un disc fosc amb un anell de llum i una
 * fletxa que diu cap on cau tot; a la vora, unes marques ataronjades diuen cap on pot anar. Quan qui juga el té a mà i el pot fer
 * servir, s'encén i batega: el llum va i ve del seu color al lila (o al blanc, si ja és lila), sense cops.
 *
 * Mira cap a +z i no porta suport: el que el subjecta a la paret el posa cada joc, que la fondària no és igual.
 */
import * as THREE from 'three';

const LLUM = 1.6;
export interface Activador { o: THREE.Group; fletxa: THREE.Object3D; llum: THREE.MeshStandardMaterial; a: number; /** quant està encès (0..1), a poc a poc */ k: number; base: THREE.Color; pols: THREE.Color }

/** `marques`: els angles (radiants, 0 = avall) cap on pot girar la gravetat; `pols`: el color cap on batega quan s'encén. */
export function fesActivador(marques: number[], color = '#8fd8ff', pols = '#6a2fd6'): Activador {
  const llum = new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: LLUM }), o = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.1, 28), new THREE.MeshStandardMaterial({ color: '#39434d', roughness: 0.45, metalness: 0.8 })); base.rotation.x = Math.PI / 2;
  const an = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 8, 36), llum); an.position.z = 0.06;
  const fletxa = new THREE.Group(), tija = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.3, 0.05), llum), punta = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.17, 3), llum);
  tija.position.y = 0.05; punta.position.y = -0.17; punta.rotation.x = Math.PI; fletxa.add(tija, punta); fletxa.position.z = 0.1;
  const marca = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb668', emissiveIntensity: 2 });
  for (const a of marques) { const q = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), marca); q.position.set(Math.sin(a) * 0.27, -Math.cos(a) * 0.27, 0.07); o.add(q); }
  o.add(base, an, fletxa);
  return { o, fletxa, llum, a: 0, k: 0, base: new THREE.Color(color), pols: new THREE.Color(pols) };
}

/** A cada fotograma: la fletxa gira cap a `angle` per la banda més curta, i el llum batega si `aMa` (el pot fer servir ara). */
export function animaActivador(p: Activador, angle: number, aMa: boolean, t: number, dt: number): void {
  let q = (angle - p.a) % (2 * Math.PI); if (q > Math.PI) q -= 2 * Math.PI; if (q < -Math.PI) q += 2 * Math.PI;
  p.a += q * (1 - Math.exp(-dt * 9)); p.fletxa.rotation.z = p.a;
  p.k += ((aMa ? 1 : 0) - p.k) * (1 - Math.exp(-dt * (aMa ? 3 : 2))); const b = 0.5 - Math.cos(t * 2.6) * 0.5;      // (b: el batec, 0..1; comença pel color de sempre)
  p.llum.emissive.copy(p.base).lerp(p.pols, p.k * (0.3 + b * 0.7)); p.llum.emissiveIntensity = LLUM + p.k * (0.5 + b * 0.5);      // (poca llum de més: si no, la claror ho torna tot blanc)
}
