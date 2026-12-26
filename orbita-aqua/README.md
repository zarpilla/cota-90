# Orbital Aqua

Una de les estacions de la Kessel en òrbita d'Aqua, el planeta de Vesper on el mar es va assecar: el «dipòsit vell que
encara raja». A sota, Aqua és ocre i de sal, sense núvols; l'única aigua que es veu és la de dins.

Un sol recorregut vist de costat en una estació en òrbita, amb la gravetat que es gira. Escrites ara: les 91 sales
(de la 50 a la 91, encara per jugar i revisar: l'aigua, els tubs, el poc pes, una gravetat per a cada una, les separades, tot alhora i la 91, a fora, amb la mànega i l'escena del final: `src/aixeta.ts`), amb les mides i al lloc que diu el plànol, lligades amb escales, escales verticals, ascensors i plataformes. El primer
prototip (sis trencaclosques i dos pous) és a `trams/prototip/`: `?prototip` per jugar-lo, `npm run comprova -- prototip`.

```
npm install
npm run dev        # http://localhost:5189  (la portada; ?tram=3 comença pel tercer, sense portada)
npm run comprova   # tots els trams es poden fer? i sense dreceres?  (-- cami: escriu les solucions; -- des=150: d'aquest tram endavant;
                   #  -- nomes=150: només aquest; -- max=N: estats; -- dir=…: una altra carpeta; -- rapid: sense dreceres)
npm run estacio    # el plànol quadra? i els trams jugables són on diu el plànol?
npm run textos     # tot és en català i en anglès?
npm run build
```

Fletxes per caminar (a les parets, amunt i avall; amunt i avall també per les escales verticals), Espai per saltar i enfilar-se, E per girar la gravetat, Tab (o C) per passar a l'altra, V per veure tota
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
mira que cada tram jugable sigui exactament on diu el plànol. Encara no hi ha comportes.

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
| `b` `p` `D` | caixa, placa, porta (oberta si totes les plaques del tram tenen pes; no es tanca si hi ha algú a tocar). En fila, és una trapa |
| `>` `<` `^` `v` | emissor de raig, encastat a la paret: tira el raig cap on apunta fins que topa amb una paret o amb un bloc (una caixa, una plataforma que ha caigut). Si la toca, el tram torna a començar |
| `H` | escala vertical: s'hi puja i s'hi baixa; a dalt s'atura arran de la casella més alta |
| `=` | barra: l'Iri s'hi penja (saltant, o des de terra amb la fletxa amunt) i hi avança; la Vet no |
| `q` `Q` | caixa de fusible, buida o plena. La Vet el treu i el posa (E). A `fusibles`, en ordre de lectura: `raigs` (els emissors que només van amb la caixa plena), `apaga` (els que la caixa plena apaga) i `obre` (la porta del tram vol la caixa plena, a més de les plaques) |
| `I` | on espera l'Iri, a la sala on arriba (la 31); de llavors ençà, totes dues: d'una sala se'n surt juntes. En una sala de més endavant, l'Iri ja hi és, tancada en aquell lloc (les separades, 77–83) |
| `U` `u` | tub: boca que xucla i boca per on surts (per parelles, en ordre de lectura). Hi passen elles i les caixes (centrades a la boca); si hi ha un bloc a la sortida, el tub és tapat |
| `m` `-` `\|` | plataforma de carril i el carril (de costat o dret): cau cap on mana la gravetat, però només pel carril, i no s'empeny. Si la gravetat va de través, no es mou. Pot acabar en una placa (`p`), i la hi aguanta. Tapa raigs |
| `R` | resclosa: una porta de la paret del dipòsit que s'obre quan hi ets a tocar, si l'aigua no la toca (de costat; de cantonada, no compta) |
| `a` `A` | l'ascensor: on té el terra a baix (`a`) i a dalt (`A`); arrenca si t'hi estàs quieta. Si `a` i `A` són a la mateixa fila, és una plataforma que va de costat |

`g` és la gravetat del principi: `avall`, `amunt`, `esquerra`, `dreta` o `cap`. `mirall` gira el tram, per anar cap a l'esquerra. `pes` (menys d'1) és el poc pes: es cau a poc a poc i se salta més. `dues: true`, una gravetat per a cada una: la palanca només gira la de qui la toca (les caixes, l'aigua i les plataformes van amb la del tram). `fora` (quantes files, des de dalt, són a l'espai) i `roda` (el mig de la roda de la mànega) només són a la 91.
`aigua` hi posa un dipòsit: `{de: [x, y], a: [x, y], gruix}`, les caselles de dins (de dalt a l'esquerra a baix a la dreta) i quantes files d'aigua té amb la gravetat avall. L'aigua va cap on mana la gravetat, també de costat i amunt, i fa el mateix volum (de costat, `gruix × amplada / alçada` columnes: ha de sortir enter). El dipòsit és tancat de parets i s'hi entra i se'n surt per rescloses (`R`). Qui hi cau neda a la superfície, sense capbussar-se, i en surt per una vora a flor d'aigua; les caixes suren; l'aigua atura els raigs (un emissor amb la boca a dins és apagat). `finestres`, forats a la paret del fons (`[columna, fila, amplada, alçada]`).

`frases` és el que es diuen en entrar-hi, una frase darrere l'altra. Les diu la que es porta, o la de `parla`; si és una conversa, `diuen` diu qui diu cada una (`["iri", "vet"]`). Les converses que expliquen la història van als passos llargs (165, 305, 495, 635, 765 i 905),
que no distreuen de cap puzle; si en surten abans d'acabar, continua a la sala següent.

`vida` és el que s'hi mou sol (`src/vida.ts`): `[{que, a: [columna, fila], k}]`. `llum` fa fallar i gronxar el llum que penja més a prop; `cable`, `eina`, `gotes` i `vapor` van amb la gravetat; `ventilador` i
`pantalla` són a la paret; `manega` és la mànega de la Draga, a tocar del vidre; `nau`, `satellit` i `gel` passen per fora, i `a` és el mig de la finestra. `k` és la mida (o la llargada del que penja).

## Idiomes

Català i anglès, com a Cota 90: `?lang=en`, o el botó de la portada, o el del navegador. El menú, l'ajuda i els avisos són a
`textos/<idioma>/joc.json`; els trams s'escriuen en català i `textos/en/trams.json` els tradueix frase a frase. Un tram nou
o una frase que canvia: `npm run textos` diu què falta.

## Codi

`src/mon.ts`, les regles, sense dibuix; `src/vista.ts`, el dibuix; `src/trossos.ts`, que fon les peces quietes i treu de l'escena el que és lluny
(el que es mou o s'amaga s'ha d'apuntar a `vius` de la vista: si no, es fon amb la resta i queda quiet); `?fps` diu què costa pintar-ho; `src/main.ts`, tecles i desfer; `eines/comprova.ts`, el
comprovador, que fa servir les mateixes regles. La persona i el so són de Cota 90, al mateix repo (`../src/comu.ts`, que
es fa servir com a `@resclosa/comu.ts`): si s'hi toca res, `npm run prova` a l'arrel del repo. El que la 90 té i aquí encara falta (tecles, mòbil, menús, avisos...): `../IGUALS.md`. Llicències de textures, lletres i sons: `public/LLICENCIES.txt`.
