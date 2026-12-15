/** En un altre fil, perquè no s'encalli el joc: des d'on és ara, la sala encara té solució? (Vegeu `miraSortida`, a main.ts.) */
import { resol } from './cerca.ts';
import type { Estat, Sala } from './sim.ts';

const MAXIM = 30000;          // estats: si n'hi ha més, no se sap, i no es diu res
self.onmessage = (ev: MessageEvent<{ id: number; sala: Sala; e: Estat }>) => {
  const { id, sala, e } = ev.data, r = resol(sala, e, MAXIM);
  self.postMessage({ id, perduda: !('passos' in r) && !r.tallat });
};
