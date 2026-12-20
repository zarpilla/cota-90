/**
 * «Així, la sala ja no té solució»: ho mira un altre fil (sortida.ts de cada joc) tan bon punt canvia alguna cosa, i ho diu de seguida que ho sap.
 * Comú amb l'Orbital Aqua. D'una sala perduda no se'n surt jugant: l'avís es queda fins que es torna enrere, i una resposta val encara que
 * mentrestant qui juga s'hagi mogut. Quan està perduda queda poc per provar i la cerca acaba de seguida; si encara té solució pot trigar, i
 * llavors un canvi nou passa al davant.
 */
const MARGE = 1500;          // ms que es deixa a la cerca d'abans abans de passar a la d'ara

export class Vigila<M extends object> {
  perduda = false;
  private fil: Worker | null = null; private id = 0; private desDe = 0; private enCurs = false; private pendent = false; private coses = ''; private lloc = '';
  constructor(private crea: () => Worker, private avisa: () => void) {}

  /** S'ha tornat enrere o s'ha canviat de sala: el que se sabia ja no val. */
  oblida(): void { this.perduda = this.pendent = false; this.coses = this.lloc = ''; this.id++; }

  /** A cada pas que tot és quiet. `coses`: el que fa canviar la sala (caixes, reixes, a quina alçada són...). `lloc`: on són elles, que només
   *  es mira quan s'aturen (`aturada`). `estat`: el que se li envia al fil. */
  mira(coses: string, lloc: string, aturada: boolean, estat: () => M): void {
    if (this.perduda) return;
    if (coses !== this.coses) { this.coses = coses; this.pendent = true; }
    else if (aturada && !this.enCurs && lloc !== this.lloc) this.pendent = true;
    if (!this.pendent || (this.enCurs && performance.now() - this.desDe < MARGE)) return;
    if (this.enCurs) { this.fil?.terminate(); this.fil = null; }
    if (!this.fil) {
      this.fil = this.crea();
      this.fil.onmessage = (ev: MessageEvent<{ id: number; perduda: boolean }>) => { this.enCurs = false; if (ev.data.id === this.id && ev.data.perduda) { this.perduda = true; this.avisa(); } };
    }
    this.pendent = false; this.enCurs = true; this.lloc = lloc; this.desDe = performance.now(); this.fil.postMessage({ id: ++this.id, ...estat() });
  }
}
