#!/usr/bin/env bash
# Refà cover.png, devlog-cover.png i theme/*.png amb Chrome i ImageMagick. Després de canviar compose.html o els fons.
set -euo pipefail; cd "$(dirname "$0")"; t=$(mktemp -d)
fes() { google-chrome --headless --allow-file-access-from-files --hide-scrollbars --window-size=2000,1300 --virtual-time-budget=3000 --screenshot="$t/a.png" "file://$PWD/compose.html?$1" 2>/dev/null; magick "$t/a.png" -crop "$2+0+0" +repage "$3"; }
fes cover 1260x1000 ../cover.png; fes devlog 1280x720 ../devlog-cover.png; fes banner 1920x440 ../theme/banner.png; fes bg 1920x1080 ../theme/embed-bg.png
