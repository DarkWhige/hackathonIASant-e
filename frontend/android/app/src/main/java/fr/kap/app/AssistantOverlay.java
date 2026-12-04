package fr.kap.app;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Bulle « assistant » affichée par-dessus les autres apps quand « Hey Kap » est entendu :
 * bordure lumineuse animée, barres de voix et transcription en direct.
 * Nécessite l'autorisation « Afficher par-dessus les autres applis ».
 */
class AssistantOverlay {

    interface Listener {
        void onStopListening();
        void onClose();
        void onOpen();
    }

    private static final int INK = Color.parseColor("#1D2733");
    private static final int VIOLET = Color.parseColor("#6E62C4");
    private static final int[] GLOW = {
        Color.parseColor("#8E84D6"), Color.parseColor("#2C7A72"), Color.parseColor("#D45D45"), Color.parseColor("#8E84D6")
    };

    private final Context ctx;
    private final WindowManager wm;
    private final Listener listener;

    private FrameLayout root;
    private GradientDrawable border;
    private TextView status, transcript, reply;
    private String openLabel = null;
    private LinearLayout actions;
    private final View[] bars = new View[4];
    private ValueAnimator glowAnim, barsAnim;
    private String finalText = "";
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable autoClose = this::closeIfShowing;

    private void closeIfShowing() {
        if (root != null) listener.onClose();
    }

    AssistantOverlay(Context ctx, Listener listener) {
        this.ctx = ctx;
        this.wm = ctx.getSystemService(WindowManager.class);
        this.listener = listener;
    }

    boolean isShowing() {
        return root != null;
    }

    /** Ouvre la bulle en mode écoute. */
    void show() {
        handler.removeCallbacks(autoClose);
        if (root == null) build();
        status.setText("Kap vous écoute…");
        transcript.setText("Parlez, je retranscris.");
        transcript.setTextColor(Color.argb(170, 255, 255, 255));
        transcript.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        reply.setVisibility(View.GONE);
        openLabel = null;
        showActions(false);
        startAnimations();
    }

    /** Dictée terminée, en attente de Gemini. */
    void showThinking(String text) {
        if (root == null) return;
        finalText = text;
        status.setText("Kap réfléchit…");
        transcript.setText("« " + text + " »");
        transcript.setTextColor(Color.argb(200, 255, 255, 255));
        transcript.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        actions.removeAllViews();
        actions.addView(button("Fermer", false, v -> listener.onClose()));
    }

    /** Réponse de l'assistant ; « screenLabel » non nul = un écran va s'ouvrir. */
    void showAnswer(String answer, String screenLabel, boolean fromAi) {
        if (root == null) return;
        stopAnimations();
        status.setText(fromAi ? "Kap · Gemini" : "Kap · hors ligne");
        reply.setText(answer);
        reply.setVisibility(View.VISIBLE);
        openLabel = screenLabel;
        showActions(true);
        handler.removeCallbacks(autoClose);
        if (screenLabel == null) handler.postDelayed(autoClose, 8000);
    }

    /** Texte en cours de reconnaissance. */
    void setTranscript(String text) {
        if (root == null || text.isEmpty()) return;
        transcript.setText(text);
        transcript.setTextColor(Color.WHITE);
    }

    /** Fin de l'écoute : texte final + boutons. */
    void showDone(String text) {
        if (root == null) return;
        finalText = text;
        stopAnimations();
        if (text.isEmpty()) {
            status.setText("Je n’ai rien entendu");
            transcript.setText("Redites « Hey Kap » pour réessayer.");
            transcript.setTextColor(Color.argb(200, 255, 255, 255));
        } else {
            status.setText("Retranscription");
            transcript.setText(text);
            transcript.setTextColor(Color.WHITE);
        }
        showActions(true);
        // La bulle se ferme seule si on ne la touche pas
        handler.postDelayed(autoClose, text.isEmpty() ? 4000 : 30000);
    }

    void hide() {
        handler.removeCallbacks(autoClose);
        stopAnimations();
        if (root != null) {
            try {
                wm.removeView(root);
            } catch (Exception ignored) {
            }
            root = null;
        }
    }

    // ---------- construction de la vue (sans XML) ----------

    private void build() {
        root = new FrameLayout(ctx);
        root.setPadding(dp(12), 0, dp(12), dp(24));

        // Bordure dégradée animée (effet « IA ») autour de la carte
        FrameLayout glow = new FrameLayout(ctx);
        border = new GradientDrawable(GradientDrawable.Orientation.TL_BR, GLOW);
        border.setCornerRadius(dp(30));
        glow.setBackground(border);
        glow.setPadding(dp(2), dp(2), dp(2), dp(2));
        glow.setElevation(dp(12));

        LinearLayout card = new LinearLayout(ctx);
        card.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.argb(245, Color.red(INK), Color.green(INK), Color.blue(INK)));
        bg.setCornerRadius(dp(28));
        card.setBackground(bg);
        card.setPadding(dp(20), dp(18), dp(20), dp(18));

        // En-tête : étincelle + état + barres de voix
        LinearLayout head = new LinearLayout(ctx);
        head.setGravity(Gravity.CENTER_VERTICAL);
        TextView spark = text("✦", 18, Color.parseColor("#D9D4FF"), true);
        status = text("", 14, Color.argb(230, 255, 255, 255), true);
        status.setPadding(dp(8), 0, 0, 0);
        head.addView(spark);
        head.addView(status, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        LinearLayout wave = new LinearLayout(ctx);
        wave.setGravity(Gravity.CENTER_VERTICAL);
        for (int i = 0; i < bars.length; i++) {
            View b = new View(ctx);
            GradientDrawable bd = new GradientDrawable();
            bd.setColor(GLOW[i % 3]);
            bd.setCornerRadius(dp(2));
            b.setBackground(bd);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(4), dp(18));
            lp.leftMargin = dp(3);
            wave.addView(b, lp);
            bars[i] = b;
        }
        head.addView(wave);
        // Croix toujours visible : on peut fermer à tout moment, même pendant l'écoute
        TextView close = text("✕", 18, Color.WHITE, true);
        close.setGravity(Gravity.CENTER);
        close.setContentDescription("Fermer");
        close.setOnClickListener(v -> listener.onClose());
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(dp(44), dp(44));
        clp.leftMargin = dp(8);
        clp.rightMargin = -dp(10);
        head.addView(close, clp);
        card.addView(head);

        transcript = text("", 20, Color.WHITE, false);
        transcript.setLineSpacing(0, 1.15f);
        transcript.setMaxLines(6);
        transcript.setPadding(0, dp(12), 0, dp(4));
        transcript.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        card.addView(transcript);

        reply = text("", 20, Color.WHITE, true);
        reply.setLineSpacing(0, 1.15f);
        reply.setPadding(0, dp(8), 0, 0);
        reply.setVisibility(View.GONE);
        reply.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        card.addView(reply);

        actions = new LinearLayout(ctx);
        actions.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
        actions.setPadding(0, dp(12), 0, 0);
        card.addView(actions);

        glow.addView(card);
        root.addView(glow, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE,
            // Ne prend pas le clavier, et laisse passer les touchers en dehors de la bulle
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
            PixelFormat.TRANSLUCENT
        );
        lp.gravity = Gravity.BOTTOM;
        wm.addView(root, lp);

        // Entrée : glisse depuis le bas
        root.setAlpha(0f);
        root.setTranslationY(dp(120));
        root.animate().alpha(1f).translationY(0).setDuration(320).setInterpolator(new DecelerateInterpolator(2f)).start();
    }

    private void showActions(boolean done) {
        actions.removeAllViews();
        if (!done) {
            actions.addView(button("Arrêter", false, v -> listener.onStopListening()));
            return;
        }
        actions.addView(button("Fermer", false, v -> listener.onClose()));
        if (openLabel == null) return; // rien à ouvrir : seulement « Fermer »
        View gap = new View(ctx);
        actions.addView(gap, new LinearLayout.LayoutParams(dp(10), 1));
        actions.addView(button("Ouvrir " + openLabel, true, v -> listener.onOpen()));
    }

    // ---------- animations ----------

    private void startAnimations() {
        stopAnimations();
        glowAnim = ValueAnimator.ofFloat(0f, 1f);
        glowAnim.setDuration(2400);
        glowAnim.setRepeatCount(ValueAnimator.INFINITE);
        glowAnim.addUpdateListener(a -> {
            float t = (float) a.getAnimatedValue();
            int n = GLOW.length - 1;
            int[] c = new int[n + 1];
            for (int i = 0; i <= n; i++) c[i] = GLOW[(i + (int) (t * n)) % n];
            border.setColors(c);
            border.setOrientation(t < 0.5f ? GradientDrawable.Orientation.TL_BR : GradientDrawable.Orientation.BL_TR);
        });
        glowAnim.start();

        barsAnim = ValueAnimator.ofFloat(0f, (float) (Math.PI * 2));
        barsAnim.setDuration(900);
        barsAnim.setRepeatCount(ValueAnimator.INFINITE);
        barsAnim.addUpdateListener(a -> {
            float t = (float) a.getAnimatedValue();
            for (int i = 0; i < bars.length; i++) {
                bars[i].setScaleY(0.35f + 0.65f * (float) Math.abs(Math.sin(t + i * 0.8)));
            }
        });
        barsAnim.start();
    }

    private void stopAnimations() {
        if (glowAnim != null) glowAnim.cancel();
        if (barsAnim != null) barsAnim.cancel();
        glowAnim = barsAnim = null;
        for (View b : bars) if (b != null) b.setScaleY(0.35f);
    }

    // ---------- utilitaires ----------

    private TextView text(String s, int sp, int color, boolean bold) {
        TextView t = new TextView(ctx);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private TextView button(String label, boolean primary, View.OnClickListener onClick) {
        TextView b = text(label, 15, Color.WHITE, true);
        b.setGravity(Gravity.CENTER);
        b.setMinHeight(dp(48)); // cible tactile accessible
        b.setPadding(dp(18), 0, dp(18), 0);
        GradientDrawable d = new GradientDrawable();
        d.setCornerRadius(dp(24));
        if (primary) d.setColor(VIOLET);
        else d.setStroke(dp(1), Color.argb(150, 255, 255, 255));
        b.setBackground(d);
        b.setOnClickListener(onClick);
        return b;
    }

    private int dp(int v) {
        return Math.round(v * ctx.getResources().getDisplayMetrics().density);
    }
}
