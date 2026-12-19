package it.barbelldiva.coaching;

import android.content.SharedPreferences;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Ponte JS <-> OTA nativo (v2.22). Il JS scarica da GitHub Pages e verifica
 * SHA-256; qui si parcheggia il bundle in filesDir/ota/<build>/, si
 * riverificano gli hash su disco (difesa in profondità: anche un JS
 * compromesso non può far applicare file diversi dal manifest) e si
 * gestiscono conferma avvio / rollback. Nessun permesso nuovo.
 */
@CapacitorPlugin(name = "OtaDiva")
public class OtaDivaPlugin extends Plugin {

    private JSObject statoJson() {
        SharedPreferences p = OtaDiva.prefs(getContext());
        JSObject out = new JSObject();
        out.put("buildAttiva", p.getString("buildAttiva", null));
        out.put("buildPrecedente", p.getString("buildPrecedente", null));
        out.put("buildInAttesa", p.getString("buildInAttesa", null));
        out.put("buildRifiutata", p.getString("buildRifiutata", null));
        out.put("confermata", p.getBoolean("confermata", true));
        out.put("stato", p.getString("stato", "asset-apk"));
        out.put("ultimoControllo", p.getString("ultimoControllo", null));
        out.put("ultimoErrore", p.getString("ultimoErrore", null));
        return out;
    }

    @PluginMethod
    public void stato(PluginCall call) { call.resolve(statoJson()); }

    @PluginMethod
    public void iniziaPreparazione(PluginCall call) {
        String build = call.getString("build");
        if (build == null || !build.matches("^b[0-9]+\\.[0-9]+-[A-Za-z0-9-]+$")) {
            call.reject("build non valida"); return;
        }
        OtaDiva.cancella(OtaDiva.cartellaBundle(getContext(), build));
        OtaDiva.cartellaBundle(getContext(), build).mkdirs();
        call.resolve(statoJson());
    }

    @PluginMethod
    public void scriviFile(PluginCall call) {
        String build = call.getString("build");
        String path = call.getString("path");
        String base64 = call.getString("base64");
        if (build == null || !OtaDiva.percorsoAmmesso(path) || base64 == null) {
            call.reject("percorso non ammesso: " + path); return;
        }
        try {
            File dir = OtaDiva.cartellaBundle(getContext(), build);
            File destinazione = new File(dir, path);
            // Niente fughe dalla cartella del bundle, anche con path strani.
            if (!destinazione.getCanonicalPath().startsWith(dir.getCanonicalPath() + File.separator)) {
                call.reject("percorso fuori dal bundle: " + path); return;
            }
            OtaDiva.scrivi(destinazione, Base64.decode(base64, Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("scrittura fallita: " + path, e);
        }
    }

    @PluginMethod
    public void completaPreparazione(PluginCall call) {
        String build = call.getString("build");
        try {
            JSONArray file = call.getData().optJSONArray("file");
            if (build == null || file == null || file.length() < 10) {
                call.reject("elenco file mancante"); return;
            }
            File dir = OtaDiva.cartellaBundle(getContext(), build);
            // Riverifica nativa: ogni file su disco deve tornare col manifest.
            for (int i = 0; i < file.length(); i++) {
                JSONObject voce = file.getJSONObject(i);
                String path = voce.optString("path");
                if (!OtaDiva.percorsoAmmesso(path)) { call.reject("percorso non ammesso: " + path); return; }
                File f = new File(dir, path);
                if (!f.isFile() || f.length() != voce.optLong("bytes")
                        || !OtaDiva.sha256(f).equals(voce.optString("sha256"))) {
                    OtaDiva.cancella(dir);
                    call.reject("verifica nativa fallita: " + path); return;
                }
            }
            if (!OtaDiva.bundleValido(dir)) {
                OtaDiva.cancella(dir);
                call.reject("bundle incompleto"); return;
            }
            OtaDiva.prefs(getContext()).edit()
                .putString("buildInAttesa", build)
                .putString("stato", "in-attesa")
                .putString("ultimoControllo", OtaDiva.ora())
                .remove("ultimoErrore")
                .commit();
            call.resolve(statoJson());
        } catch (Exception e) {
            call.reject("completamento fallito", e);
        }
    }

    @PluginMethod
    public void annullaPreparazione(PluginCall call) {
        String build = call.getString("build");
        if (build != null) OtaDiva.cancella(OtaDiva.cartellaBundle(getContext(), build));
        call.resolve(statoJson());
    }

    @PluginMethod
    public void confermaAvvio(PluginCall call) {
        OtaDiva.confermaAvvio(getContext(), call.getString("build"));
        call.resolve(statoJson());
    }

    @PluginMethod
    public void segnalaErroreAvvio(PluginCall call) {
        String motivo = call.getString("motivo", "avvio non riuscito");
        OtaDiva.rollback(getContext(), motivo);
        ricarica();
        call.resolve(statoJson());
    }

    @PluginMethod
    public void tornaIndietro(PluginCall call) {
        if (!OtaDiva.tornaIndietro(getContext())) {
            call.reject("nessuna versione precedente"); return;
        }
        ricarica();
        call.resolve(statoJson());
    }

    @PluginMethod
    public void registraControllo(PluginCall call) {
        SharedPreferences.Editor e = OtaDiva.prefs(getContext()).edit()
            .putString("ultimoControllo", OtaDiva.ora());
        String errore = call.getString("errore");
        if (errore != null && !errore.isEmpty()) e.putString("ultimoErrore", errore);
        e.commit();
        call.resolve(statoJson());
    }

    private void ricarica() {
        try {
            String attiva = OtaDiva.prefs(getContext()).getString("buildAttiva", null);
            if (attiva != null) {
                getBridge().setServerBasePath(
                    OtaDiva.cartellaBundle(getContext(), attiva).getAbsolutePath());
            } else {
                getBridge().setServerAssetPath("public");
            }
        } catch (Exception ignored) {
            // Al prossimo avvio preparaAvvio rimette il percorso giusto.
        }
    }
}
