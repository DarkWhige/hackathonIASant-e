#!/bin/sh
# Lancé dans le conteneur "apk" : build web -> sync Capacitor -> APK debug dans /app/apk/
set -e
cd /app
npm install --no-audit --no-fund
npm run build
[ -d android ] || npx cap add android
npx cap sync android
# Modèle de reconnaissance vocale hors ligne pour « Hey Kap » (~40 Mo, téléchargé une seule fois)
MODEL=android/app/src/main/assets/model-fr
if [ ! -f "$MODEL/uuid" ]; then
  echo "Téléchargement du modèle vocal français…"
  curl -sSL -o /tmp/model.zip https://alphacephei.com/vosk/models/vosk-model-small-fr-0.22.zip
  rm -rf /tmp/model && unzip -q /tmp/model.zip -d /tmp/model
  mkdir -p "$(dirname "$MODEL")" && rm -rf "$MODEL" && mv /tmp/model/vosk-model-small-fr-0.22 "$MODEL"
  echo vosk-model-small-fr-0.22 > "$MODEL/uuid"
fi
# Clé de signature de debug stable (sinon une nouvelle clé à chaque build)
KEY=android/app/debug.keystore
[ -f "$KEY" ] || keytool -genkeypair -v -keystore "$KEY" -storepass android -keypass android \
  -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
(cd android && ./gradlew assembleDebug --no-daemon -q)
mkdir -p apk && cp android/app/build/outputs/apk/debug/app-debug.apk apk/kap.apk
# Fichiers créés par root dans le dossier monté : on les rend à l'utilisateur du PC
chown -R "${HOST_UID:-1000}:${HOST_GID:-1000}" android apk dist package-lock.json tsconfig.tsbuildinfo 2>/dev/null || true
echo "APK prêt : frontend/apk/kap.apk"
