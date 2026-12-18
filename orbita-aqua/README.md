# Orbital Aqua

Una de les estacions de la Kessel en òrbita d'Aqua, el planeta de Vesper on el mar es va assecar: el «dipòsit vell que
encara raja». A sota, Aqua és ocre i de sal, sense núvols; l'única aigua que es veu és la de dins.

Un sol recorregut vist de costat en una estació en òrbita, amb la gravetat que es gira. Jugable ara: les sales 1–30 de les 91
(**l'arrel**, **la fulla esquerra** i la meitat de **la fulla dreta**, amb els raigs), amb les mides i al lloc que diu el plànol, lligades
amb escales, escales verticals, ascensors i una plataforma que va de costat. El primer
prototip (sis trencaclosques i dos pous) és a `trams/prototip/`: `?prototip` per jugar-lo, `npm run comprova -- prototip`.

```
npm install
npm run dev        # http://localhost:5189  (la portada; ?tram=3 comença pel tercer, sense portada; ?qui=iri)
npm run comprova   # tots els trams es poden fer? i sense dreceres?  (-- cami: escriu les solucions; -- des=150: d'aquest tram endavant;
                   #  -- nomes=150: només aquest; -- max=N: estats; -- dir=…: una altra carpeta; -- rapid: sense dreceres)
npm run estacio    # el plànol quadra? i els trams jugables són on diu el plànol?
npm run textos     # tot és en català i en anglès?
npm run build
```

Fletxes per caminar (a les parets, amunt i avall; amunt i avall també per les escales verticals), Espai per saltar i enfilar-se, E per girar la gravetat, V per veure tota
l'estació, Z enrere, R torna a començar el tram, M so, Esc a la portada. Per provar: N i P passen de tram.

## La regla del mapa

**El mapa és de debò.** La sortida d'un tram toca l'entrada del següent, per qualsevol dels quatre costats, i cap tram no en pot
trepitjar un altre. Si passa, el joc no arrenca i diu quins dos són i on. Així l'estació es pot dibuixar sencera i a escala,
amb el camí que s'hi ha fet, i el final és allunyar-se'n. No hi ha d'haver mai un tall ni un teletransport entre trams.

Entre trencaclosques hi van trams de pas (`"pas": true`), que no compten: escales verticals, escales, ascensors i pous.
Entre sales del mateix pis, una porta que s'obre quan t'hi acostes i es tanca darrere teu.

## L'estació sencera

http://localhost:5189/estacio.html — el plànol dels 91 trencaclosques, a escala, i la silueta (`#silueta`). És una dent de lleó:
arrel, dues fulles, tija, flor amb el dipòsit al mig, i la 91 és la llavor que se'n va. Surt de `src/estacio/pla.ts`, i
`npm run estacio` comprova que cada sala toqui la següent i que res no es trepitgi.

Diu on va cada sala, quina mida té i com s'hi passa. El que hi ha dibuixat a dins de les sales només és orientatiu. `npm run estacio` també
mira que cada tram jugable sigui exactament on diu el plànol. Encara no hi ha plataformes que es moguin ni comportes.

## Un tram

Un fitxer a `trams/`, en l'ordre del número. Es comprova amb `npm run comprova`, que també dibuixa el plànol. Cada sala porta
`valoracio.dificultat` (1–5): ha d'anar pujant, amb poques de 1 i 2. L'avís «sense moure la caixa» no ho veu tot (la gravetat
ja la mou): per saber si una caixa cal, cal treure-la i provar-ho. Una placa tocant a la porta, s'hi passa sense caixa.

| Lletra | Què és |
|---|---|
| `#` `.` | paret, buit |
| `S` `X` | entrada i sortida (a la vora del mapa) |
| `g` | palanca: canvia entre dues gravetats (`palanques`, de dalt a baix i d'esquerra a dreta) |
| `o` | plataforma que es desprèn quan la deixes |
| `b` `p` `D` | caixa, placa, porta (oberta si totes les plaques del tram tenen pes) |
| `>` `<` `^` `v` | emissor de raig, encastat a la paret: tira el raig cap on apunta fins que topa amb una paret o amb un bloc (una caixa, una plataforma que ha caigut). Si la toca, el tram torna a començar |
| `H` | escala vertical: s'hi puja i s'hi baixa; a dalt s'atura arran de la casella més alta |
| `a` `A` | l'ascensor: on té el terra a baix (`a`) i a dalt (`A`); arrenca si t'hi estàs quieta. Si `a` i `A` són a la mateixa fila, és una plataforma que va de costat |

`g` és la gravetat del principi: `avall`, `amunt`, `esquerra`, `dreta` o `cap`. `mirall` gira el tram, per anar cap a l'esquerra.
`aigua` hi posa un tanc; `finestres`, forats a la paret del fons (`[columna, fila, amplada, alçada]`).

## Idiomes

Català i anglès, com a Resclosa 90: `?lang=en`, o el botó de la portada, o el del navegador. El menú, l'ajuda i els avisos són a
`textos/<idioma>/joc.json`; els trams s'escriuen en català i `textos/en/trams.json` els tradueix frase a frase. Un tram nou
o una frase que canvia: `npm run textos` diu què falta.

## Codi

`src/mon.ts`, les regles, sense dibuix; `src/vista.ts`, el dibuix; `src/main.ts`, tecles i desfer; `eines/comprova.ts`, el
comprovador, que fa servir les mateixes regles. La persona i el so són de Resclosa 90, al mateix repo (`../src/comu.ts`, que
es fa servir com a `@resclosa/comu.ts`): si s'hi toca res, `npm run prova` a l'arrel del repo. Llicències de textures, lletres i sons: `public/LLICENCIES.txt`.
