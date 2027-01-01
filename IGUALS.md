# El que ha de ser igual a Cota 90 i a l'Orbital Aqua

Els dos jocs són al mateix repo perquè el que no són regles (com es mou la persona, el so, les tecles, el mòbil, els menús, els avisos...)
**es faci un sol cop**. Les regles i els trencaclosques, no: `src/sim.ts` i `orbita-aqua/src/mon.ts` són diferents a posta.

**Regla:** si afegeixes o canvies una cosa d'aquestes a un joc, posa-la a `src/comu.ts` (o a un mòdul que s'hi exporti) i fes-la servir
als dos. Si de moment només va a un, apunta-la aquí a «Per fer».

R = Cota 90 (`src/`), O = Orbital Aqua (`orbita-aqua/src/`). Llista feta el 2026-12-18 llegint el codi; cal comprovar cada punt abans de fer-lo.

## Ja comú

- La persona (`persona.ts`), el so (`so.ts`), l'activador de la gravetat (`activador.ts`), el ventilador i la pantalla de paret (`ginys.ts`).
- El primer pla (`davant.ts`) només és a R: a O es va treure el 2026-12-19, perquè amb el mapa continu les siluetes es veien tallades. El que es mou sol a cada sala (`vida`), als dos, cadascun amb el seu `vida.ts`: a O va amb la gravetat.
- La marca de qui es porta quan són dues (`marca.ts`), des del 2026-12-18. Abans només la tenia R.
- Les tecles (`control.ts`), des del 2026-12-18: una sola taula per `ev.code` (fletxes o WASD, Espai, E o Enter, Tab, Z o Retrocés, R, M). Cada joc decideix què fa cada acció: a R, ↑ salta i ↓ s'ajup; a O, ↑ i ↓ caminen per les parets. Abans R canviava de persona amb la Q i O amb la C; ara tots dos amb el Tab.
- Fletxes i WS per moure's pels menús (`mouMenu`); M també a la portada d'O.
- Els botons tàctils (`botoTactil` i l'aspecte, a `comu.css`). A O: creu de fletxes, Salta, Usa i, a dalt, Canvia.
- La pantalla completa en horitzontal i l'avís de girar el mòbil (`pantalla.ts`, `#gira`, `comu.css`).
- A O: sense menú del botó dret, Ctrl/Cmd/Alt per al navegador, Enter/Espai per al botó enfocat, el so que calla amb la pestanya amagada i es desperta amb un toc, i N/P i `window.joc` només en desenvolupament.
- La sacsejada de la càmera i la pols ja fan el mateix (cadascun amb el seu codi). La sacsejada es redueix si el sistema demana menys moviment (`moviment()`, de `pantalla.ts`), als dos jocs.
- El color del nom de qui parla (Iri taronja, Vet blau, Juana verd), a `comu.css`.
- Esc: so `canvi` i fos a negre abans de la portada (`#vel`). El canvi de persona també sona amb `canvi` a O, com a R.
- Les estadístiques (`estadistiques.ts`, `statsJoc`): O envia `orbital-aqua`, amb les sales pel nom del fitxer del tram (`310-la-resclosa`). Res no surt de localhost, de `?tram` ni de `?prototip`. **Falta:** posar `orbital-aqua` a panell/src/games.ts (amb `rooms: true`, com la 90) i a l'avís legal quan es publiqui.
- L'avís de versió nova (`versio.ts`, `versioJoc`, `versio.txt` a la compilació): a O es recarrega a la portada o en passar de sala, i continua on era.
- Què es desa: a O, com a R, les sales fetes, el temps i els enreres de tota la partida (a més d'on és i on ha arribat).
- Les pantalles (CSS a `comu.css`): la de càrrega (`#carrega`), la del final (`#fi`: temps, enreres i crèdits; a O, «Fins aquí, de moment» mentre l'estació no és sencera) i la pista (`#pista`).
- La barra d'ajuda: el Tab només quan són dues (`#a-canvia`, `body.dues`) i amagada mentre parlen (`body.parlen`).
- La llista de sales, per capítols i amb «feta» (a O, els capítols són els del plànol, `estacio/pla.ts`).
- «Història», a la portada (`mon-vesper.ts`, text a `textos/mon.json`, `#historia` a `comu.css`), des del 2026-12-19: el món de Vesper joc per joc, l'especulació i Mala Herba Soft. Quan l'Orbital Aqua s'enllaci a la web, afegir-lo a `OBERTS`. Vesper (`game/mon.json`, `vol/src/historia.ts`) i Aigua Verne (`game/mon.json`, `adapters/benne/runtime/mon-vesper.ts`) en porten una còpia: si canvia el text o `OBERTS`, a tots.
- El botó de pistes (💡), amb les pistes de cada sala (`pistes` al JSON). A O, el camp ja hi és (`pistes` del tram, traduïble a textos/en/trams.json), però **encara no hi ha cap pista escrita**: sense pistes, el botó no es veu.
- Els comodins (`comodi.ts`, `#mostrada` a `comu.css`), des del 2026-12-19: un per començar i un cada deu sales; després de l'última pista, el joc fa la sala sol. Cada joc juga la solució a la seva manera: R té les tecles desades (`eines/solucions.json`); O té accions, i `demostra.ts` les passa a tecles i comprova que encara guanyen.
- Accessibilitat a O: `aria-live` a `#frase`, `role="status"` a `#avis` i `data-nom` a les sales. O també té una icona pròpia.
- Quan una ja és a la sortida i a l'altra només li cal caminar pel mateix pla, hi va sola (`vaSola` i `potAnarSola`, a `sim.ts` i a `mon.ts`), a R des del 2026-12-19. Cada joc ho prova amb les seves regles; qualsevol tecla ho atura.
- La porta que no es pot tancar perquè hi ha algú a sota (`encallada.ts`), des del 2027-01-01: baixa fins a dues persones i mitja per sobre del cap, s'encalla i s'hi queda, provant-ho de tant en tant, fins que no hi ha ningú. Només és com es veu: per a les regles continua oberta. R, a més, es posa vermella.

## Per fer

### Tecles
- [x] **Z mantinguda per tirar enrere**: O continua anant pas a pas (decidit 2026-12-18), però ara amb la vora blava (`#enrere`) i el so de R (`enrere_bucle`). Al mòbil, O té el botó de la barra de dalt (un pas per toc) i no el d'R, que es manté premut.

### Pantalles i menús
- [ ] **Pistes a O:** escriure-les (2 o 3 per sala, de menys a més) i que la primera s'obri sola, com a R al cap de 12 s si no s'ha provat el que és clau. A O caldria decidir què vol dir «el que és clau».
- [x] ~~**Fos entre sales** (`#vel`)~~: no s'hi aplica. A O l'estació és un sol mapa, sense talls (una regla de l'usuari): d'una sala a l'altra s'hi va caminant.
- [ ] **Quines sales s'obren a la llista:** R obre les fetes i la següent; O, fins on s'ha arribat. A O tot és un camí, i en surt el mateix, tret que es facin sales noves al mig. De moment no es toca (2026-12-18).

### Sistemes
- [x] **L'avís de per què has de tornar**: cada vegada, als dos (decidit 2026-12-18; R ja no fa servir `partida.mals`).
- [x] **Avís d'encallada** («sense sortida: mantén Z o prem R»): a O, com a R, un altre fil (`orbita-aqua/src/sortida.ts`) busca una sortida quan fa un segon que no es mou res. La cerca és `orbita-aqua/src/cerca.ts`, la mateixa del comprovador (`eines/comprova.ts`). Com es detecta no pot ser comú: les regles de cada joc són diferents.

- [x] **Qualitat automàtica i `?fps`** (`qualitat.ts` i `mesura.ts`): a tots dos (2026-12-26). A O no hi ha halos, i el graó només canvia la resolució i l'ombra.

### Detalls
- [x] **Ressaltar el que es fa servir** en estirar una palanca (R `vista.haTocat`): a O els polsadors de gravetat ja es tornen liles, i n'hi ha prou (2026-12-18). R no es toca.

## Altres

- `npm run prova` (els posats de la persona) falla en aquest ordinador el 2026-12-18 en carregar `models/*.glb` des del Chrome sense finestra («Failed to fetch»), tot i que el servidor els serveix bé. Cal mirar-ho.
