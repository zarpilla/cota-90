# Resclosa Kessel

Joc de puzles de pantalla fixa al món d'Aigua Verne i Vesper: 2D per jugar, diorama 3D per mirar. L'Iri i la Vet entren per
separat en una resclosa de la Kessel ([guio/argument.md](guio/argument.md)). El capítol 1 (deu sales) és sencer, amb
obertura i final. Hi ha 15 sales més, dels capítols que vindran. N'hi haurà unes 100.

```bash
npm install
npm run dev          # http://localhost:5195  (la portada; ?sala=1-03 obre una sala; ?demo el joc es juga sol; ?ambient=alba la vesteix diferent)
npm run comprova     # juga les sales que han canviat provant-ho tot: tenen solució? hi ha dreceres? (-- 1-09: només aquesta)
npm run build
python3 eines/sons.py; python3 eines/musica.py     # tornen a fer els sons i la música (cal numpy i ffmpeg)
```

Tecles: fletxes, Espai (saltar i enfilar-se), E (rodes i palanques), Q (canviar d'una a l'altra), Z (enrere), R (tornar a
començar), M (so), Esc (portada).

## Què hi ha

- `sales/*.json`: cada sala, sencera. Per fer-ne una de nova només cal un fitxer (l'ordre és el del nom: `1-03-la-caixa` és la tercera del capítol 1).
- `dades/capitols.json`: els capítols. `fet`: ja és sencer. `obertura` i `final`: què s'hi diu, i on mira la càmera (`on`: `moll`,
  `claveguera`, `fons`).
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
  - `plataforma` (`recorregut`) i `plat` (contrapès: `parella`, `puja`)
  - `placa`, `motor` i `receptor` (`obre`: reixes), `reixa` (`cal`: `una` o `tot`)
  - `font` (corrent) i `raig` (`mena`: `llum` o `camera`, `cap`, `corrent`)
- `basses`: de la columna `x0` a la `x1` (sense incloure-la), i els `nivells` per on passa l'aigua; comença al primer. Si n'hi ha una a sobre de
  l'altra, cadascuna ha de dir el seu `fons` (la y de baix de tot).
- `vida`: com a mínim una cosa de `src/vida.ts` que es mogui. `comprova` es queixa si no n'hi ha cap.
- `frases`: el que es diuen en entrar-hi (`qui`, `diu`). Una o dues, tres com a molt, i sense explicar el puzle.
- `pistes`: surten una a una amb el botó.
- `sense_caigudes`: en aquesta sala ningú no es fa mal en caure (les de gravetat).
- `sense_solucio_si_falta`: les peces imprescindibles. Si la sala es pot resoldre sense, `comprova` ho diu: hi ha una drecera.

Mides útils: salta 0,8 caselles amunt i s'enfila a una vora d'una casella; amb embranzida passa un forat de 2, i parada, un
d'1. Amb més d'una casella d'aigua s'ofega. Una caiguda de 3 li fa mal. Empeny una caixa, no dues ni estira. No hi ha vides:
si cau, el joc torna sol a l'últim lloc segur, i amb Z es pot anar enrere tant com es vulgui.

Amb dues a la sala: una reixa no es tanca mai a sobre de ningú, i per tant qui és al pas l'aguanta oberta per a l'altra. Si no
ha de poder ser, calen dues reixes seguides amb lletres diferents (vegeu `8-01-juntes`).
