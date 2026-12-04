#!/bin/sh
# Construit l'APK dans Docker puis l'installe et le lance sur le téléphone branché (adb).
set -e
cd "$(dirname "$0")"
HOST_UID=$(id -u) HOST_GID=$(id -g) docker compose run --rm --build apk
APK=frontend/apk/kap.apk

if ! adb get-state >/dev/null 2>&1; then
  echo "Aucun téléphone détecté par adb : APK disponible dans $APK"
  exit 0
fi
adb install -r "$APK"
adb shell monkey -p fr.kap.app -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
echo "Installé et lancé sur le téléphone."
