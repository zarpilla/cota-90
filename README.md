# Resclosa (nom provisional)

Joc de puzles de pantalla fixa al món d'Aigua Verne i Vesper: 2D per jugar, diorama 3D per mirar. L'Iri i la Vet entren per
separat en una instal·lació de la Kessel ([guio/argument.md](guio/argument.md)). Ara hi ha 15 sales, 12 de les quals són noves
del 2026-12-13, amb l'art i els moviments en marxa. Encara no hi ha so ni història.

```bash
npm install
npm run dev          # http://localhost:5195  (?sala=3 obre una sala; ?demo el joc es juga sol; ?ambient=alba la vesteix diferent)
npm run comprova     # juga totes les sales provant-ho tot: tenen solució? hi ha dreceres?
npm run comprova -- --desa   # i desa les solucions que fa servir ?demo: cal després de canviar una sala o la física
npm run build
```

## Què hi ha

- `sales/*.json`: cada sala, sencera. Per fer-ne una de nova només cal un fitxer (l'ordre és el del nom).
- `dades/materials.json`: de què són els blocs (si suren, quant pesen, si condueixen o reflecteixen).
- `dades/ambients.json`: l'aspecte de cada ambient (materials, llum, finestres, què es veu a fora, decoració).
- `src/sim.ts`: les regles, sense dibuix. `src/main.ts`: tecles, dits, anar enrere.
- `src/vista.ts`: el diorama. Es construeix sol a partir del mapa: parets, finestres, canonades, llums i peces.
- `src/persona.ts`: els moviments de l'Iri i la Vet, calculats en directe. Els models els fa `models/persones.py` (Blender).
- `src/cerca.ts`: prova tot el que es pot fer. El fan servir el comprovador i l'avís de quan et quedes atrapat.

## Una sala

- `qui`: `iri` o `vet`. `ambient`: un dels de `dades/ambients.json`.
- `mapa`: 20×11 caselles. `#` massís, `%` reixeta (s'hi camina, però hi passa la llum), `-` cable dins de la paret, `=` cable
  a l'aire, `.` buit, `S` entrada, `X` sortida. Qualsevol altra lletra s'explica a `peces`.
- `peces` (els tipus, comentats a `src/sim.ts`):
  - `bloc` (`material`)
  - `roda` (`mou`: basses) i `palanca` (`gravetat`, `mou`: plataformes, `commuta`: raigs)
  - `plataforma` (`recorregut`) i `plat` (contrapès: `parella`, `puja`)
  - `placa`, `motor` i `receptor` (`obre`: reixes), `reixa` (`cal`: `una` o `tot`)
  - `font` (corrent) i `raig` (`mena`: `llum` o `camera`, `cap`, `corrent`)
- `basses`: de la columna `x0` a la `x1` (sense incloure-la), i els `nivells` per on passa l'aigua; comença al primer.
- `pistes`: surten una a una amb el botó.
- `sense_caigudes`: en aquesta sala ningú no es fa mal en caure (les de gravetat).
- `sense_solucio_si_falta`: les peces imprescindibles. Si la sala es pot resoldre sense, `comprova` ho diu: hi ha una drecera.

Mides útils: la jugadora salta 1 casella amunt i 2 de llarg; més d'una casella d'aigua no la pot passar; una caiguda de 3
li fa mal. No hi ha vides: si cau, el joc torna sol a l'últim lloc segur, i amb Z es pot anar enrere tant com es vulgui.
