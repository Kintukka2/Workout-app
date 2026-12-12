#!/usr/bin/env bash
# Builds the SOMA Android package from the web app in ../app.
#
#   ./build-apk.sh                 debug build, signed with the local debug key
#   SOMA_KEYSTORE=/path/soma.p12 SOMA_KEYSTORE_PASS=... ./build-apk.sh release
#                                  release build, signed with your own key
#
# Needs Node 24 or newer, JDK 21 and the Android SDK (ANDROID_HOME) with
# platform android-37 and build-tools 36. The signing key and its password
# stay outside the repository: an update only installs over an existing copy
# when it is signed with the same key.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
app="$here/../app"
mode="${1:-debug}"
out="${SOMA_OUT:-$here/build}"

case "$mode" in
  debug | release) ;;
  *) echo "usage: $0 [debug|release]" >&2; exit 2 ;;
esac

node_major="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$node_major" -lt 24 ]; then
  echo "Node 24 or newer is required (found $(node --version))." >&2
  exit 1
fi
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"

version_name="$(node -p "require('$app/package.json').version")"
# Ten-minute resolution: always rising, far below the 2^31 limit.
version_code="${SOMA_VERSION_CODE:-$(( $(date -u +%s) / 600 ))}"

echo "== SOMA $version_name ($version_code), $mode =="

# 1. The exercise library is generated, not committed.
if [ ! -f "$app/src/data/library/exercises.json" ]; then
  echo "The exercise library is missing. Run: (cd app && node scripts/build-exercise-library.mjs)" >&2
  exit 1
fi

# 2. Web build without the service worker: the package already holds every file.
(cd "$app" && if [ -z "${SOMA_SKIP_TYPECHECK:-}" ]; then npx tsc -b; fi && npx vite build --mode native --outDir "$here/www" --emptyOutDir)
rm -f "$here/www/_headers" "$here/www/robots.txt" "$here/www/manifest.webmanifest"

# 3. Copy into the Android project and build.
(cd "$here" && npx cap sync android)
gradle_task="assemble$(tr '[:lower:]' '[:upper:]' <<<"${mode:0:1}")${mode:1}"
(cd "$here/android" && ./gradlew "$gradle_task" --console=plain \
  -PsomaVersionCode="$version_code" -PsomaVersionName="$version_name")

mkdir -p "$out"
if [ "$mode" = debug ]; then
  cp "$here/android/app/build/outputs/apk/debug/app-debug.apk" "$out/soma-debug.apk"
  echo "Built $out/soma-debug.apk"
  exit 0
fi

# 4. Sign the release build.
: "${SOMA_KEYSTORE:?Set SOMA_KEYSTORE to your PKCS12 keystore}"
: "${SOMA_KEYSTORE_PASS:?Set SOMA_KEYSTORE_PASS to its password}"
build_tools="$ANDROID_HOME/build-tools/${ANDROID_BUILD_TOOLS_VERSION:-36.0.0}"
unsigned="$here/android/app/build/outputs/apk/release/app-release-unsigned.apk"
signed="$out/soma-$version_name.apk"
"$build_tools/zipalign" -f -P 16 4 "$unsigned" "$out/.aligned.apk"
"$build_tools/apksigner" sign --ks "$SOMA_KEYSTORE" --ks-key-alias "${SOMA_KEY_ALIAS:-soma}" \
  --ks-pass env:SOMA_KEYSTORE_PASS --key-pass env:SOMA_KEYSTORE_PASS \
  --out "$signed" "$out/.aligned.apk"
rm -f "$out/.aligned.apk" "$signed.idsig"
"$build_tools/apksigner" verify --min-sdk-version 26 "$signed"
echo "Built $signed"
