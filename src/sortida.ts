/** En un altre fil, perquè no s'encalli el joc: des d'on és ara, la sala encara té solució? (Vegeu `miraSortida`, a main.ts.) */
import { perduda } from './perduda.ts';
import type { Estat, Sala } from './sim.ts';

// (maxim, estats: si n'hi ha més, no se sap, i no es diu res. En un aparell tàctil, menys: la cerca escalfa, i frena el joc)
self.onmessage = (ev: MessageEvent<{ id: number; sala: Sala; e: Estat; maxim: number }>) => { const { id, sala, e, maxim } = ev.data; self.postMessage({ id, perduda: perduda(sala, e, maxim) }); };
