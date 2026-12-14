# Resclosa Kessel

Joc de puzles de pantalla fixa al món d'Aigua Verne i Vesper: 2D per jugar, diorama 3D per mirar. L'Iri i la Vet entren per
separat en una resclosa de la Kessel ([guio/argument.md](guio/argument.md)). Els capítols 1, 2 i 3 (trenta sales) són sencers, amb
obertura i final. Hi ha 6 sales més, de prova, dels capítols que vindran. N'hi haurà unes 100.

```bash
npm install
npm run dev          # http://localhost:5195  (la portada; ?sala=1-03 obre una sala; ?demo el joc es juga sol; ?ambient=alba la vesteix diferent)
npm run comprova     # juga les sales que han canviat provant-ho tot: tenen solució? hi ha dreceres? (-- 1-09: només aquesta)
npm run build
python3 eines/sons.py; python3 eines/musica.py     # tornen a fer els sons i la música (cal numpy i ffmpeg)
```

Tecles: fletxes, Espai (saltar i enfilar-se), E (rodes, palanques i fusibles), ↓ (deixar-se anar d'una barra; també
E), Q (canviar d'una a l'altra), Z (enrere), R (tornar a
començar), M (so), Esc (portada).

## Què hi ha

- `sales/*.json`: cada sala, sencera. Per fer-ne una de nova només cal un fitxer (l'ordre és el del nom: `1-03-la-caixa` és la tercera del capítol 1).
- `dades/capitols.json`: els capítols. `fet`: ja és sencer. `obertura` i `final`: què s'hi diu, i on mira la càmera (`on`: `moll`,
  `claveguera`, `fons`, `presa`, `prop`: el fons amb la Draga passant a tocar) i què hi passa (`fa`: `obre`, `tanca`, `tremola`, `falla`: la finestra encesa fa pampallugues).
- `dades/materials.json`: de què són els blocs (si suren, quant pesen, si condueixen o reflecteixen).
- `dades/ambients.json`: l'aspecte de cada ambient (materials, llum, finestres, què es veu a fora, decoració).
- `src/sim.ts`: les regles, sense dibuix. `src/main.ts`: tecles, dits, anar enrere.
- `src/vista.ts`: el diorama. Es construeix sol a partir del mapa: parets, finestres, canonades, llums i peces.
- `src/portada.ts`: la portada, que també és l'escenari de l'obertura i del final. `src/historia.ts`: les frases i el cartell.
- `src/persona.ts`: els moviments de l'Iri i la Vet, calculats en directe. Els models els fa `models/persones.py` (Blender).
- `src/vida.ts`: el que es mou sol a cada sala (peixos, vapor, una rata...). Cada sala diu què hi ha, a `vida`.
- `src/so.ts`: el so. Els fitxers són a `public/so`, tots sintetitzats amb `eines/sons.py` i `eines/musica.py`.
- `src/cerca.ts`: prova tot el que es pot fer. El fan servir el comprovador i l'avís de quan et quedes atrapat.

## Una sala

- `qui`: `iri`, `vet`, o totes dues (`iri+vet`: la primera surt a la `S` i l'altra a la `s`, i totes dues han d'arribar a una `X`). `ambient`: un dels de `dades/ambients.json`.
- `mapa`: 20×11 caselles. `#` massís, `%` reixeta (s'hi camina, però hi passa la llum), `-` cable dins de la paret, `=` cable
  a l'aire, `.` buit, `S` entrada, `X` sortida. Qualsevol altra lletra s'explica a `peces`.
- `peces` (els tipus, comentats a `src/sim.ts`):
  - `bloc` (`material`)
  - `roda` (`mou`: basses) i `palanca` (`gravetat`, `mou`: plataformes, `commuta`: raigs)
  - `barra`: l'Iri s'hi penja (vegeu «Què sap fer cadascuna»)
  - `fusible` (`ple`: si n'hi ha un a dins): el corrent només hi passa si és plena
  - `plataforma` (`recorregut`; `sola`: va i ve sense palanca, i s'atura aquests segons a cada punta) i `plat` (contrapès: `parella`, `puja`)
  - `placa`, `motor` i `receptor` (`obre`: reixes), `reixa` (`cal`: `una` o `tot`)
  - `motor` també pot portar `mou`: plataformes soles, que sense corrent no surten (si ja han sortit, acaben el viatge)
  - `font` (corrent) i `raig` (`mena`: `llum` o `camera`, `cap`, `corrent`)
- `basses`: de la columna `x0` a la `x1` (sense incloure-la), i els `nivells` per on passa l'aigua; comença al primer. Si n'hi ha una a sobre de
  l'altra, cadascuna ha de dir el seu `fons` (la y de baix de tot).
- `vida`: com a mínim una cosa de `src/vida.ts` que es mogui. `comprova` es queixa si no n'hi ha cap.
- `frases`: el que es diuen en entrar-hi (`qui`, `diu`). Una o dues, tres com a molt, i sense explicar el puzle.
- `dificultat`: d'1 a 5 (1, ensenya una cosa; 2, fàcil; 3, normal; 4, difícil; 5, la més difícil). És una estimació fins que algú la juga i ho
  confirma amb `dificultat_confirmada: true`. `comprova` les ensenya totes juntes, per capítols, per revisar si pugen a poc a poc.
- `pistes`: surten una a una amb el botó.
- `sense_caigudes`: en aquesta sala ningú no es fa mal en caure (les de gravetat).
- `sense_solucio_si_falta`: les peces imprescindibles. Si la sala es pot resoldre sense, `comprova` ho diu: hi ha una drecera.

Mides útils: salta 0,8 caselles amunt i s'enfila a una vora d'una casella; amb embranzida passa un forat de 2, i parada, un
d'1. Amb més d'una casella d'aigua s'ofega. Una caiguda de 3 li fa mal. Empeny una caixa, no dues ni estira. No hi ha vides:
si cau, el joc torna sol a l'últim lloc segur, i amb Z es pot anar enrere tant com es vulgui.

## Què sap fer cadascuna

Una cosa cadascuna que l'altra no pot fer. Surten a partir del capítol 2, i són el que fa que a partir del 7 es necessitin.

- **L'Iri es penja** de les barres i canonades marcades amb cintes taronja. S'hi agafa sola si hi salta; avança amb ← →, en surt
  d'un salt amb Espai i es deixa caure amb ↓ o E. De les vores no s'hi penja: s'hi enfila, com sempre. Hi arriba saltant si els
  peus són una fila més avall que la barra, o saltant endavant des d'una vora de la mateixa fila. Penjada no pot tocar res ni empènyer. No pot anar en una sala amb `gravetat`.
- **La Vet porta un fusible**, un de sol. Amb E el treu d'una caixa blava i el posa en una altra; mentre el porta, camina, salta i
  empeny igual. Si treu el que alimenta una cosa, aquella cosa s'atura. El pot treure encara que alguna cosa es mogui; les rodes i
  palanques, en canvi, esperen que tot sigui quiet (tret de les plataformes que van soles).

Les plataformes que van soles tenen un llum a cada punta: fa pampallugues a la punta on s'esperen, més de pressa quan són a punt
de sortir. No surten si algú hi empeny una caixa o s'hi enfila, i s'aturen si alguna cosa els barra el pas: no aixafen ningú. Han
d'esperar-se prou estona (3 segons) perquè no calgui ser ràpid.

Amb dues a la sala: una reixa no es tanca mai a sobre de ningú, i per tant qui és al pas l'aguanta oberta per a l'altra. Si no
ha de poder ser, calen dues reixes seguides amb lletres diferents (vegeu `8-01-juntes`).
