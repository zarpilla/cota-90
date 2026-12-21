# Cota 90

*Una història de Vesper.*

Joc de puzles de pantalla fixa al món d'Aigua Verne i Vesper: 2D per jugar, diorama 3D per mirar. L'Iri i la Vet entren per
separat en una presa de la Kessel ([guio/argument.md](guio/argument.md)). Són 90 sales en nou capítols, i entre l'un i
l'altre, una escena muda a la portada.

**Es juga gratis al navegador: [malaherbasoft.cat/cota-90](https://malaherbasoft.cat/cota-90/)**

![Portada de Cota 90: una presa tallada pel mig, de vespre, amb un poble sota l'aigua, la Vet al moll de dalt i l'Iri a baix, a la claveguera](captures/cota90-portada.webp)

| | |
|---|---|
| ![Sala 28: l'Iri, penjada d'una canonada sobre un dipòsit d'aigua que fa passar el corrent, i la Vet, al pis de sota](captures/cota90-joc.webp) | ![Sala 9: l'Iri en una cisterna de pedra que s'omple d'aigua, amb les caixes que suren](captures/cota90-joc2.webp) |

## Orbital Aqua

Al mateix repo, a [orbita-aqua/](orbita-aqua/README.md), hi ha l'**Orbital Aqua**, el joc que la segueix (de costat, amb la
gravetat que es gira).

![Portada d'Orbital Aqua: una estació tallada pel mig, amb la Vet a l'entrada i, a sota, el planeta Aqua](captures/orbitalaqua-portada.webp)

| | |
|---|---|
| ![Sala 11: la Vet camina cap per avall pel sostre i empeny una caixa](captures/orbitalaqua-joc.webp) | ![Sala 39: l'Iri empeny una caixa cap a tres raigs vermells, amb la Vet al darrere](captures/orbitalaqua-joc2.webp) |

## Desenvolupament

Cada joc té el seu `package.json`, la seva build i les seves regles; comparteixen el que es veu i se
sent ([src/comu.ts](src/comu.ts): la persona, el so, la marca, la tecla Tab...). El que encara no és comú i ho hauria de ser és a
[IGUALS.md](IGUALS.md): si en fas una a un joc, fes-la per als dos. La CI només publica la 90, i només quan canvia la 90: un canvi que
només toca `orbita-aqua/` no la torna a publicar.

```bash
npm install
npm run dev          # http://localhost:5195  (la portada; ?sala=1-03 obre una sala; ?demo el joc es juga sol; ?escenes, la llista de les obertures i els finals de capítol, i ?escenes=4-final, només aquella (?escenes=1-2 … 7-8, les noves); ?ambient=alba la vesteix diferent)
npm run comprova     # juga les sales que han canviat provant-ho tot: tenen solució? hi ha dreceres? (-- 1-09: només aquesta)
npm run comprova -- --rapid   # en segons: torna a jugar les solucions desades. No mira les dreceres: abans de publicar, la sencera
npm run build
npm run build:itch   # el ZIP per a itch.io, a itch/releases/ (la resta de la pàgina, a itch/page-fields.md)
python3 eines/sons.py; python3 eines/musica.py     # tornen a fer els sons i la música (cal numpy i ffmpeg)
```

Tecles: fletxes, Espai (saltar i enfilar-se), E (rodes, palanques i fusibles), ↓ (deixar-se anar d'una barra; també
E), Q (canviar d'una a l'altra), Z (enrere), R (tornar a
començar), M (so), Esc (portada).

## Què hi ha

- `sales/*.json`: cada sala, sencera. Per fer-ne una de nova només cal un fitxer (l'ordre és el del nom: `1-03-la-caixa` és la tercera del capítol 1).
- `dades/capitols.json`: els capítols: el nom, i `fet`: ja és sencer.
- `dades/materials.json`: de què són els blocs (si suren, quant pesen, si condueixen o reflecteixen).
- `dades/ambients.json`: l'aspecte de cada ambient (materials, llum, finestres, què es veu a fora, decoració; `realca`, de 0 a 1: com de ressaltades surten elles, on la paret és fosca). Cada ambient nou ha de tenir les dues capes de música.
- `src/sim.ts`: les regles, sense dibuix. `src/main.ts`: tecles, dits, anar enrere.
- `src/vista.ts`: el diorama. Es construeix sol a partir del mapa: parets, finestres, canonades, llums i peces.
- `src/camera.ts`: on és la càmera a cada sala, i què hi queda tapat. És a un costat i una mica amunt, però no es gira: el tall de davant es veu recte i sempre al mateix lloc. Si un pis tapa una sortida, hi posa sol un senyal verd al davant.
- `src/davant.ts`: les siluetes de primer pla (a totes les sales, una o dues a cada una: cables, cadenes, llums, roba estesa, joncs...). No han de tapar ningú, ni res que es toqui, ni els cables encesos.
- `src/portada.ts`: la portada, que també és l'escenari de les escenes. `src/peixos.ts`: els peixos del pantà. `src/rierol.ts`: el rierol de la claveguera. `src/cel.ts` i `dades/hores.json`: el cel i els colors de cada hora; si s'hi queda algú mirant, s'hi fa de nit i de dia (per veure'n una, a la consola: `joc.vista.portada.cel.hora = 13`). `src/historia.ts`: les frases i el cartell.
- `src/persona.ts`: els moviments de l'Iri, la Vet i la Juana, calculats en directe. Els models els fa `models/persones.py` (Blender).
- `src/vida.ts`: el que es mou sol a cada sala (peixos, vapor, una rata...). Cada sala diu què hi ha, a `vida`.
- Les escenes del joc (`src/main.ts`, `ACTES`): cada capítol comença amb la que hi porta, i el 9 acaba amb el final; totes es veuen també a `?escenes`. Fitxers: `src/acte.ts`, el que tenen en comú; `src/inici.ts`, l'inici (`?escenes=inici`: entren, i el rètol diu 214); `src/reixes.ts`, de l'1 al 2 (cauen les reixes i el rètol torna a zero); `src/cop.ts`, del 2 al 3 (l'Eruga topa amb la presa); `src/celler.ts`, del 3 al 4 (el muntacàrregues cau i l'Iri arriba a un celler del poble); `src/teulada.ts`, del 4 al 5 (l'Eruga arrenca una teulada); `src/planol.ts`, del 5 al 6 (la Vet agafa el plànol i queda tancada); `src/moll.ts`, del 6 al 7 (podrien marxar, i tornen a entrar); `src/espelma.ts`, del 7 al 8 (la Kessel talla l'aire i la Juana encén una espelma); `src/encalla.ts`, del 8 al 9 (l'aigua baixa i l'Eruga s'encalla al fang); `src/alba.ts`, el final (`?escenes=fi`: el pantà es buida, se'n van amb la Cantimplora i el rètol es queda a zero). `src/soterrani.ts`: el túnel i el celler de sota el poble. `src/eruga.ts`: l'Eruga en volum. `src/alarma.ts`: el rètol i els focus de la Kessel.
- `src/estadistiques.ts`: els avisos anònims al panell de Mala Herba Soft (partides, temps i, de cada sala, qui hi entra, qui demana una pista i qui se'n surt). Ni en local, ni amb `?demo`, `?sala` o `?escenes`.
- `src/so.ts`: el so. Els fitxers són a `public/so`, tots sintetitzats amb `eines/sons.py` i `eines/musica.py`. Cada lloc ressona a la seva manera (`ESPAIS`; a l'Orbital Aqua, segons la mida de la sala; les escenes no, que ja porten el seu ressò), els cops i les caigudes tenen quatre versions (`varia`) i, en girar la gravetat, la música s'enfonsa un instant abans de l'estrebada (`gira`).
- `src/cerca.ts`: prova tot el que es pot fer. El fan servir el comprovador i l'avís de quan et quedes atrapat.

## Idiomes

En català i en anglès. S'obre en l'idioma triat al menú o, si no, en el del navegador (en castellà, surt en català; en qualsevol altre, en anglès). `?lang=ca` i `?lang=en` manen.

- Les sales i els capítols s'escriuen en català, als seus JSON. La traducció de cada nom, frase i pista va a
  `textos/en/sales.json` o `textos/en/capitols.json` («català»: «anglès»).
- Els textos del menú i de l'ajuda són a `textos/ca/joc.json` i `textos/en/joc.json`.
- `npm run textos` diu què falta o què sobra.

## Una sala

- `qui`: `iri`, `vet`, o totes dues (`iri+vet`: la primera surt a la `S` i l'altra a la `s`, i totes dues han d'arribar a una `X`). `ambient`: un dels de `dades/ambients.json`.
- `mapa`: 20×11 caselles. `#` massís, `%` reixeta (s'hi camina, però hi passa la llum), `|` vidre (paret, però hi passa la llum), `-` cable dins de la paret, `=` cable
  a l'aire, `.` buit, `S` entrada, `X` sortida. Qualsevol altra lletra s'explica a `peces`.
- `peces` (els tipus, comentats a `src/sim.ts`):
  - `bloc` (`material`)
  - `roda` (`mou`: basses) i `palanca` (`gravetat`, `mou`: plataformes, `commuta`: raigs)
  - `volant` (`mou`: basses), `comporta` (`buida`: basses) i `roda` amb `vidre`: vegeu «Volants, comportes i la Juana»
  - `juana` i `roda` amb `tap`: vegeu «La Juana i els taps»
  - `clau` (`uneix`: dues basses): una clau de pas (vegeu «Vasos comunicants»)
  - `barra`: l'Iri s'hi penja (vegeu «Què sap fer cadascuna»)
  - `fusible` (`ple`: si n'hi ha un a dins): el corrent només hi passa si és plena
  - `plataforma` (`recorregut`; `sola`: va i ve sense palanca, i s'atura aquests segons a cada punta) i `plat` (contrapès: `parella`, `puja`)
  - `tauler` (massís) i `carro` (`copia`: de cada tauler, cap on va): vegeu «Pantògrafs»
  - `placa`, `motor` i `receptor` (`obre`: reixes), `reixa` (`cal`: `una` o `tot`)
  - `motor` també pot portar `mou`: plataformes soles, que sense corrent no surten (si ja han sortit, acaben el viatge)
  - `font` (corrent) i `raig` (`mena`: `llum` o `camera`, `cap`, `corrent`; `apagat`: al principi no fa llum)
- `basses`: de la columna `x0` a la `x1` (sense incloure-la), i els `nivells` per on passa l'aigua; comença al primer. Si n'hi ha una a sobre de
  l'altra, cadascuna ha de dir el seu `fons` (la y de baix de tot).
- `vida`: com a mínim una cosa de `src/vida.ts` que es mogui. `comprova` es queixa si no n'hi ha cap.
- `frases`: el que es diuen en entrar-hi (`qui`, `diu`). Una o dues, tres com a molt, i sense explicar el puzle.
- `valoracio`: notes d'1 a 5, per comparar sales i revisar-les al final. Són estimacions fins que algú la juga i ho diu: llavors la nota
  s'apunta a `confirmades` (per exemple, `"confirmades": ["dificultat"]`). `comprova` les ensenya totes en una taula, amb la mitjana de cada
  capítol, els passos i els segons de la solució més curta, i una llista de les més fluixes. En desenvolupament (o amb `?notes` a
  l'adreça), la pantalla Sales també les ensenya i s'hi pot ordenar per cada nota; en verd, les confirmades.
  - `dificultat`: 1, ensenya una cosa; 2, fàcil; 3, normal; 4, difícil; 5, la més difícil
  - `originalitat`: si la idea surt en alguna altra sala d'aquí, o en molts altres jocs (1), o no l'hem vista enlloc (5)
  - `sorpresa`: si hi ha un moment de «ah, és això!» (1: es fa sense pensar; 5: es recorda l'endemà)
  - `claredat`: si s'entén què cal aconseguir i què fa cada cosa sense demanar pistes (no és el contrari de difícil)
  - `imatge`: si fa goig i si es mou alguna cosa que valgui la pena mirar
  - `relat`: si serveix a la història (1: podria ser en qualsevol altre capítol)
- `casa` (`x0`, `x1`, `y`): una casa on viu algú, de tres caselles d'alt. Només és dibuix: hi surten la taula, la pissarra i la Juana, i la façana
  la tapa fins que algú arriba al vidre. `trobada` (`y`, `frases`): el que es diuen quan qui juga baixa fins a aquesta alçada.
  Sense `y`, quan ja són totes dues a la sortida: s'ho diuen cara a cara i després surten (`6-10-cara-a-cara`).
- `camera` (opcional): `[dreta, amunt]`, quant se separa la càmera del mig, en caselles. Si no hi és, la tria `src/camera.ts`, i normalment ja
  està bé. `comprova` diu de quin costat es mira cada sala i avisa si una sortida, un comandament, una caixa o qui juga no es veu prou, o si un terra es veu de cantell.
- `davant` (opcional): siluetes entre la càmera i la sala: `biga`, `tub`, `cable`, `cadena`, `arrel`, `alga`, `arc`, `engranatge`, `barana` i
  `fanal`. Cada ambient té les seves: arrels i arcs a les galeries, algues i fanals al poble, cables al nucli. Cap fanal on la llum d'algú sigui la història. Els punts són de la pantalla, en caselles; `z`, com de
  prop és (3 a 7). Només es veuen sobre una part amb llum. `comprova` avisa si tapen res que s'hagi de veure.
- `juntes`: s'hi poden agenollar (vegeu «Agenollar-se»). Cal en totes les sales a partir de la 61.
- `pistes`: surten una a una amb el botó.
- `silenci` (opcional): segons a les fosques i sense música abans d'entrar-hi. Només a les sales grans (la 60, la 80 i la 90).
- `sense_solucio_si_falta`: les peces imprescindibles. Si la sala es pot resoldre sense, `comprova` ho diu: hi ha una drecera.

Mides útils: salta 0,8 caselles amunt i s'enfila a una vora d'una casella; amb embranzida passa un forat de 2, i parada, un
d'1. Amb més d'una casella d'aigua s'ofega. Una caiguda de 3 li fa mal, també a les sales de gravetat. Només és suau (a poc a poc, i no fa mal)
amb la gravetat girada, i la caiguda que fa el gir mateix. Si en girar ja queda de peus a terra (un passadís baix), no se la guarda: la caiguda d'en sortir fa mal com sempre. Empeny una caixa, no dues ni estira. No hi ha vides:
si cau, el joc torna sol a l'últim lloc segur, i amb Z es pot anar enrere tant com es vulgui.

## Vasos comunicants

Surten al capítol 4. Una `clau` uneix dues basses: quan és oberta, l'aigua passa de l'una a l'altra fins que són al mateix nivell; si es torna
a tancar, cadascuna es queda la que té. No se'n perd ni una gota i no n'entra de nova, o sigui que el que falta a un lloc és en un altre. Si hi
ha més d'una clau oberta, s'igualen totes les basses que queden unides. Una bassa amb el terra més amunt que el nivell comú es queda seca.

El joc calcula els nivells a partir de la forma del mapa (compta les caselles buides, graons inclosos; els blocs no desplacen aigua). Les basses
amb clau només poden tenir un nivell, el del principi, i no s'hi pot posar cap `roda`. Una bassa amb sostre pot ser «plena» per sobre del sostre:
com a celler tapat, val. El tub el dibuixa sol `src/vista.ts`, pel camí més curt; cada clau té el seu color.

## Pantògrafs

Surten al capítol 5. Un `tauler` és un tros de terra que fa llum, i copia els passos que s'hi fan: cada cop que algú hi passa d'una casella a
la del costat, els `carro`s que el copien es mouen una casella. `copia` diu cap on quan el pas és a la dreta: `{"T": [1, 0]}` (igual), `[-1, 0]`
(al revés), `[0, 1]` (amunt). Un carro pot copiar dos taulers, un per a cada direcció (`5-10-l-original`), i un tauler pot moure més d'un carro.

- **Entrar al tauler o sortir-ne no compta**, només els passos d'una casella del tauler a una altra. **Els salts tampoc**: és la manera de
  moure's sense moure el carro. En un túnel d'una casella d'alt no es pot saltar, i allà cada pas compta.
- **Si el carro topa** (amb una paret, una caixa o una persona que no porti a sobre), aquell pas es perd. El carro no empeny ni aixafa ningú.
- Un carro porta el que té a sobre (caixes, miralls, persones), fa pes a les plaques, talla la llum i va per sota l'aigua.
- No poden anar en una sala amb `gravetat`. El carril i el color (un per a cada tauler) els posa sol `src/vista.ts`.

## Gàbies

Surten al capítol 6. Qualsevol cosa que es mou (`plataforma`, `carro` o `plat`) pot portar a sobre una gàbia d'una casella: `"gabia": true`. La `s`
(o la `S`) es posa a la casella de sobre del bloc.

- **Qui hi és no en pot sortir**, però arriba amb la mà als comandaments de les caselles del costat: fusibles, rodes, palanques i claus. Va on va la
  gàbia, i surt de la sala quan la gàbia s'atura en una `X`.
- **Per a l'altra és massissa**: no s'hi pot enfilar des de terra, però si hi arriba des de dalt, s'hi pot caminar per sobre.
- La gàbia també topa: necessita dues caselles d'alt. En un `plat` no es comprova, i s'ha de deixar lloc al mapa.
- El passadís de la gàbia, millor de tres caselles d'alt: si no, el sostre tapa mitja porta.

Als contrapesos, **una caixa que sura pesa menys**: si l'aigua l'aguanta, el plat s'atura on queden igualats, a l'alçada que digui l'aigua (`6-05-contrapes`).

## Què sap fer cadascuna

Una cosa cadascuna que l'altra no pot fer. Surten a partir del capítol 2, i són el que fa que a partir del 6 es necessitin.

- **L'Iri es penja** de les barres i canonades marcades amb cintes taronja. S'hi agafa sola si hi salta; avança amb ← →, en surt
  d'un salt amb Espai i es deixa caure amb ↓ o E. De les vores no s'hi penja: s'hi enfila, com sempre. Hi arriba saltant si els
  peus són una fila més avall que la barra, o saltant endavant des d'una vora de la mateixa fila. Penjada no pot tocar res ni empènyer. No pot anar en una sala amb `gravetat`.
- **La Vet porta un fusible**, un de sol. Amb E el treu d'una caixa blava i el posa en una altra; mentre el porta, camina, salta i
  empeny igual. Si treu el que alimenta una cosa, aquella cosa s'atura. El pot treure encara que alguna cosa es mogui; les rodes i
  palanques, en canvi, esperen que tot sigui quiet (tret de les plataformes que van soles).

Les plataformes que van soles tenen un llum a cada punta: fa pampallugues a la punta on s'esperen, més de pressa quan són a punt
de sortir. No surten si algú hi empeny una caixa o s'hi enfila, i s'aturen si alguna cosa els barra el pas: no aixafen ningú. Han
d'esperar-se prou estona (3 segons) perquè no calgui ser ràpid.

Amb dues a la sala: una reixa no es tanca mai a sobre de ningú, i per tant qui és al pas l'aguanta oberta per a l'altra. Es veu
que baixa, el toca, es posa vermella i torna a pujar, i el llum del motor fa pampallugues (només és dibuix: per a les regles, no s'ha mogut). Si no
ha de poder ser, calen dues reixes seguides amb lletres diferents (vegeu `7-06-juntes`).

## Volants, comportes i la Juana

Surten al capítol 8. Totes tres mouen basses, i cada una ho fa d'una manera:

- **`volant`**: mentre algú l'aguanta (E), les basses van al segon nivell; si el deixa anar, tornen al primer. Qui l'aguanta s'hi queda quan
  es canvia a l'altra, i el deixa anar si camina, salta, s'agenolla o torna a prémer E. Una bassa no pot anar amb volant i amb roda.
- **`comporta`**: s'obre un sol cop. Les basses de `buida` van a l'últim nivell i ja no en tornen. També pot buidar un `motor` (quan li arriba
  corrent) o un `fusible` (quan s'omple: la bústia de la sala 80). Si una bassa té comporta, l'últim nivell és només seu: les rodes fan
  el tomb pels altres.
- **`roda` amb `vidre: true`**: no es veu cap roda. S'hi pica al vidre de la casa de la Juana (`casa`), i ella gira la clau que té a dins.

Una caixa de fusible coberta d'aigua condueix encara que sigui buida (sala 79): quan la sala s'asseca, el corrent es talla.

## La Juana i els taps

Surten al capítol 9.

- **La Juana** (peça `juana`: d'on surt) no la porta ningú. Amb E, si no hi ha res a mà, la que es porta la crida i ella camina fins a la seva
  columna, encara que sigui en un altre pis. Sempre va per pla: no salta, no puja ni baixa cap graó, no empeny caixes i no entra a l'aigua
  de més de 0,35. On no pot més, s'hi queda. Pesa 1, com les altres, i també ha d'arribar a una `X`.
- **`roda` amb `tap: true`**: passa la bassa al nivell següent, i a l'últim s'acaba. Es veu blava, i grisa quan ja no en queda.

Per fer-la passar: caixes que suren arran de terra (nivell = terra − 0,7), plats i plataformes. Una caixa que sura no pesa; si l'aigua se'n va,
sí (`9-08`). El cercador té el gest `crida`. Amb la Juana hi ha molts més estats: si una sala passa de 150.000, cal simplificar-la.

## Agenollar-se

Amb ↓ (a les sales amb `juntes`, a partir del capítol 7), la que es porta s'agenolla i s'hi queda quan es canvia a l'altra. Es posa
dreta tan bon punt camina, salta o fa anar una cosa. Agenollada fa tres coses:

- **D'escala.** Al peu d'una paret de dues caselles, l'altra hi puja per sobre. Han de ser a la mateixa alçada.
- **Dona la mà.** Agenollada a dalt, a la vora, l'altra s'enfila des de dues caselles més avall.
- **Es fa petita.** Les càmeres que miren de costat li passen per sobre. Les que miren avall la veuen igual.

Coses que cal saber per dissenyar-hi: una paret de dues caselles sempre es pot passar si totes dues hi són juntes, i no se'n pot tornar si hi baixa una de sola.
Una paret de tres es passa amb una caixa a sota de cadascuna; damunt d'una mateixa caixa no hi ha lloc per a totes dues. Qui s'agenolla
al pas d'una reixa l'aguanta oberta i, si és a la vora, hi pot donar la mà. Entremig no hi pot haver cap sostre. Si l'aigua li arriba a la cara, s'aixeca sola.

