package fr.kap.app;

import android.app.KeyguardManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WakeWordPlugin.class);
        registerPlugin(TtsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        handleWake(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleWake(intent);
    }

    // Ouverture par « Hey Kap » : on allume l'écran et on demande le déverrouillage
    // (les données de l'enfant ne s'affichent jamais par-dessus l'écran verrouillé).
    private void handleWake(Intent intent) {
        if (intent == null || !intent.getBooleanExtra(WakeWordService.EXTRA_WAKE, false)) return;
        // Commande vocale décidée par Gemini : écran à ouvrir (+ note d'incident)
        WakeWordPlugin.setPendingCommand(
            intent.getStringExtra(WakeWordService.EXTRA_ROUTE),
            intent.getStringExtra(WakeWordService.EXTRA_TRANSCRIPT));
        if (getBridge() != null) {
            com.getcapacitor.PluginHandle h = getBridge().getPlugin("WakeWord");
            if (h != null) ((WakeWordPlugin) h.getInstance()).emitCommand();
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setTurnScreenOn(true);
            KeyguardManager km = getSystemService(KeyguardManager.class);
            if (km != null && km.isKeyguardLocked()) km.requestDismissKeyguard(this, null);
        }
    }
}
