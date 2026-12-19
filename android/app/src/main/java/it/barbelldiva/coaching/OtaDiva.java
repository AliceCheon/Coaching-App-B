package it.barbelldiva.coaching;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Aggiornamenti web automatici (OTA) v2.22 — stato e sicurezza nativi.
 *
 * Il bundle web scaricato e verificato (SHA-256 lato JS) vive in
 * filesDir/ota/<build>/ e viene servito da Capacitor tramite
 * CAP_SERVER_PATH (stessa origine https://localhost: login, dati e bozze
 * in localStorage/IndexedDB non vengono mai toccati).
 *
 * Regole:
 *  - un bundle "in attesa" si applica solo all'avvio successivo
 *    (preparaAvvio, chiamato da MainActivity PRIMA di super.onCreate,
 *    cosi' Capacitor legge gia' il percorso giusto);
 *  - il bundle attivo deve confermare l'avvio (schermata renderizzata);
 *    se non conferma entro il watchdog, o per due avvii di fila, si torna
 *    indietro da soli al bundle precedente o agli asset dell'APK e quella
 *    build viene rifiutata (niente loop di re-download);
 *  - un APK nuovo (versionCode cambiato) azzera i bundle OTA: si riparte
 *    dagli asset appena installati, come fa Capacitor col suo percorso.
 */
public final class OtaDiva {
    static final String PREFS = "ota-diva";
    private static final String CAP_PREFS = "CapWebViewSettings";
    private static final String CAP_PATH = "serverBasePath";
    static final int MAX_AVVII_SENZA_CONFERMA = 2;

    private OtaDiva() {}

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static File cartellaBundle(Context ctx, String build) {
        return new File(new File(ctx.getFilesDir(), "ota"), build.replaceAll("[^A-Za-z0-9._-]", "_"));
    }

    static boolean bundleValido(File dir) {
        return dir != null && new File(dir, "index.html").isFile()
            && new File(dir, "mobile/index.html").isFile()
            && new File(dir, "app-config-b.js").isFile();
    }

    private static void impostaPercorsoCapacitor(Context ctx, String percorso) {
        ctx.getSharedPreferences(CAP_PREFS, Context.MODE_PRIVATE)
            .edit().putString(CAP_PATH, percorso == null ? "" : percorso).commit();
    }

    static String ora() {
        return new SimpleDateFormat("dd/MM/yyyy HH:mm", Locale.ITALY).format(new Date());
    }

    /** Da chiamare in MainActivity.onCreate PRIMA di super.onCreate. */
    public static void preparaAvvio(Context ctx) {
        try {
            SharedPreferences p = prefs(ctx);
            int versionCode = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0).versionCode;
            if (p.getInt("versionCodeVisto", 0) != versionCode) {
                // APK nuovo: i bundle OTA del binario precedente non valgono.
                cancellaTuttiIBundle(ctx);
                p.edit().clear().putInt("versionCodeVisto", versionCode).commit();
                impostaPercorsoCapacitor(ctx, "");
                return;
            }
            String inAttesa = p.getString("buildInAttesa", null);
            if (inAttesa != null && bundleValido(cartellaBundle(ctx, inAttesa))) {
                SharedPreferences.Editor e = p.edit();
                String attiva = p.getString("buildAttiva", null);
                if (attiva != null && bundleValido(cartellaBundle(ctx, attiva))) {
                    e.putString("buildPrecedente", attiva);
                } else {
                    e.remove("buildPrecedente");
                }
                e.putString("buildAttiva", inAttesa)
                    .remove("buildInAttesa")
                    .putBoolean("confermata", false)
                    .putInt("tentativiAvvio", 1)
                    .putString("stato", "in-prova")
                    .commit();
                impostaPercorsoCapacitor(ctx, cartellaBundle(ctx, inAttesa).getAbsolutePath());
                return;
            }
            if (inAttesa != null) {
                p.edit().remove("buildInAttesa")
                    .putString("ultimoErrore", "bundle in attesa incompleto, scartato (" + ora() + ")").commit();
                cancella(cartellaBundle(ctx, inAttesa));
            }
            String attiva = p.getString("buildAttiva", null);
            if (attiva == null) { impostaPercorsoCapacitor(ctx, ""); return; }
            if (!bundleValido(cartellaBundle(ctx, attiva))) {
                rollback(ctx, "bundle attivo mancante o incompleto");
                return;
            }
            if (!p.getBoolean("confermata", false)) {
                int tentativi = p.getInt("tentativiAvvio", 0) + 1;
                if (tentativi > MAX_AVVII_SENZA_CONFERMA) {
                    rollback(ctx, "avvio non confermato per " + MAX_AVVII_SENZA_CONFERMA + " volte");
                    return;
                }
                p.edit().putInt("tentativiAvvio", tentativi).commit();
            }
            impostaPercorsoCapacitor(ctx, cartellaBundle(ctx, attiva).getAbsolutePath());
        } catch (Exception ignored) {
            // In dubbio si parte dagli asset dell'APK: mai bloccare l'avvio.
            try { impostaPercorsoCapacitor(ctx, ""); } catch (Exception ignored2) {}
        }
    }

    /** Torna al bundle precedente (o agli asset APK) e rifiuta la build rotta. */
    public static synchronized void rollback(Context ctx, String motivo) {
        SharedPreferences p = prefs(ctx);
        String attiva = p.getString("buildAttiva", null);
        String precedente = p.getString("buildPrecedente", null);
        SharedPreferences.Editor e = p.edit();
        if (attiva != null) e.putString("buildRifiutata", attiva);
        if (precedente != null && bundleValido(cartellaBundle(ctx, precedente))) {
            e.putString("buildAttiva", precedente);
            impostaPercorsoCapacitor(ctx, cartellaBundle(ctx, precedente).getAbsolutePath());
        } else {
            e.remove("buildAttiva");
            impostaPercorsoCapacitor(ctx, "");
        }
        e.remove("buildPrecedente").remove("buildInAttesa")
            .putBoolean("confermata", true).putInt("tentativiAvvio", 0)
            .putString("stato", "rollback")
            .putString("ultimoErrore", motivo + " (" + ora() + "): tornata alla versione precedente")
            .commit();
        if (attiva != null) cancella(cartellaBundle(ctx, attiva));
    }

    public static synchronized void confermaAvvio(Context ctx, String build) {
        SharedPreferences p = prefs(ctx);
        String attiva = p.getString("buildAttiva", null);
        if (attiva == null || !attiva.equals(build)) return; // asset APK o già a posto
        p.edit().putBoolean("confermata", true).putInt("tentativiAvvio", 0)
            .putString("stato", "aggiornato").remove("ultimoErrore").commit();
        // Si tengono solo attiva + precedente (rollback manuale possibile).
        String precedente = p.getString("buildPrecedente", null);
        File[] cartelle = new File(ctx.getFilesDir(), "ota").listFiles();
        if (cartelle != null) {
            for (File f : cartelle) {
                String nome = f.getName();
                if (!nome.equals(attiva) && !nome.equals(precedente)) cancella(f);
            }
        }
    }

    /** Rollback manuale da Altro: scambia attiva/precedente e ricarica. */
    public static synchronized boolean tornaIndietro(Context ctx) {
        SharedPreferences p = prefs(ctx);
        String attiva = p.getString("buildAttiva", null);
        String precedente = p.getString("buildPrecedente", null);
        if (precedente == null || !bundleValido(cartellaBundle(ctx, precedente))) return false;
        SharedPreferences.Editor e = p.edit()
            .putString("buildAttiva", precedente)
            .putBoolean("confermata", true).putInt("tentativiAvvio", 0)
            .putString("stato", "rollback-manuale");
        if (attiva != null) {
            e.putString("buildRifiutata", attiva).remove("buildPrecedente");
        }
        e.commit();
        impostaPercorsoCapacitor(ctx, cartellaBundle(ctx, precedente).getAbsolutePath());
        if (attiva != null) cancella(cartellaBundle(ctx, attiva));
        return true;
    }

    static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        }
        StringBuilder sb = new StringBuilder();
        for (byte b : md.digest()) sb.append(String.format("%02x", b));
        return sb.toString();
    }

    static void scrivi(File destinazione, byte[] contenuto) throws Exception {
        File padre = destinazione.getParentFile();
        if (padre != null && !padre.exists()) padre.mkdirs();
        try (FileOutputStream out = new FileOutputStream(destinazione)) {
            out.write(contenuto);
        }
    }

    static void cancella(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] figli = f.listFiles();
            if (figli != null) for (File figlio : figli) cancella(figlio);
        }
        f.delete();
    }

    private static void cancellaTuttiIBundle(Context ctx) {
        cancella(new File(ctx.getFilesDir(), "ota"));
    }

    static boolean percorsoAmmesso(String path) {
        if (path == null || path.contains("..") || path.startsWith("/")) return false;
        if (path.equals("index.html") || path.equals("app-config-b.js")) return true;
        return path.matches("^(mobile|comune)/[A-Za-z0-9._/-]+\\.(js|html|css|json|webmanifest|png|woff2|svg)$");
    }
}
