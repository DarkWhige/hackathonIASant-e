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
        String transcript = intent.getStringExtra(WakeWordService.EXTRA_TRANSCRIPT);
        if (transcript != null && !transcript.isEmpty()) WakeWordPlugin.pendingTranscript = transcript;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setTurnScreenOn(true);
            KeyguardManager km = getSystemService(KeyguardManager.class);
            if (km != null && km.isKeyguardLocked()) km.requestDismissKeyguard(this, null);
        }
    }
}
