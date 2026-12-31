#!/bin/sh
# Builds the zip for people to download. Needs: gcc-mingw-w64-x86-64, curl, zip.  Usage: sh windows/package.sh <output folder>
set -e
cd "$(dirname "$0")/.."; V=$(sed -n "s/^const VERSION = '\(.*\)';/\1/p" app/server/main.js); O=$(realpath "$1"); W=$(mktemp -d); D="$W/Control Deck"
N=${NODE_EXE:-$W/node.exe}; [ -f "$N" ] || curl -sfL https://nodejs.org/dist/v24.24.0/win-x64/node.exe -o "$N"
echo "48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e  $N" | sha256sum -c --quiet
mkdir "$D"; git archive HEAD app "Read me first.txt" | tar -x -C "$D"
cp "$N" "$D/app/node.exe"; cp windows/itch.toml "$D/.itch.toml"
(cd windows && x86_64-w64-mingw32-windres launcher.rc -O coff -o "$W/r.o" && x86_64-w64-mingw32-gcc -municode -mwindows -Os -s -Wall -o "$D/Control Deck.exe" launcher.c "$W/r.o")
(cd "$W" && zip -qrX9 "$O/control-deck-windows-$V.zip" "Control Deck"); cp app/web/control-deck.apk "$O/control-deck-android.apk"
ls -l "$O"
