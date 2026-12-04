# kap — prototype

App web React (Vite + Tailwind v4 + React Router), pensée pour téléphone Android.
Maquettes : Figma, page 2 « Interface v3 ».

## Lancer

```bash
docker compose up --build
```

- PC : http://localhost:5173
- Android (même Wi-Fi que le PC) : http://<IP-du-PC>:5173 (`hostname -I` pour l'IP)
- Installable sur l'écran d'accueil : menu Chrome → « Ajouter à l'écran d'accueil ».

Le code est monté dans le conteneur : les modifications dans `frontend/src` se rechargent à chaud.
Après ajout d'une dépendance dans `package.json` : `docker compose up --build -V`.

## APK Android

```bash
./apk.sh
```

Construit l'APK dans Docker (Node + JDK + SDK Android, rien à installer sur le PC),
puis, si un téléphone est branché avec le débogage USB, l'installe et le lance via `adb`.
Sinon l'APK est dans `frontend/apk/a-mon-rythme.apk`.
Le premier build télécharge le SDK et Gradle (long) ; les suivants sont mis en cache.

## Structure

- `frontend/src/index.css` — tokens (couleurs, polices) issus du Figma
- `frontend/src/App.tsx` — routes des 15 écrans
- `frontend/src/screens/` — écrans (`Accueil` implémenté, les autres en `Placeholder`)
- `frontend/src/components/Dock.tsx` — barre de navigation du bas
- `frontend/src/assets/icons/` — icônes SVG exportées du Figma
- `frontend/android/` — projet Android généré par Capacitor
- `frontend/Dockerfile.android`, `frontend/scripts/build-apk.sh`, `apk.sh` — build APK

## Assistant vocal « Hey Kap » (Android)

Mon espace → **Commande vocale** : active une écoute en arrière-plan (notification permanente).
Dire « Hey Kap » affiche une bulle par-dessus les autres apps qui retranscrit en direct ce qui est dit ;
« Ouvrir dans kap » transforme le texte en note d'incident.

- Reconnaissance 100 % hors ligne (Vosk, modèle français `vosk-model-small-fr-0.22`, téléchargé par `scripts/build-apk.sh`).
- Autorisations : micro, notifications, « Afficher par-dessus les autres applis » (sinon simple notification).
- Xiaomi / HyperOS : batterie « Pas de restrictions » et « Fenêtres pop-up en arrière-plan » pour éviter que l'écoute soit coupée.
- Code natif : `frontend/android/app/src/main/java/fr/kap/app/` (`WakeWordService`, `AssistantOverlay`, `WakeWordPlugin`).
