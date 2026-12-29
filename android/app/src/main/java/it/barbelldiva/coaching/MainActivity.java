package it.barbelldiva.coaching;

import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.view.View;
import android.view.ViewGroup;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.health.connect.client.PermissionController;
import com.getcapacitor.BridgeActivity;
import java.util.Collections;
import java.util.Set;
import java.util.function.Consumer;

public class MainActivity extends BridgeActivity {
    private ActivityResultLauncher<Set<String>> launcherPermessiSalute;
    private Consumer<Set<String>> attesaPermessiSalute;
    private boolean inPrimoPiano = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(HealthConnectDivaPlugin.class);
        registerPlugin(GoogleAccessoDivaPlugin.class);
        registerPlugin(NotificheDivaPlugin.class);
        registerPlugin(OtaDivaPlugin.class);
        // v2.90: lettura del testo nelle immagini (report Fitdays), ML Kit offline.
        registerPlugin(TestoDivaPlugin.class);
        // OTA v2.22: applica il bundle web in attesa (o fa rollback se il
        // precedente non ha confermato l'avvio) PRIMA che Capacitor legga
        // il percorso da servire. Login/dati/bozze non vengono toccati.
        OtaDiva.preparaAvvio(this);
        launcherPermessiSalute = registerForActivityResult(
            PermissionController.createRequestPermissionResultContract(),
            concessi -> {
                Consumer<Set<String>> attesa = attesaPermessiSalute;
                attesaPermessiSalute = null;
                if (attesa != null) attesa.accept(concessi != null ? concessi : Collections.emptySet());
            }
        );
        super.onCreate(savedInstanceState);
        ricordaSezioneNotifica(getIntent());
        // Promemoria v2.05: a ogni avvio gli allarmi si riallineano alle
        // impostazioni salvate (copre anche aggiornamento app e permessi nuovi).
        try { PromemoriaDiva.INSTANCE.pianificaTutti(this); PromemoriaDiva.INSTANCE.recuperoPersi(this); } catch (Exception ignored) {}
        EdgeToEdge.enable(this);
        schermoIntero();
        registraGestoIndietro();
        try { if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE); } catch (Exception ignored) {}
        svuotaCacheSeVersioneNuova();
        watchdogOta();
    }

    @Override public void onResume() {
        super.onResume(); inPrimoPiano = true;
        schermoIntero();
        // v2.37: ritorno da impostazioni Samsung (batteria/permessi) o
        // riapertura: gli allarmi si riarmano e un promemoria perso oggi
        // entro 3 ore viene recuperato una tantum, senza duplicati.
        try { PromemoriaDiva.INSTANCE.pianificaTutti(this); PromemoriaDiva.INSTANCE.recuperoPersi(this); } catch (Exception ignored) {}
    }
    @Override public void onPause() { inPrimoPiano = false; super.onPause(); }

    @Override public void onConfigurationChanged(Configuration nuova) {
        super.onConfigurationChanged(nuova);
        schermoInteroARaffica();
    }

    @Override public void onWindowFocusChanged(boolean haFocus) {
        super.onWindowFocusChanged(haFocus);
        if (haFocus) schermoInteroARaffica();
    }

    /* Cover -> aperto: Samsung cambia display/densita senza ricreare
     * l'activity (configChanges). La WebView restava alla misura vecchia:
     * app all'84% e banda bianca fuori dalla pagina. Qui finestra, decor,
     * content e tutta la catena sopra la WebView tornano MATCH_PARENT a
     * ogni cambio, con fondo scuro: niente bianco, niente banda. */

    /* Samsung assesta display/densita' in piu' istanti durante l'apertura:
     * un solo schermoIntero() puo' cadere sulle misure vecchie della cover
     * e restare scrauso. Raffica breve, poi basta. */
    private void schermoInteroARaffica() {
        schermoIntero();
        Handler h = new Handler(Looper.getMainLooper());
        for (long ritardo : new long[]{80, 250, 600, 1200}) {
            h.postDelayed(this::schermoIntero, ritardo);
        }
    }

    private void schermoIntero() {
        try {
            getWindow().setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
            getWindow().setBackgroundDrawable(new ColorDrawable(Color.rgb(7, 8, 23)));
            View decor = getWindow().getDecorView();
            decor.setBackgroundColor(Color.rgb(7, 8, 23));
            allarga(decor);
            View content = findViewById(android.R.id.content);
            if (content != null) { content.setBackgroundColor(Color.rgb(7, 8, 23)); allarga(content); }
            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView w = getBridge().getWebView();
                w.setBackgroundColor(Color.rgb(7, 8, 23));
                w.getSettings().setUseWideViewPort(true);
                w.getSettings().setLoadWithOverviewMode(false);
                w.setInitialScale(0);
                View v = w;
                while (v != null) {
                    allarga(v);
                    v.requestLayout();
                    v.invalidate();
                    v = v.getParent() instanceof View ? (View) v.getParent() : null;
                }
                w.post(() -> { allarga(w); w.requestLayout(); w.invalidate(); });
            }
        } catch (Exception ignored) {}
    }

    private void allarga(View v) {
        ViewGroup.LayoutParams lp = v.getLayoutParams();
        if (lp == null) {
            v.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        } else if (lp.width != ViewGroup.LayoutParams.MATCH_PARENT
                || lp.height != ViewGroup.LayoutParams.MATCH_PARENT) {
            lp.width = ViewGroup.LayoutParams.MATCH_PARENT;
            lp.height = ViewGroup.LayoutParams.MATCH_PARENT;
            v.setLayoutParams(lp);
        }
    }

    /* Se il bundle OTA attivo non conferma l'avvio entro 15 s in primo
     * piano (schermata mai renderizzata, anche se il JS del bundle e'
     * rotto del tutto), rollback automatico e ricarica sulla versione
     * precedente o sugli asset dell'APK. */
    private void watchdogOta() {
        try {
            android.content.SharedPreferences p = OtaDiva.prefs(this);
            if (p.getString("buildAttiva", null) == null || p.getBoolean("confermata", true)) return;
            new Handler(Looper.getMainLooper()).postDelayed(this::controllaAvvioOta, 15000);
        } catch (Exception ignored) {}
    }

    private void controllaAvvioOta() {
        try {
            android.content.SharedPreferences p = OtaDiva.prefs(this);
            if (p.getString("buildAttiva", null) == null || p.getBoolean("confermata", true)) return;
            if (!inPrimoPiano) {
                new Handler(Looper.getMainLooper()).postDelayed(this::controllaAvvioOta, 15000);
                return;
            }
            if (getBridge() == null || getBridge().getWebView() == null) return;
            getBridge().getWebView().evaluateJavascript(
                "window.__BD_AVVIO_OK===true?'ok':'no'",
                valore -> {
                    try {
                        android.content.SharedPreferences p2 = OtaDiva.prefs(this);
                        if (p2.getBoolean("confermata", true)) return;
                        if (valore != null && valore.contains("ok")) {
                            OtaDiva.confermaAvvio(this, p2.getString("buildAttiva", null));
                            return;
                        }
                        OtaDiva.rollback(this, "avvio non confermato entro 15 secondi");
                        String attiva = OtaDiva.prefs(this).getString("buildAttiva", null);
                        if (attiva != null) {
                            getBridge().setServerBasePath(
                                OtaDiva.cartellaBundle(this, attiva).getAbsolutePath());
                        } else {
                            getBridge().setServerAssetPath("public");
                        }
                    } catch (Exception ignored) {}
                });
        } catch (Exception ignored) {}
    }

    /* Dopo un aggiornamento APK la WebView puo' servire la vecchia pagina
     * iniziale dalla cache (schermata piatta "Barbell Diva..." bloccata).
     * Al primo avvio di una versionCode nuova svuotiamo solo la cache
     * delle pagine e ricarichiamo: dati locali e codice di abbinamento
     * (localStorage/IndexedDB) NON vengono toccati. */
    private void svuotaCacheSeVersioneNuova() {
        try {
            int versione = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            SharedPreferences prefs = getSharedPreferences("avvio", MODE_PRIVATE);
            if (prefs.getInt("versionCodeVista", 0) != versione) {
                prefs.edit().putInt("versionCodeVista", versione).commit();
                if (getBridge() != null) {
                    WebView webView = getBridge().getWebView();
                    if (webView != null) {
                        webView.getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);
                        webView.clearCache(true);
                        webView.reload();
                    }
                }
            }
        } catch (Exception ignored) {
            // Se qualcosa va storto qui, l'app deve partire comunque.
        }
    }

    private void registraGestoIndietro() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                try {
                    if (getBridge() == null || getBridge().getWebView() == null) { moveTaskToBack(true); return; }
                    getBridge().getWebView().evaluateJavascript(
                        "(function(){try{return window.BD_INDIETRO && window.BD_INDIETRO()===true ? 'gestito' : 'libero';}catch(e){return 'libero';}})()",
                        valore -> { if (valore == null || !valore.contains("gestito")) moveTaskToBack(true); });
                } catch (Exception ignored) { moveTaskToBack(true); }
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        ricordaSezioneNotifica(intent);
        // App gia' aperta dietro la notifica: si chiede alla pagina di
        // consumare la sezione in attesa senza aspettare il prossimo avvio.
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(
                    "window.BD_NOTIFICHE && window.BD_NOTIFICHE.apriSezioneInAttesa && window.BD_NOTIFICHE.apriSezioneInAttesa()",
                    null);
            }
        } catch (Exception ignored) {}
    }

    /* Tocco su un promemoria: la sezione da aprire si parcheggia nelle
     * preferenze; la pagina la consuma una volta (plugin NotificheDiva),
     * cosi' funziona sia ad app chiusa sia ad app gia' aperta. */
    private void ricordaSezioneNotifica(Intent intent) {
        try {
            if (intent == null) return;
            String sezione = intent.getStringExtra(PromemoriaDiva.EXTRA_SEZIONE);
            if (sezione != null && !sezione.trim().isEmpty()) {
                getSharedPreferences(PromemoriaDiva.PREFS, MODE_PRIVATE)
                    .edit().putString(PromemoriaDiva.CHIAVE_SEZIONE, sezione.trim()).apply();
            }
        } catch (Exception ignored) {}
    }

    public void richiediPermessiSalute(Set<String> permessi, Consumer<Set<String>> esito) {
        attesaPermessiSalute = esito;
        launcherPermessiSalute.launch(permessi);
    }
}
