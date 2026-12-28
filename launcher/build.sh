#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
test -n "$SDK"
BT="$(find "$SDK/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"
PLATFORM="$(find "$SDK/platforms" -name android.jar | sort -V | tail -1)"
test -x "$BT/aapt2" && test -x "$BT/d8" && test -f "$PLATFORM"
OUT="$ROOT/launcher/build"
mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/res/drawable"
cp "$ROOT/icon-192.png" "$OUT/res/drawable/actas_icon.png"
"$BT/aapt2" compile --dir "$OUT/res" -o "$OUT/resources.zip"
"$BT/aapt2" link -I "$PLATFORM" --manifest "$ROOT/launcher/AndroidManifest.xml" -o "$OUT/resources.apk" "$OUT/resources.zip"
javac -source 8 -target 8 -bootclasspath "$PLATFORM" -d "$OUT/classes" "$ROOT/launcher/src/cl/vandamme/actas/compat/MainActivity.java"
"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
cp "$OUT/resources.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -0 "$OUT/unsigned.apk" classes.dex)
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/actas-unsigned.apk"
cp "$BT/lib/apksigner.jar" "$OUT/apksigner.jar"
"$BT/aapt2" dump badging "$OUT/actas-unsigned.apk"
