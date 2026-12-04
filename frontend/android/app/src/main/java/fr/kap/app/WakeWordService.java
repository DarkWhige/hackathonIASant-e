package fr.kap.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;

/**
 * Écoute en continu « Hey Kap » (reconnaissance Vosk, 100 % hors ligne : aucun son n'est
 * enregistré ni envoyé). Quand le mot-clé est entendu, une bulle s'affiche par-dessus les
 * autres apps et retranscrit en direct ce qui est dit.
 */
public class WakeWordService extends Service {

    public static final String EXTRA_WAKE = "fr.kap.app.WAKE";
    public static final String EXTRA_TRANSCRIPT = "fr.kap.app.TRANSCRIPT";
    public static final String EXTRA_ROUTE = "fr.kap.app.ROUTE";
    static final String ACTION_STOP = "fr.kap.app.WAKE_STOP";
    private static final String TAG = "WakeWord";
    private static final String CHANNEL_LISTEN = "wake_listen";
    private static final String CHANNEL_TRIGGER = "wake_trigger";
    private static final int NOTIF_LISTEN = 1001;
    private static final int NOTIF_TRIGGER = 1002;
    private static final float RATE = 16000.0f;

    // « kap » n'existe pas dans le vocabulaire français : on écoute « cap ».
    // Les mots voisins (cape, cas…) servent de leurres pour limiter les faux déclenchements.
    private static final String GRAMMAR =
        "[\"hey cap\", \"eh cap\", \"et cap\", \"cape\", \"cas\", \"capte\", \"capable\", \"sa\", \"la\", \"[unk]\"]";

    // Fin de la dictée : silence après avoir parlé, rien entendu, ou durée max
    private static final long SILENCE_MS = 2500, NOTHING_MS = 7000, MAX_MS = 30000;

    static volatile boolean running = false;

    private final Handler main = new Handler(Looper.getMainLooper());
    private Model model;
    private Recognizer wakeRec, dictRec;
    private SpeechService wakeSpeech, dictSpeech;
    private AssistantOverlay overlay;
    private long lastTrigger = 0, dictStart = 0, lastHeard = 0;
    private String committed = "", partial = "";
    private final java.util.concurrent.ExecutorService io = java.util.concurrent.Executors.newSingleThreadExecutor();
    private GeminiClient.Decision decision; // action en attente d'ouverture
    private int askId = 0;
    private final Runnable openNow = this::openDecision;

    static void start(Context ctx) {
        androidx.core.content.ContextCompat.startForegroundService(ctx, new Intent(ctx, WakeWordService.class));
    }

    static void stop(Context ctx) {
        ctx.stopService(new Intent(ctx, WakeWordService.class));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            WakeWordPlugin.setEnabled(this, false);
            stopSelf();
            return START_NOT_STICKY;
        }
        createChannels();
        try {
            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE : 0;
            ServiceCompat.startForeground(this, NOTIF_LISTEN, listeningNotification(), type);
        } catch (Exception e) {
            // Android refuse le micro en arrière-plan (ex. redémarrage système) : on s'arrête proprement.
            Log.w(TAG, "startForeground refusé", e);
            stopSelf();
            return START_NOT_STICKY;
        }
        running = true;
        if (overlay == null) overlay = new AssistantOverlay(this, overlayListener);
        if (model == null) loadModel();
        // Pas de redémarrage automatique : Android interdit de rouvrir le micro sans l'app au premier plan.
        return START_NOT_STICKY;
    }

    private void loadModel() {
        StorageService.unpack(this, "model-fr", "model", m -> {
            model = m;
            startWake();
        }, e -> {
            Log.e(TAG, "Modèle vocal introuvable", e);
            stopSelf();
        });
    }

    // ---------- 1. écoute du mot-clé ----------

    private void startWake() {
        if (model == null || wakeSpeech != null) return;
        try {
            wakeRec = new Recognizer(model, RATE, GRAMMAR);
            wakeSpeech = new SpeechService(wakeRec, RATE);
            wakeSpeech.startListening(wakeListener);
            Log.i(TAG, "Écoute de « Hey Kap »");
        } catch (Exception e) {
            Log.e(TAG, "Micro indisponible", e);
            stopSelf();
        }
    }

    private void stopWake() {
        SpeechService s = wakeSpeech;
        wakeSpeech = null; // avant stop() : les résultats tardifs sont ignorés
        if (s != null) {
            s.stop();
            s.shutdown();
        }
        if (wakeRec != null) {
            wakeRec.close();
            wakeRec = null;
        }
    }

    private final RecognitionListener wakeListener = new Listener() {
        @Override
        public void onResult(String hypothesis) {
            if (wakeSpeech == null) return; // résultat tardif après arrêt
            String text = field(hypothesis, "text");
            if (text.isEmpty()) return;
            String[] words = text.split("\\s+");
            // Phrase courte qui se termine par « cap » : « hey cap », « eh cap »…
            boolean match = words.length <= 2 && "cap".equals(words[words.length - 1]);
            long now = SystemClock.elapsedRealtime();
            if (match && now - lastTrigger > 3000) {
                lastTrigger = now;
                onWakeWord();
            }
        }
    };

    private void onWakeWord() {
        boolean canOverlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(this);
        if (!canOverlay) {
            // Sans l'autorisation de superposition : notification à toucher pour ouvrir kap
            notifyOpen();
            return;
        }
        stopWake(); // un seul enregistrement micro à la fois
        overlay.show();
        startDictation();
    }

    // ---------- 2. dictée affichée dans la bulle ----------

    private void startDictation() {
        committed = "";
        partial = "";
        dictStart = lastHeard = SystemClock.elapsedRealtime();
        try {
            dictRec = new Recognizer(model, RATE); // vocabulaire complet
            dictSpeech = new SpeechService(dictRec, RATE);
            dictSpeech.startListening(dictListener);
            main.postDelayed(watchdog, 300);
        } catch (Exception e) {
            Log.e(TAG, "Dictée impossible", e);
            finishDictation();
        }
    }

    private final RecognitionListener dictListener = new Listener() {
        @Override
        public void onPartialResult(String hypothesis) {
            if (dictSpeech == null) return;
            String p = field(hypothesis, "partial");
            if (!p.equals(partial)) {
                partial = p;
                if (!p.isEmpty()) lastHeard = SystemClock.elapsedRealtime();
                overlay.setTranscript(current());
            }
        }

        @Override
        public void onResult(String hypothesis) {
            if (dictSpeech == null) return;
            String t = field(hypothesis, "text");
            partial = "";
            if (!t.isEmpty()) {
                committed = committed.isEmpty() ? t : committed + " " + t;
                lastHeard = SystemClock.elapsedRealtime();
            }
            overlay.setTranscript(current());
        }
    };

    private final Runnable watchdog = new Runnable() {
        @Override
        public void run() {
            if (dictSpeech == null) return;
            long now = SystemClock.elapsedRealtime();
            boolean spoke = !current().isEmpty();
            if ((spoke && now - lastHeard > SILENCE_MS) || (!spoke && now - dictStart > NOTHING_MS) || now - dictStart > MAX_MS) {
                finishDictation();
            } else {
                main.postDelayed(this, 300);
            }
        }
    };

    private String current() {
        String s = committed;
        if (!partial.isEmpty()) s = s.isEmpty() ? partial : s + " " + partial;
        return capitalize(s);
    }

    private void finishDictation() {
        main.removeCallbacks(watchdog);
        String text = current();
        SpeechService s = dictSpeech;
        dictSpeech = null; // avant stop() : les résultats tardifs sont ignorés
        if (s != null) {
            s.stop();
            s.shutdown();
        }
        if (dictRec != null) {
            dictRec.close();
            dictRec = null;
        }
        startWake(); // on recommence à écouter « Hey Kap »
        if (!overlay.isShowing()) return;
        if (text.isEmpty()) {
            overlay.showDone("");
            return;
        }
        // Mot de code « plan koala » : mode crise immédiat, sans appel réseau
        if (GeminiClient.isKoala(text)) {
            GeminiClient.Decision d = new GeminiClient.Decision();
            d.screen = "crise";
            d.reply = "Plan koala activé : j'ouvre le mode crise.";
            overlay.showAnswer(d.reply, label(d.screen), "Kap · Plan koala");
            decision = d;
            main.postDelayed(openNow, 900);
            return;
        }
        // Gemini comprend la demande et choisit l'écran (repli local si indisponible)
        overlay.showThinking(text);
        int id = ++askId;
        io.execute(() -> {
            GeminiClient.Decision d = GeminiClient.decide(this, text);
            main.post(() -> {
                if (id != askId || !overlay.isShowing()) return; // bulle fermée entre-temps
                String label = label(d.screen);
                overlay.showAnswer(d.reply, label, d.fromAi ? "Kap · Gemini" : "Kap · hors ligne");
                if (label != null) {
                    decision = d;
                    main.postDelayed(openNow, 1800); // ouverture automatique
                }
            });
        });
    }

    private final AssistantOverlay.Listener overlayListener = new AssistantOverlay.Listener() {
        @Override
        public void onStopListening() {
            finishDictation();
        }

        @Override
        public void onClose() {
            askId++;
            decision = null;
            main.removeCallbacks(openNow);
            if (dictSpeech != null) finishDictation();
            overlay.hide();
        }

        @Override
        public void onOpen() {
            openDecision();
        }
    };

    /** Ouvre kap sur l'écran choisi (avec la note pour un incident). */
    private void openDecision() {
        main.removeCallbacks(openNow);
        GeminiClient.Decision d = decision;
        decision = null;
        overlay.hide();
        if (d == null) return;
        Intent open = appIntent().putExtra(EXTRA_ROUTE, d.screen);
        if (d.note != null && !d.note.isEmpty()) open.putExtra(EXTRA_TRANSCRIPT, d.note);
        try {
            startActivity(open);
        } catch (Exception e) {
            Log.w(TAG, "Ouverture refusée", e);
        }
    }

    private static String label(String screen) {
        switch (screen) {
            case "crise": return "la crise";
            case "incident": return "l’incident";
            case "fiche": return "la fiche";
            case "reactions": return "les réactions";
            case "formation": return "la formation";
            case "transmettre": return "Transmettre";
            case "enfants": return "les enfants";
            case "espace": return "Mon espace";
            case "accueil": return "l’accueil";
            default: return null;
        }
    }

    // ---------- notifications ----------

    private Intent appIntent() {
        return new Intent(this, MainActivity.class)
            .putExtra(EXTRA_WAKE, true)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
    }

    private void notifyOpen() {
        PendingIntent pi = PendingIntent.getActivity(this, 1, appIntent(), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, CHANNEL_TRIGGER)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("Hey Kap")
            .setContentText("Toucher pour ouvrir kap")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build();
        getSystemService(NotificationManager.class).notify(NOTIF_TRIGGER, n);
    }

    private Notification listeningNotification() {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 2,
            new Intent(this, WakeWordService.class).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CHANNEL_LISTEN)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("Dites « Hey Kap »")
            .setContentText("Écoute hors ligne · rien n'est enregistré")
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(open)
            .addAction(0, "Arrêter", stop)
            .build();
    }

    private void createChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL_LISTEN, "Écoute « Hey Kap »", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(new NotificationChannel(CHANNEL_TRIGGER, "Ouverture par la voix", NotificationManager.IMPORTANCE_HIGH));
    }

    @Override
    public void onDestroy() {
        running = false;
        io.shutdownNow();
        main.removeCallbacks(openNow);
        main.removeCallbacks(watchdog);
        if (overlay != null) overlay.hide();
        if (dictSpeech != null) {
            dictSpeech.stop();
            dictSpeech.shutdown();
            dictSpeech = null;
        }
        if (dictRec != null) {
            dictRec.close();
            dictRec = null;
        }
        stopWake();
        if (model != null) {
            model.close();
            model = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    // ---------- utilitaires ----------

    private static String field(String json, String key) {
        try {
            return new JSONObject(json).optString(key, "").trim();
        } catch (Exception e) {
            return "";
        }
    }

    private static String capitalize(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    /** Écouteur Vosk avec implémentations vides par défaut. */
    private abstract static class Listener implements RecognitionListener {
        @Override public void onPartialResult(String hypothesis) {}
        @Override public void onResult(String hypothesis) {}
        @Override public void onFinalResult(String hypothesis) { onResult(hypothesis); }
        @Override public void onError(Exception e) { Log.e(TAG, "Erreur de reconnaissance", e); }
        @Override public void onTimeout() {}
    }
}
