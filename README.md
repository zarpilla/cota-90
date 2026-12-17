# L'òrbita (nom provisional)

Prototip: un sol recorregut vist de costat en una estació en òrbita, amb la gravetat que es gira. Sis trencaclosques i dos pous.

```
npm install
npm run dev        # http://localhost:5189  (?tram=3 comença pel tercer; ?qui=iri)
npm run comprova   # tots els trams es poden fer? i sense dreceres?  (-- cami: escriu les solucions)
npm run build
```

Fletxes per caminar (a les parets, amunt i avall), Espai per saltar i enfilar-se, E per girar la gravetat, V per veure tota
l'estació, Z enrere, R torna a començar el tram, M so. Per provar: N i P passen de tram.

## La regla del mapa

**El mapa és de debò.** La sortida d'un tram toca l'entrada del següent, per qualsevol dels quatre costats, i cap tram no en pot
trepitjar un altre. Si passa, el joc no arrenca i diu quins dos són i on. Així l'estació es pot dibuixar sencera i a escala,
amb el camí que s'hi ha fet, i el final és allunyar-se'n. No hi ha d'haver mai un tall ni un teletransport entre trams.

Entre trencaclosques hi van trams de pas (`"pas": true`), que no compten. Ara són pous de gravetat; escales i ascensors, per fer.

## L'estació sencera

http://localhost:5189/estacio.html — el plànol dels 91 trencaclosques, a escala, i la silueta (`#silueta`). És una dent de lleó:
arrel, dues fulles, tija, flor amb el dipòsit al mig, i la 91 és la llavor que se'n va. Surt de `src/estacio/pla.ts`, i
`npm run estacio` comprova que cada sala toqui la següent i que res no es trepitgi.

Diu on va cada sala, quina mida té i com s'hi passa. El que hi ha dibuixat a dins de les sales només és orientatiu. El prototip
encara no hi està encaixat, i el joc encara no té escales, ascensors, plataformes que es moguin ni comportes: només pous i portes.

## Un tram

Un fitxer a `trams/`, en l'ordre del número. Es comprova amb `npm run comprova`, que també dibuixa el plànol.

| Lletra | Què és |
|---|---|
| `#` `.` | paret, buit |
| `S` `X` | entrada i sortida (a la vora del mapa) |
| `g` | palanca: canvia entre dues gravetats (`palanques`, de dalt a baix i d'esquerra a dreta) |
| `o` | plataforma que es desprèn quan la deixes |
| `b` `p` `D` | caixa, placa, porta (oberta si totes les plaques del tram tenen pes) |

`g` és la gravetat del principi: `avall`, `amunt`, `esquerra`, `dreta` o `cap`. `mirall` gira el tram, per anar cap a l'esquerra.
`aigua` hi posa un tanc; `finestres`, forats a la paret del fons (`[columna, fila, amplada, alçada]`).

## Codi

`src/mon.ts`, les regles, sense dibuix; `src/vista.ts`, el dibuix; `src/main.ts`, tecles i desfer; `eines/comprova.ts`, el
comprovador, que fa servir les mateixes regles. Llicències de textures, lletres i sons: `public/LLICENCIES.txt`.
