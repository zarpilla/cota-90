/**
 * La marca de qui es porta quan són dues, igual a Resclosa 90 i a l'Orbital Aqua (ve de la 90): un triangle clar a sobre del cap,
 * de punta cap a ella, que gira a poc a poc i balla una mica. En canviar s'encén i creix, i després es queda tènue.
 */
import * as THREE from 'three';

export interface Marca { o: THREE.Mesh; /** quant està encesa (2,5 en canviar, i baixa a poc a poc) */ k: number }

export function fesMarca(): Marca {
  const o = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.13, 4), new THREE.MeshBasicMaterial({ color: '#ffe2a8', transparent: true, fog: false }));
  o.visible = false; return { o, k: 0 };
}

/** S'encén: en canviar de persona, o en començar un tram amb totes dues. */
export function encenMarca(m: Marca): void { m.k = 2.5; }

const Y = new THREE.Vector3(0, 1, 0), dalt = new THREE.Vector3(), gir = new THREE.Quaternion(), cap = new THREE.Quaternion();
/** Cada fotograma. (x, y): el mig del cos, a 0,45 dels peus; (ux, uy): cap amunt per a ella (unitari); z: la fondària. */
export function animaMarca(m: Marca, visible: boolean, x: number, y: number, ux: number, uy: number, z: number, t: number, dt: number): void {
  m.k = Math.max(0, m.k - dt); m.o.visible = visible; if (!visible) return;
  const d = 0.72 + Math.sin(t * 3.5) * 0.03; m.o.position.set(x + ux * d, y + uy * d, z);
  dalt.set(-ux, -uy, 0); cap.setFromUnitVectors(Y, dalt); gir.setFromAxisAngle(Y, t * 1.5); m.o.quaternion.copy(cap).multiply(gir);      // (de punta cap a ella, i girant sobre si mateixa)
  (m.o.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.min(1, m.k) * 0.65; m.o.scale.setScalar(1 + Math.max(0, m.k - 1.9) * 1.6);
}
