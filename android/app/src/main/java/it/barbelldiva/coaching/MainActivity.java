package it.barbelldiva.coaching;

import android.content.SharedPreferences;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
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
        launcherPermessiSalute = registerForActivityResult(
            PermissionController.createRequestPermissionResultContract(),
            concessi -> {
                Consumer<Set<String>> attesa = attesaPermessiSalute;
                attesaPermessiSalute = null;
                if (attesa != null) attesa.accept(concessi != null ? concessi : Collections.emptySet());
            }
        );
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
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
                prefs.edit().putInt("versionCodeVista", versione).apply();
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

    public void richiediPermessiSalute(Set<String> permessi, Consumer<Set<String>> esito) {
        attesaPermessiSalute = esito;
        launcherPermessiSalute.launch(permessi);
    }
}
