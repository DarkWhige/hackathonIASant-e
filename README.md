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

## Écran de crise : lecture vocale

Les consignes de crise sont lues à voix haute dès l'ouverture (désactivable sur l'écran).
L'étape lue est mise en avant ; toucher une étape relit à partir de celle-ci.
Android : plugin natif `TtsPlugin.java` (la WebView ne fournit pas `speechSynthesis`) ; navigateur : Web Speech API.
La croix de l'écran de crise termine la crise et ouvre le compte rendu d'incident.

## Gemini Flash

Clé dans `frontend/.env.local` (ignoré par git) :

```
VITE_GEMINI_API_KEY=...
# facultatif, modèles essayés dans l'ordre (l'API renvoie souvent 503/404 transitoires)
VITE_GEMINI_MODELS=gemini-3.5-flash,gemini-flash-latest,gemini-3.5-flash-lite,gemini-3.8-flash
```

- **Commandes vocales** (« Hey Kap ») : la phrase dictée est envoyée à Gemini (`GeminiClient.java`), qui choisit l'écran
  (crise, incident + note, fiche, réactions, formation, transmettre, enfants, espace, accueil). La bulle affiche la réponse
  puis ouvre l'écran. Sans réseau / si Gemini échoue : routage local par mots-clés.
- **Crise en direct** (`src/lib/useCrisisAi.ts`) : extraits audio de 6 s envoyés à Gemini avec le profil de l'enfant ;
  il résume ce qu'il entend et réécrit les 3 étapes, relues à voix haute.

⚠️ Prototype : la clé est embarquée dans l'APK (extractible) et l'audio part chez Google.
Pour un usage réel : passer par un serveur proxy, et traiter RGPD / données de santé de mineurs (consentement, AIPD, hébergement HDS).
