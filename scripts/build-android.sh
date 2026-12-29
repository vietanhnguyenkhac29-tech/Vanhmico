#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="${ROOT_DIR}/android-app"
BUILD_DIR="${APP_DIR}/build"
ASSETS_WWW="${APP_DIR}/assets/www"
SDK_DIR="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/opt/android-sdk}}"
if [ -d "${SDK_DIR}/build-tools/35.0.0" ]; then
  BUILD_TOOLS="${SDK_DIR}/build-tools/35.0.0"
else
  BUILD_TOOLS="$(find "${SDK_DIR}/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -n 1)"
fi
if [ -f "${SDK_DIR}/platforms/android-35/android.jar" ]; then
  PLATFORM_JAR="${SDK_DIR}/platforms/android-35/android.jar"
else
  PLATFORM_JAR="$(find "${SDK_DIR}/platforms" -mindepth 2 -maxdepth 2 -name "android.jar" | sort -V | tail -n 1)"
fi

OUT_APK="${1:-${BUILD_DIR}/VANHMICO-v1.0.9.apk}"
KEYSTORE="${KEYSTORE_PATH:-${HOME}/.vanhmico-debug.jks}"
KEY_ALIAS="${KEY_ALIAS:-vanhmico}"
KEYSTORE_PASS="${KEYSTORE_PASS:-${KEY_PASS:-android123}}"
KEY_PASS="${KEY_PASS:-${KEYSTORE_PASS}}"
export KEYSTORE_PASS KEY_PASS

rm -rf "${BUILD_DIR}" "${APP_DIR}/assets" "${APP_DIR}/res/mipmap-xxhdpi" "${APP_DIR}/res/mipmap-xxxhdpi"
mkdir -p "${BUILD_DIR}/compiled" "${BUILD_DIR}/gen" "${BUILD_DIR}/classes" "${BUILD_DIR}/dex" \
  "${ASSETS_WWW}" "${APP_DIR}/res/mipmap-xxhdpi" "${APP_DIR}/res/mipmap-xxxhdpi" "$(dirname "${OUT_APK}")"

# Copy app launcher icons
cp "${ROOT_DIR}/assets/icons/icon-192.png" "${APP_DIR}/res/mipmap-xxhdpi/ic_launcher.png"
cp "${ROOT_DIR}/assets/icons/icon-512.png" "${APP_DIR}/res/mipmap-xxxhdpi/ic_launcher.png"

# Bundle web app assets (exclude showcase media to keep APK light & fast)
cp "${ROOT_DIR}/index.html" "${ROOT_DIR}/pronunciation.html" "${ROOT_DIR}/sign-language.html" \
   "${ROOT_DIR}/aac-board.html" "${ROOT_DIR}/manifest.json" "${ROOT_DIR}/sw.js" "${ASSETS_WWW}/"
cp -r "${ROOT_DIR}/css" "${ROOT_DIR}/js" "${ROOT_DIR}/data" "${ASSETS_WWW}/"
mkdir -p "${ASSETS_WWW}/assets"
cp -r "${ROOT_DIR}/assets/icons" "${ROOT_DIR}/assets/images" "${ASSETS_WWW}/assets/"
if [ -d "${ROOT_DIR}/assets/audio" ]; then
  cp -r "${ROOT_DIR}/assets/audio" "${ASSETS_WWW}/assets/"
fi

# 1. Compile Android resources
"${BUILD_TOOLS}/aapt2" compile --dir "${APP_DIR}/res" -o "${BUILD_DIR}/compiled/res.zip"

# 2. Link resources & assets into base APK + generate R.java
"${BUILD_TOOLS}/aapt2" link \
  -o "${BUILD_DIR}/unaligned.apk" \
  -I "${PLATFORM_JAR}" \
  --manifest "${APP_DIR}/AndroidManifest.xml" \
  --java "${BUILD_DIR}/gen" \
  -A "${APP_DIR}/assets" \
  --auto-add-overlay \
  "${BUILD_DIR}/compiled/res.zip"

# 3. Compile Java sources
find "${APP_DIR}/src" -name "*.java" > "${BUILD_DIR}/sources.list"
echo "${BUILD_DIR}/gen/io/github/vietanhnguyenkhac29tech/vanhmico/R.java" >> "${BUILD_DIR}/sources.list"
javac --release 11 \
  -cp "${PLATFORM_JAR}" \
  -d "${BUILD_DIR}/classes" \
  @"${BUILD_DIR}/sources.list"

# 4. Convert bytecode to DEX
find "${BUILD_DIR}/classes" -name "*.class" > "${BUILD_DIR}/classes.list"
"${BUILD_TOOLS}/d8" --lib "${PLATFORM_JAR}" --min-api 24 --output "${BUILD_DIR}/dex" @"${BUILD_DIR}/classes.list"

# 5. Add classes.dex to APK
(cd "${BUILD_DIR}/dex" && python3 -c "
import zipfile
with zipfile.ZipFile('${BUILD_DIR}/unaligned.apk', 'a', compression=zipfile.ZIP_DEFLATED) as zf:
    zf.write('classes.dex', 'classes.dex')
")

# 6. Zipalign
"${BUILD_TOOLS}/zipalign" -f -p 4 "${BUILD_DIR}/unaligned.apk" "${BUILD_DIR}/aligned.apk"

# 7. Generate local signing keystore if missing (blocked in release CI)
if [ ! -f "${KEYSTORE}" ]; then
  if [ "${REQUIRE_EXISTING_KEYSTORE:-0}" = "1" ]; then
    echo "ERROR: Required release keystore not found at ${KEYSTORE}" >&2
    exit 1
  fi
  keytool -genkeypair -v \
    -keystore "${KEYSTORE}" \
    -storepass:env KEYSTORE_PASS \
    -keypass:env KEY_PASS \
    -alias "${KEY_ALIAS}" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=VANHMICO, OU=App, O=VANHMICO, L=Hanoi, ST=VN, C=VN" >/dev/null 2>&1
fi

# 8. Sign APK (v1 + v2 + v3)
"${BUILD_TOOLS}/apksigner" sign \
  --ks "${KEYSTORE}" \
  --ks-key-alias "${KEY_ALIAS}" \
  --ks-pass env:KEYSTORE_PASS \
  --key-pass env:KEY_PASS \
  --out "${OUT_APK}" \
  "${BUILD_DIR}/aligned.apk"

# 9. Verify APK signature & metadata
"${BUILD_TOOLS}/apksigner" verify --print-certs "${OUT_APK}"
ls -lh "${OUT_APK}"
