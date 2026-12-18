/**
 * El que Resclosa 90 comparteix amb l'Orbital Aqua (orbita-aqua/, al mateix repo, que ho importa d'aquí): la persona (l'Iri i la Vet, amb tots els
 * seus moviments), el so (també el dels passos: de pedra), l'activador de la gravetat i el primer pla (les siluetes de davant). Les regles de cada joc, no: són massa diferents.
 *
 * Abans de canviar res del que surt d'aquí: `npm run prova` (també el fa la CI abans de publicar). Compara els posats de la
 * persona amb els aprovats; si el canvi és volgut, `npm run prova -- --aprova`. I després, a orbita-aqua/, `npm run build`.
 */
export { Persona, type Gest, type Posat } from './persona.ts';
export { So } from './so.ts';
export { fesActivador, animaActivador, type Activador } from './activador.ts';
export { Davant } from './davant.ts';
export type { Silueta } from './sim.ts';
