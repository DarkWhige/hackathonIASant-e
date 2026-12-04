package fr.kap.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Pont JS ⇄ Android pour l'écoute « Hey Kap » (voir src/lib/wakeWord.ts). */
@CapacitorPlugin(
    name = "WakeWord",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class WakeWordPlugin extends Plugin {

    private static final String PREFS = "wake_word";

    /** Dernière commande vocale (écran + note), récupérée une fois par l'app web. */
    private static volatile String pendingRoute = null, pendingNote = null;

    static void setPendingCommand(String route, String note) {
        pendingRoute = route;
        pendingNote = note;
    }

    /** Prévient le JS qu'une commande attend (app déjà ouverte au premier plan). */
    void emitCommand() {
        notifyListeners("command", new JSObject());
    }

    @PluginMethod
    public void takeCommand(PluginCall call) {
        JSObject r = new JSObject();
        r.put("route", pendingRoute);
        r.put("note", pendingNote);
        pendingRoute = null;
        pendingNote = null;
        call.resolve(r);
    }

    /** Clé et modèles Gemini (lus par le service « Hey Kap »). */
    @PluginMethod
    public void configureAi(PluginCall call) {
        GeminiClient.configure(getContext(), call.getString("apiKey", ""), call.getString("models", ""), call.getString("childName", "l'enfant"));
        call.resolve();
    }

    /** Coupe l'écoute « Hey Kap » sans changer le réglage (le micro est utilisé ailleurs, ex. écran de crise). */
    @PluginMethod
    public void pause(PluginCall call) {
        WakeWordService.stop(getContext());
        call.resolve();
    }

    static void setEnabled(Context ctx, boolean on) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("enabled", on).apply();
    }

    static boolean isEnabled(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("enabled", false);
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(state());
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAliases(new String[] { "microphone", "notifications" }, call, "afterPermissions");
            return;
        }
        launch(call);
    }

    @PermissionCallback
    private void afterPermissions(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Autorisation du micro refusée", "PERMISSION_DENIED");
            return;
        }
        launch(call);
    }

    private void launch(PluginCall call) {
        setEnabled(getContext(), true);
        WakeWordService.start(getContext());
        JSObject s = state();
        s.put("running", true);
        call.resolve(s);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        setEnabled(getContext(), false);
        WakeWordService.stop(getContext());
        JSObject s = state();
        s.put("running", false);
        call.resolve(s);
    }

    /** Réglage « Superposition / ouvrir par-dessus les autres apps » : requis pour ouvrir kap depuis l'arrière-plan. */
    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /** Fiche système de l'app (batterie, démarrage auto, pop-ups Xiaomi…). */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    private JSObject state() {
        JSObject s = new JSObject();
        s.put("enabled", isEnabled(getContext()));
        s.put("running", WakeWordService.running);
        s.put("canOpenFromBackground", Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || Settings.canDrawOverlays(getContext()));
        s.put("microphone", getPermissionState("microphone") == PermissionState.GRANTED);
        return s;
    }
}
