/**
 * Una porta que s'hauria de tancar i no pot, perquè hi ha algú a sota: igual a Cota 90 i a l'Orbital Aqua. Per a les regles sempre ha
 * estat oberta; això només és com es veu. Arrenca, s'encalla de seguida ben amunt (crac, i es posa vermella) i recula. Fins on baixa es
 * decideix un sol cop, quan arrenca: encara que qui és a sota salti, la porta no el segueix ni el toca.
 */
const LLUNY = 2.25;                // quant de lloc deixa a sobre del cap: dues persones i mitja
const BAIXA = [0.14, 0.9];         // el mínim que baixa, que es vegi que ho prova, i el màxim
export const ENCALLA = 0.32;       // quanta estona es queda encallada, tremolant, abans de recular
export const BAIXANT = 4.5, RECULA = 6;      // caselles per segon; i com de ràpid torna a pujar

/** Quantes caselles baixa, si de la punta de la porta oberta al cap de qui és a sota n'hi ha `lloc`. */
export const quantBaixa = (lloc: number): number => Math.min(Math.max(0, lloc) / 2, Math.max(BAIXA[0], Math.min(BAIXA[1], lloc - LLUNY)));
/** La sotragada de quan s'encalla, `t` segons després: només cap amunt, mai cap a qui és a sota. */
export const sotragada = (t: number): number => 0.07 * Math.exp(-t * 11) * Math.abs(Math.sin(t * 38));
