#!/usr/bin/env bash
# MediCare – Android build on Linux (Capacitor 8, targetSdk 36 = Google Play requirement for new apps since 2026-08-31)
#
#   ./build-android.sh                                   # debug APK + signed release APK + release AAB
#   VARIANT=play ./build-android.sh                      # Play-Store variant
#   VERSION_NAME=2.1.0 VERSION_CODE=42 ./build-android.sh # optional explicit version override
#   RELEASE=0 ./build-android.sh                         # only the debug APK
#
# versionCode and versionName advance after every successful debug APK build; state is stored in android-version.txt.
# Output: dist/<variant>/app-debug.apk, app-release.apk, app-release.aab  (+ dist/store/ icon + feature graphic)
#
# One-time setup (Ubuntu/Debian):
#   sudo apt install -y openjdk-21-jdk unzip python3 python3-cairosvg python3-pil curl
#   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs     # Node 22+
#   mkdir -p ~/Android/Sdk/cmdline-tools && cd ~/Android/Sdk/cmdline-tools
#   # download "Command line tools for Linux" from https://developer.android.com/studio#command-line-tools-only
#   unzip commandlinetools-linux-*.zip && mv cmdline-tools latest
#   export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
#   export ANDROID_HOME=~/Android/Sdk
#   yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
#   $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"
set -euo pipefail
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
VARIANT="${VARIANT:-full}"; VERSION_NAME_OVERRIDE="${VERSION_NAME:-}"; VERSION_CODE_OVERRIDE="${VERSION_CODE:-}"
RELEASE="${RELEASE:-1}"; SKIP_GRADLE="${SKIP_GRADLE:-0}"; APP_ID="${APP_ID:-com.medicare.app}"
OUT="${OUT:-$SRC/build/$VARIANT}"; DIST="$SRC/dist/$VARIANT"; KS_DIR="$SRC/keystore"
VERSION_STATE="$SRC/android-version.txt"
die() { echo "ERROR: $*" >&2; exit 1; }
case "$VARIANT" in full|play) ;; *) die "VARIANT must be full or play";; esac

if [ -f "$VERSION_STATE" ]; then
  mapfile -t VERSION_STATE_LINES < "$VERSION_STATE"
  LAST_VERSION_CODE="${VERSION_STATE_LINES[0]:-}"
  LAST_VERSION_NAME="${VERSION_STATE_LINES[1]:-}"
else
  LAST_VERSION_CODE=1
  LAST_VERSION_NAME=1.0.0
fi
[[ "$LAST_VERSION_CODE" =~ ^[0-9]+$ ]] || die "Invalid versionCode in $VERSION_STATE"
if [ -z "$VERSION_NAME_OVERRIDE" ]; then
  [[ "$LAST_VERSION_NAME" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "Stored versionName is not MAJOR.MINOR.PATCH; set VERSION_NAME explicitly"
fi
LAST_VERSION_CODE_NUM=$((10#$LAST_VERSION_CODE))
if [ -n "$VERSION_CODE_OVERRIDE" ]; then
  VERSION_CODE="$VERSION_CODE_OVERRIDE"
else
  VERSION_CODE="$((LAST_VERSION_CODE_NUM + 1))"
fi
if [ -n "$VERSION_NAME_OVERRIDE" ]; then
  VERSION_NAME="$VERSION_NAME_OVERRIDE"
else
  [[ "$LAST_VERSION_NAME" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+)$ ]]
  VERSION_NAME="${BASH_REMATCH[1]}.${BASH_REMATCH[2]}.$((10#${BASH_REMATCH[3]} + 1))"
fi
[[ "$VERSION_CODE" =~ ^[0-9]+$ ]] || die "VERSION_CODE must be an integer"
if [ "$SKIP_GRADLE" != 1 ] && [ "$((10#$VERSION_CODE))" -le "$LAST_VERSION_CODE_NUM" ]; then
  die "VERSION_CODE must exceed the last built code ($LAST_VERSION_CODE_NUM)"
fi

command -v node >/dev/null || die "Node.js 22+ missing"; command -v python3 >/dev/null || die "python3 missing"
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ] || die "Node 22+ needed for Capacitor 8 (found $(node -v))"
if [ "$SKIP_GRADLE" != 1 ]; then
  JAVA_BIN="${JAVA_HOME:+$JAVA_HOME/bin/java}"
  JAVA_BIN="${JAVA_BIN:-$(command -v java || true)}"
  [ -x "$JAVA_BIN" ] || die "JDK 21 missing (sudo apt install openjdk-21-jdk)"
  JV="$("$JAVA_BIN" -version 2>&1 | sed -n 's/.*version "\([0-9]*\).*/\1/p' | head -1)"
  if [ -z "${JAVA_HOME:-}" ] && [ "${JV:-0}" -lt 21 ]; then
    for candidate in /usr/lib/jvm/java-21-openjdk /usr/lib/jvm/java-21 /usr/lib/jvm/jdk-21*; do
      [ -x "$candidate/bin/java" ] || continue
      candidate_version="$("$candidate/bin/java" -version 2>&1 | sed -n 's/.*version "\([0-9]*\).*/\1/p' | head -1)"
      if [ "${candidate_version:-0}" -ge 21 ]; then
        export JAVA_HOME="$candidate"
        export PATH="$JAVA_HOME/bin:$PATH"
        JV="$candidate_version"
        break
      fi
    done
  fi
  [ "${JV:-0}" -ge 21 ] || die "JDK 21+ needed (found ${JV:-none}); set JAVA_HOME to JDK 21"
  if [ -n "${ANDROID_HOME:-}" ]; then
    :
  elif [ -n "${ANDROID_SDK_ROOT:-}" ]; then
    export ANDROID_HOME="$ANDROID_SDK_ROOT"
  elif [ -d "$HOME/Android/Sdk/platforms/android-36" ]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
  else
    MADENATY_LOCAL_PROPERTIES="$SRC/../madenaty/madenaty-app/android/local.properties"
    MADENATY_SDK=""
    if [ -f "$MADENATY_LOCAL_PROPERTIES" ]; then
      MADENATY_SDK="$(sed -n 's/^sdk\.dir=//p' "$MADENATY_LOCAL_PROPERTIES" | head -1)"
    fi
    export ANDROID_HOME="${MADENATY_SDK:-$HOME/Android/Sdk}"
  fi
  [ -d "$ANDROID_HOME/platforms/android-36" ] || die "Android SDK platform 36 missing in $ANDROID_HOME (see setup steps at the top of this script)"
  export ANDROID_SDK_ROOT="$ANDROID_HOME"
fi

echo "==> MediCare $VERSION_NAME ($VERSION_CODE) variant=$VARIANT"
mkdir -p "$OUT/src" && cd "$OUT"
cp "$SRC/MediCare.jsx" src/MediCare.jsx

cat > package.json <<'JSON'
{
  "name": "medicare", "private": true, "version": "1.0.0", "type": "module",
  "scripts": { "build": "vite build" },
  "dependencies": {
    "react": "^18.3.1", "react-dom": "^18.3.1",
    "@capacitor/core": "^8.0.0", "@capacitor/android": "^8.0.0", "@capacitor/app": "^8.0.0",
    "@capacitor/local-notifications": "^8.0.0", "@capacitor/filesystem": "^8.0.0",
    "@capacitor/share": "^8.0.0",
    "@capacitor-community/text-to-speech": "^8.0.0"
  },
  "devDependencies": { "vite": "^5.4.0", "@vitejs/plugin-react": "^4.3.0", "@capacitor/cli": "^8.0.0", "@capacitor/assets": "^4.0.0" }
}
JSON
cat > capacitor.config.json <<JSON
{ "appId": "$APP_ID", "appName": "MediCare", "webDir": "dist",
  "plugins": { "SystemBars": { "insetsHandling": "css" } } }
JSON
cat > vite.config.js <<'JS'
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({ plugins: [react()], base: "./" });
JS
cat > index.html <<'HTML'
<!doctype html>
<html lang="de"><head><meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>MediCare</title><style>html,body{margin:0;background:#EAF2F4}</style></head>
<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body></html>
HTML
cat > src/main.jsx <<'JS'
import { createRoot } from "react-dom/client";
import App from "./MediCare.jsx";
createRoot(document.getElementById("root")).render(<App />);
JS

echo "==> npm install"; npm install --no-audit --no-fund --legacy-peer-deps
echo "==> web build";   npx vite build
[ -d android ] || { echo "==> add android platform"; npx cap add android; }

echo "==> Android plugin, manifest, version, signing"
JAVA_DIR="android/app/src/main/java/${APP_ID//./\/}"; mkdir -p "$JAVA_DIR"
cp "$SRC"/native/*.java "$JAVA_DIR"/
sed -i 's/-Xmx1536m/-Xmx4g/' android/gradle.properties 2>/dev/null || true
python3 - "$VARIANT" "$VERSION_CODE" "$VERSION_NAME" <<'PY'
import re, sys
variant, vc, vn = sys.argv[1:4]
# ---------- AndroidManifest.xml ----------
p = "android/app/src/main/AndroidManifest.xml"; s = open(p, encoding="utf-8").read()
s = re.sub(r"\s*<!-- medicare:begin -->.*?<!-- medicare:end -->", "", s, flags=re.S)       # idempotent
if "xmlns:tools" not in s: s = s.replace("<manifest ", '<manifest xmlns:tools="http://schemas.android.com/tools" ', 1)
common = ["POST_NOTIFICATIONS", "SCHEDULE_EXACT_ALARM", "RECEIVE_BOOT_COMPLETED", "VIBRATE", "FOREGROUND_SERVICE", "FOREGROUND_SERVICE_MEDIA_PLAYBACK"]
full = []
drop = ["READ_CONTACTS", "WRITE_CONTACTS", "USE_EXACT_ALARM", "READ_SMS", "RECEIVE_SMS", "SEND_SMS", "REQUEST_IGNORE_BATTERY_OPTIMIZATIONS", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"]
perms = common + (full if variant == "full" else [])
block = "    <!-- medicare:begin -->\n" \
      + "".join(f'    <uses-permission android:name="android.permission.{x}" />\n' for x in perms) \
      + "".join(f'    <uses-permission android:name="android.permission.{x}" tools:node="remove" />\n' for x in drop) \
      + '    <uses-feature android:name="android.hardware.telephony" android:required="false" />\n    <!-- medicare:end -->\n'
s = s.replace("<application", block + "    <application", 1)
s = s.replace('android:allowBackup="true"', 'android:allowBackup="false"')                  # health data must not go to cloud backup
if "usesCleartextTraffic" not in s: s = s.replace("<application", '<application android:usesCleartextTraffic="false"', 1)
alarm_components = """    <!-- medicare-alarm:begin -->
        <service android:name=".MedicationAlarmService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
        <receiver android:name=".MedicationAlarmReceiver" android:exported="false" />
        <receiver android:name=".MedicationAlarmBootReceiver" android:enabled="true" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
    <!-- medicare-alarm:end -->
"""
s = re.sub(r"\s*<!-- medicare-alarm:begin -->.*?<!-- medicare-alarm:end -->", "", s, flags=re.S)
s = re.sub(r"(<application\b[^>]*>)", lambda m: m.group(1) + "\n" + alarm_components, s, count=1)
open(p, "w", encoding="utf-8").write(s)
# ---------- app/build.gradle: version + release signing ----------
p = "android/app/build.gradle"; g = open(p, encoding="utf-8").read()
g = re.sub(r'(versionCode\s*=?\s*)\d+', lambda m: m.group(1) + vc, g, count=1)
g = re.sub(r'(versionName\s*=?\s*)"[^"]*"', lambda m: m.group(1) + '"' + vn + '"', g, count=1)
if "medicare-signing" not in g:
    g = g.replace("android {\n", '''android {
    // medicare-signing
    signingConfigs {
        release {
            def f = rootProject.file("keystore.properties")
            if (f.exists()) {
                def kp = new Properties(); f.withInputStream { kp.load(it) }
                storeFile = file(kp['storeFile']); storePassword = kp['storePassword']; keyAlias = kp['keyAlias']; keyPassword = kp['keyPassword']
            }
        }
    }
''', 1)
    g = re.sub(r'(buildTypes\s*\{\s*release\s*\{)', r'\1\n            signingConfig = rootProject.file("keystore.properties").exists() ? signingConfigs.release : null', g, count=1)
open(p, "w", encoding="utf-8").write(g)
PY

if [ "$RELEASE" = 1 ]; then
  mkdir -p "$KS_DIR"; printf '*\n' > "$KS_DIR/.gitignore"
  if [ ! -f "$KS_DIR/medicare-upload.jks" ]; then
    command -v keytool >/dev/null || die "keytool missing (part of the JDK)"
    PASS="${KEYSTORE_PASSWORD:-$(python3 -c 'import secrets;print(secrets.token_hex(12))')}"
    keytool -genkeypair -keystore "$KS_DIR/medicare-upload.jks" -storetype PKCS12 -alias medicare -keyalg RSA -keysize 4096 -validity 10000 \
      -storepass "$PASS" -keypass "$PASS" -dname "CN=Samir Rasslan, OU=madenatyapp, O=madenatyapp, C=DE"
    printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=medicare\nkeyPassword=%s\n' "$KS_DIR/medicare-upload.jks" "$PASS" "$PASS" > "$KS_DIR/keystore.properties"
    chmod 600 "$KS_DIR/keystore.properties" "$KS_DIR/medicare-upload.jks"
    echo; echo "!!! NEW UPLOAD KEY created in $KS_DIR (password in keystore.properties)."
    echo "!!! BACK IT UP NOW (offline copy). Enable Play App Signing in the Play Console; this is your upload key."
  fi
  cp "$KS_DIR/keystore.properties" android/keystore.properties
fi

echo "==> icons + store graphics from medicare-logo.svg"
cp "$SRC/medicare-logo.svg" logo.svg; mkdir -p "$SRC/dist/store"
cat > make-icons.py <<'PY'
import os
import cairosvg
from PIL import Image, ImageDraw
resample = getattr(Image, "Resampling", Image).LANCZOS

store = os.environ["STORE_DIR"]
svg = open("logo.svg", "rb").read()
os.makedirs("assets", exist_ok=True)

def render(size):
    data = cairosvg.svg2png(bytestring=svg, output_width=size, output_height=size)
    return Image.open(__import__("io").BytesIO(data)).convert("RGBA")

logo = render(1024)
logo.save("assets/icon-only.png")
Image.new("RGBA", (1024, 1024), "#081F2B").save("assets/icon-background.png")

# Keep the logo within the adaptive-icon safe zone.
foreground = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
logo_safe = logo.resize((700, 700), resample)
foreground.alpha_composite(logo_safe, (162, 162))
foreground.save("assets/icon-foreground.png")

logo.save(os.path.join(store, "icon-512.png"), format="PNG")

feature = Image.new("RGBA", (1024, 500), "#081F2B")
feature_logo = logo.resize((300, 300), resample)
feature.alpha_composite(feature_logo, (70, 100))
text = Image.new("RGBA", (624, 220), (0, 0, 0, 0))
from PIL import ImageFont
font_name = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
font_regular = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
try:
    title = ImageFont.truetype(font_name, 92)
    subtitle = ImageFont.truetype(font_regular, 38)
except OSError:
    title = subtitle = ImageFont.load_default()
draw = ImageDraw.Draw(text)
draw.text((0, 0), "MediCare", font=title, fill="#F5FBFA")
draw.text((2, 108), "Never miss a dose", font=subtitle, fill="#9FC3D0")
feature.alpha_composite(text, (400, 145))
feature.convert("RGB").save(os.path.join(store, "feature-graphic-1024x500.png"))

density_sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
fg_sizes = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
res = "android/app/src/main/res"
for density, size in density_sizes.items():
    base = os.path.join(res, "mipmap-" + density)
    os.makedirs(base, exist_ok=True)
    legacy = logo.resize((size, size), resample)
    legacy.save(os.path.join(base, "ic_launcher.png"))
    legacy.save(os.path.join(base, "ic_launcher_round.png"))
    fg_size = fg_sizes[density]
    fg = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
    fg_logo_size = round(fg_size * 700 / 1024)
    fg_logo = logo.resize((fg_logo_size, fg_logo_size), resample)
    fg.alpha_composite(fg_logo, ((fg_size - fg_logo_size) // 2, (fg_size - fg_logo_size) // 2))
    fg.save(os.path.join(base, "ic_launcher_foreground.png"))

background = os.path.join(res, "values/ic_launcher_background.xml")
with open(background, "w", encoding="utf-8") as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n'
            '<resources>\n'
            '    <color name="ic_launcher_background">#081F2B</color>\n'
            '</resources>\n')
PY
python3 - <<'PY'
try:
    import cairosvg, PIL
except ImportError:
    print("ERROR: icon generation needs cairosvg and pillow", file=__import__("sys").stderr)
    raise SystemExit(1)
PY
STORE_DIR="$SRC/dist/store" python3 make-icons.py

echo "==> cap sync"; npx cap sync android
[ "$SKIP_GRADLE" = 1 ] && { echo "SKIP_GRADLE=1: stopped before Gradle."; exit 0; }
echo "sdk.dir=$ANDROID_HOME" > android/local.properties

echo "==> Gradle: clean"
( cd android && chmod +x gradlew && ./gradlew clean )
echo "==> Gradle: debug APK"
( cd android && ./gradlew assembleDebug )
mkdir -p "$DIST"; cp android/app/build/outputs/apk/debug/app-debug.apk "$DIST/app-debug.apk"
VERSION_TMP="$VERSION_STATE.tmp.$$"
printf '%s\n%s\n' "$VERSION_CODE" "$VERSION_NAME" > "$VERSION_TMP"
mv "$VERSION_TMP" "$VERSION_STATE"
if [ "$RELEASE" = 1 ]; then
  echo "==> Gradle: release AAB + signed release APK"
  ( cd android && ./gradlew bundleRelease assembleRelease )
  cp android/app/build/outputs/bundle/release/app-release.aab "$DIST/app-release.aab"
  cp android/app/build/outputs/apk/release/app-release.apk "$DIST/app-release.apk"
  command -v jarsigner >/dev/null && jarsigner -verify "$DIST/app-release.aab" | tail -1 || true
  AS="$(ls "$ANDROID_HOME"/build-tools/*/apksigner 2>/dev/null | tail -1 || true)"; [ -n "$AS" ] && "$AS" verify --print-certs "$DIST/app-release.apk" | head -2 || true
fi
echo; echo "DONE  MediCare $VERSION_NAME ($VERSION_CODE)  variant=$VARIANT"; ls -1 "$DIST"
echo "Install on a phone:  adb install -r $DIST/app-debug.apk"
if [ "$RELEASE" = 1 ]; then
  echo "Play Console upload: $DIST/app-release.aab   (see PLAY-STORE.md)"
fi
