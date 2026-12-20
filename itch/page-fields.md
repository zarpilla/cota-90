# itch.io page fields: Cota 90

Material de la pàgina d'itch.io de Cota 90, amb el mateix patró que Vesper (`vesper/itch/`) i Verne Water.
El ZIP es fa amb `npm run build:itch` (a l'arrel del repo) i surt a `itch/releases/cota-90-itch.zip` (no és al repo): regenera'l just
abans de pujar-lo, des de `main`. Les imatges de la pàgina es refan amb `itch/compose/compose.sh`.

| Field | Value |
|---|---|
| Title | Cota 90 |
| Project URL | cota-90 |
| Short description | A dam, a drowned village and two sisters. A free 3D puzzle game in 90 rooms, with water, weight and gravity. |
| Classification | Games |
| Kind of project | HTML |
| Release status | Released |
| Pricing | $0 or donate |
| Suggested donation | $3 |
| Uploads | `cota-90-itch.zip`, ticked "This file will be played in the browser" |
| Embed | Click to launch in fullscreen (si no, Embed in page, 1280 × 720); "Mobile friendly" (landscape); "Fullscreen button" on; "Automatically start on page load" off |
| Frame options | SharedArrayBuffer support: off (not needed) |
| Genre | Puzzle |
| Tags | puzzle-platformer, 3d, 2-5d, physics, gravity, atmospheric, story-rich, female-protagonist, political, singleplayer |
| Languages | English, Catalan; Valencian |
| Inputs | Keyboard, Touchscreen |
| Accessibility | Subtitles (all dialogue is text) |
| Average session | About a half-hour |
| Multiplayer | None |
| AI generation disclosure | Yes (code, rooms and texts with Claude; see the end of the description) |
| Description | Paste description.html in the editor's HTML view |
| Cover image | cover.png (1260 × 1000, el doble de 630 × 500) |
| Screenshots | screenshots/01 … 08 (1920 × 1080), in this order |
| Theme | theme/banner.png (1920 × 440) as the banner; theme/embed-bg.png (1920 × 1080) as the page background; colours in theme/colours.md |
| Visibility | Draft first, play it inside the page, then Public |

Donation message: It's free. The reservoir isn't empty.

Launch post title: Cota 90 is out: a dam, a drowned village and 90 puzzles

Launch post: devlog-launch.html, with devlog-cover.png.

World post title: The world of Vesper: who keeps the water

World post: devlog-world.html, una sola vegada, al blog de Cota 90 i quan la pàgina ja sigui pública (hi enllaça). El text és el de
`textos/mon.json`, en anglès.

## Abans de publicar

- [x] Arrenca dins d'un marc d'un altre domini, també amb el desat bloquejat (2026-12-20, Chrome): llavors la partida no es desa.
- [x] El joc recupera el teclat si el botó de pantalla completa de la pàgina se'l queda (2026-12-20, provat amb un botó de fora del marc).
- [ ] Pujar el ZIP com a esborrany i jugar-hi **dins la pàgina d'itch**: pantalla completa, so, teclat i que la partida hi sigui en tornar.
- [ ] Provar-ho en un mòbil, de costat.
- [ ] Comprovar al panell que aquesta partida surt amb origen `itch`.
- [ ] Comprovar els enllaços a Verne Water i Vesper de la descripció.
