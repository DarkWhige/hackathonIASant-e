package fr.kap.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Comprend une commande vocale avec Gemini Flash et choisit l'écran de kap à ouvrir.
 * Si Gemini ne répond pas (réseau, 503…), un routage local par mots-clés prend le relais.
 */
class GeminiClient {

    static final String PREFS = "kap_ai";
    private static final String TAG = "Gemini";

    /** Décision : écran à ouvrir (ou "aucun"), phrase de réponse, note éventuelle pour l'incident. */
    static class Decision {
        String screen = "aucun";
        String reply = "";
        String note = null;
        boolean fromAi = false;
    }

    static final String[] SCREENS = { "aucun", "accueil", "crise", "incident", "fiche", "reactions", "formation", "transmettre", "enfants", "espace" };

    static void configure(Context ctx, String apiKey, String models, String childName) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("key", apiKey).putString("models", models).putString("child", childName).apply();
    }

    /** Mot de code « plan koala » : lance le mode crise sans attendre Gemini. */
    static boolean isKoala(String transcript) {
        String t = Normalizer.normalize(transcript.toLowerCase(Locale.FRENCH), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return t.matches(".*\\b(k|c|qu)o+ ?a+ ?las?\\b.*");
    }

    /** Appel bloquant : à lancer hors du thread principal. */
    static Decision decide(Context ctx, String transcript) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String key = p.getString("key", "");
        String child = p.getString("child", "l'enfant");
        if (!key.isEmpty()) {
            for (String model : p.getString("models", "gemini-3.5-flash").split(",")) {
                try {
                    Decision d = ask(key, model.trim(), child, transcript);
                    if (d != null) return d;
                } catch (Exception e) {
                    Log.w(TAG, model + " : " + e.getMessage());
                }
            }
        }
        return local(transcript, child);
    }

    private static Decision ask(String key, String model, String child, String transcript) throws Exception {
        String system = "Tu es Kap, l'assistant vocal d'une application qui aide les adultes (enseignants, éducateurs, parents) "
            + "à accompagner " + child + ", un enfant aux besoins particuliers. L'utilisateur parle à voix haute ; la transcription "
            + "peut contenir des erreurs de reconnaissance. Choisis l'écran à ouvrir :\n"
            + "- crise : situation de crise ou de tension en cours, besoin d'aide immédiate, enfant qui s'énerve, danger ; "
            + "« plan koala » (ou « active le plan koala ») est le mot de code qui lance toujours le mode crise ;\n"
            + "- incident : noter, consigner ou raconter un incident passé (mets alors les faits dans 'note') ;\n"
            + "- fiche : informations sur l'enfant ; reactions : déclencheurs, signaux, que faire ;\n"
            + "- formation : s'entraîner, quiz ; transmettre : partager la fiche à quelqu'un ;\n"
            + "- enfants : changer d'enfant ; espace : réglages ; accueil : écran principal ;\n"
            + "- aucun : question générale ou commande incomprise (réponds alors brièvement).\n"
            + "'reponse' : une phrase courte (max 12 mots) en français, ton calme.";
        JSONObject schema = new JSONObject()
            .put("type", "OBJECT")
            .put("properties", new JSONObject()
                .put("ecran", new JSONObject().put("type", "STRING").put("enum", new JSONArray(SCREENS)))
                .put("reponse", new JSONObject().put("type", "STRING"))
                .put("note", new JSONObject().put("type", "STRING").put("nullable", true)))
            .put("required", new JSONArray().put("ecran").put("reponse"));
        JSONObject body = new JSONObject()
            .put("systemInstruction", new JSONObject().put("parts", new JSONArray().put(new JSONObject().put("text", system))))
            .put("contents", new JSONArray().put(new JSONObject().put("role", "user")
                .put("parts", new JSONArray().put(new JSONObject().put("text", transcript)))))
            .put("generationConfig", new JSONObject()
                .put("responseMimeType", "application/json")
                .put("responseSchema", schema)
                .put("temperature", 0.2)
                .put("thinkingConfig", new JSONObject().put("thinkingLevel", "low"))); // réponse en ~3 s

        HttpURLConnection c = (HttpURLConnection) new URL(
            "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent").openConnection();
        c.setConnectTimeout(6000);
        c.setReadTimeout(12000);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json");
        c.setRequestProperty("x-goog-api-key", key);
        try (OutputStream os = c.getOutputStream()) {
            os.write(body.toString().getBytes(StandardCharsets.UTF_8));
        }
        int code = c.getResponseCode();
        if (code != 200) throw new Exception("HTTP " + code);
        JSONObject res = new JSONObject(read(c.getInputStream()));
        JSONArray parts = res.getJSONArray("candidates").getJSONObject(0).getJSONObject("content").getJSONArray("parts");
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < parts.length(); i++) text.append(parts.getJSONObject(i).optString("text", ""));
        JSONObject j = new JSONObject(text.toString());
        Decision d = new Decision();
        d.screen = j.optString("ecran", "aucun");
        d.reply = j.optString("reponse", "");
        d.note = j.isNull("note") ? null : j.optString("note", null);
        d.fromAi = true;
        return d;
    }

    /** Routage hors ligne par mots-clés (si Gemini est indisponible). */
    static Decision local(String transcript, String child) {
        String t = Normalizer.normalize(transcript.toLowerCase(Locale.FRENCH), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        Decision d = new Decision();
        if (t.matches(".*(crise|urgence|au secours|aide|danger|s'enerve|tape|frappe|hurle|koala).*")) {
            d.screen = "crise"; d.reply = "J'ouvre le mode crise.";
        } else if (t.matches(".*(incident|note|noter|consigne|renseign|rapport).*")) {
            d.screen = "incident"; d.reply = "J'ouvre une note d'incident."; d.note = transcript;
        } else if (t.matches(".*(fiche|profil|dossier).*")) {
            d.screen = "fiche"; d.reply = "Voici la fiche de " + child + ".";
        } else if (t.matches(".*(reaction|declencheur|signal|que faire).*")) {
            d.screen = "reactions"; d.reply = "Voici ses réactions.";
        } else if (t.matches(".*(formation|quiz|entrain|exercice).*")) {
            d.screen = "formation"; d.reply = "J'ouvre la formation.";
        } else if (t.matches(".*(partag|transmet|envoi|envoy).*")) {
            d.screen = "transmettre"; d.reply = "Préparons la transmission.";
        } else if (t.matches(".*(enfant|changer).*")) {
            d.screen = "enfants"; d.reply = "Voici les enfants suivis.";
        } else if (t.matches(".*(reglage|parametre|espace|compte).*")) {
            d.screen = "espace"; d.reply = "J'ouvre votre espace.";
        } else if (t.matches(".*(accueil|maison).*")) {
            d.screen = "accueil"; d.reply = "Retour à l'accueil.";
        } else {
            d.reply = "Je n'ai pas compris. Essayez « crise » ou « noter un incident ».";
        }
        return d;
    }

    private static String read(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        return out.toString("UTF-8");
    }
}
