#!/bin/sh
# test/sheet.sh out.jpg a b c ...  contact sheet of shots/<name>.png
cd "$(dirname "$0")/../shots" && o=$1 && shift && for n in "$@"; do set -- "$@" "$n.png"; shift; done && montage "$@" -tile 2x -geometry 960x540+4+4 -quality 90 "$o"
