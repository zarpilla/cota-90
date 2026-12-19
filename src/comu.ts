/**
 * El que Resclosa 90 comparteix amb l'Orbital Aqua (orbita-aqua/, al mateix repo, que ho importa d'aquí): la persona (l'Iri i la Vet, amb tots els
 * seus moviments), el so (també el dels passos: de pedra), l'activador de la gravetat, la marca de qui es porta, les tecles i els botons tàctils, el mòbil (pantalla completa, girar-lo), les estadístiques, l'avís de versió nova i el primer pla (les siluetes de davant). Les regles de cada joc, no: són massa diferents.
 *
 * El que encara no és comú i ho hauria de ser (tecles, mòbil, menús, avisos...): IGUALS.md. Si fas una cosa d'aquestes a un joc, fes-la aquí.
 *
 * Abans de canviar res del que surt d'aquí: `npm run prova` (també el fa la CI abans de publicar). Compara els posats de la
 * persona amb els aprovats; si el canvi és volgut, `npm run prova -- --aprova`. I després, a orbita-aqua/, `npm run build`.
 */
export { Persona, type Gest, type Posat } from './persona.ts';
export { So } from './so.ts';
export { fesActivador, animaActivador, type Activador } from './activador.ts';
export { fesMarca, encenMarca, animaMarca, type Marca } from './marca.ts';
export { Davant } from './davant.ts';
export { CANVIA, TECLES, accioDe, botoTactil, mouMenu, type Accio } from './control.ts';
export { llegint, posaHistoria } from './mon-vesper.ts';
export { moviment, preparaMobil, tactil } from './pantalla.ts';
export { statsFeta, statsJoc, statsJuga, statsSala } from './estadistiques.ts';
export { hiHaNova, recarrega, veDeRecarrega, versioJoc, vigila } from './versio.ts';
export type { Silueta } from './sim.ts';
