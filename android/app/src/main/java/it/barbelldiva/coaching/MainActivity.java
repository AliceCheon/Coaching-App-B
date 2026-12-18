package it.barbelldiva.coaching;

import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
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

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(HealthConnectDivaPlugin.class);
        registerPlugin(GoogleAccessoDivaPlugin.class);
        registerPlugin(NotificheDivaPlugin.class);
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
        try { PromemoriaDiva.INSTANCE.pianificaTutti(this); } catch (Exception ignored) {}
        EdgeToEdge.enable(this);
        registraGestoIndietro();
        try { if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE); } catch (Exception ignored) {}
        svuotaCacheSeVersioneNuova();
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
