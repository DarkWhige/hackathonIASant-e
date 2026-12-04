package fr.kap.app;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Synthèse vocale Android (la WebView n'implémente pas speechSynthesis).
 * speak() se résout à la fin de la phrase (ou quand elle est interrompue par stop()).
 */
@CapacitorPlugin(name = "Tts")
public class TtsPlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;
    private boolean initDone = false;
    private final List<Runnable> pending = new ArrayList<>();
    private final Map<String, PluginCall> calls = new ConcurrentHashMap<>();
    private int nextId = 0;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            ready = status == TextToSpeech.SUCCESS;
            initDone = true;
            if (ready) {
                tts.setLanguage(Locale.FRANCE);
                tts.setSpeechRate(0.92f); // un peu plus lent : voix calme
            }
            for (Runnable r : pending) r.run();
            pending.clear();
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onDone(String id) { finish(id); }
            @Override public void onError(String id) { finish(id); }
            @Override public void onStop(String id, boolean interrupted) { finish(id); }
        });
    }

    private void finish(String id) {
        PluginCall call = calls.remove(id);
        if (call != null) call.resolve();
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        Runnable run = () -> {
            if (!ready) {
                call.reject("Synthèse vocale indisponible sur ce téléphone", "UNAVAILABLE");
                return;
            }
            String id = "u" + (nextId++);
            calls.put(id, call);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
        };
        // Le moteur vocal s'initialise de façon asynchrone : on attend s'il n'est pas prêt
        if (!initDone) pending.add(run);
        else run.run();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) tts.stop();
        // Résout les phrases en attente (onStop n'est pas toujours appelé)
        for (String id : calls.keySet()) finish(id);
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
    }
}
