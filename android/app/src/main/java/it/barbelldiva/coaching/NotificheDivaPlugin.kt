package it.barbelldiva.coaching

import android.Manifest
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

/* Ponte JS <-> promemoria nativi (v2.05). La logica vera sta in
 * PromemoriaDiva; qui solo stato, salvataggio impostazioni, permesso
 * notifiche, scorciatoia alle impostazioni «allarmi precisi» e la
 * sezione da aprire quando si arriva dal tocco su una notifica. */
@CapacitorPlugin(
    name = "NotificheDiva",
    permissions = [Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notifiche")]
)
class NotificheDivaPlugin : Plugin() {

    private fun statoJson(): JSObject {
        val out = JSObject()
        out.put("permesso", PromemoriaDiva.permessoConcesso(context))
        out.put("notificheAttive", PromemoriaDiva.notificheAttive(context))
        out.put("canaleImportanza", PromemoriaDiva.importanzaCanale(context))
        out.put("orariPrecisi", PromemoriaDiva.orariPrecisiConsentiti(context))
        out.put("batteriaLibera", PromemoriaDiva.batteriaLibera(context))
        out.put("ultimoSuonato", PromemoriaDiva.ultimoSuonato(context))
        out.put("ultimoEvento", PromemoriaDiva.ultimoEvento(context))
        out.put("ultimoEsito", PromemoriaDiva.ultimoEsito(context))
        /* Diagnosi vera v2.37: Non disturbare/Modalità, canale, tendina,
         * prossimo allarme persistito ed esiti per voce. */
        out.put("nonDisturbare", PromemoriaDiva.nonDisturbareAttivo(context))
        out.put("filtroInterruzione", PromemoriaDiva.filtroInterruzione(context))
        out.put("canaleBypassDnd", PromemoriaDiva.canaleBypassDnd(context))
        out.put("canaleLockscreen", PromemoriaDiva.canaleLockscreen(context))
        out.put("canaleSuono", PromemoriaDiva.canaleSuono(context))
        val tendina = PromemoriaDiva.inTendina(context)
        out.put("inTendina", tendina.size)
        out.put("inTendinaId", tendina.joinToString(","))
        val prossimi = JSObject()
        PromemoriaDiva.prossimi(context).forEach { (id, quando) -> prossimi.put(id, quando) }
        out.put("prossimi", prossimi)
        val pianificazione = JSObject()
        PromemoriaDiva.pianificazioneEsiti(context).forEach { (id, esito) -> pianificazione.put(id, esito) }
        out.put("pianificazione", pianificazione)
        val ultimi = JSObject()
        PromemoriaDiva.ultimiPerVoce(context).forEach { (id, coppia) ->
            val riga = JSObject(); riga.put("quando", coppia.first); riga.put("esito", coppia.second)
            ultimi.put(id, riga)
        }
        out.put("ultimi", ultimi)
        val prova = PromemoriaDiva.ultimoProva(context)
        out.put("ultimoProvaQuando", prova.first); out.put("ultimoProvaEsito", prova.second)
        val provaVera = PromemoriaDiva.ultimoProvaVera(context, "checkin")
        out.put("ultimoProvaVeraQuando", provaVera.first); out.put("ultimoProvaVeraEsito", provaVera.second)
        return out
    }

    @PluginMethod
    fun provaOra(call: PluginCall) {
        val mostrata = PromemoriaDiva.provaOra(context)
        val out = statoJson(); out.put("mostrata", mostrata); call.resolve(out)
    }

    @PluginMethod
    fun provaTraUnMinuto(call: PluginCall) {
        val quando = PromemoriaDiva.provaTraUnMinuto(context)
        val out = statoJson(); out.put("quando", quando); call.resolve(out)
    }

    /* Prova VERA tra 2 minuti sulla voce scelta (default check-in):
     * stesso percorso del promemoria vero, allarme vero intatto. */
    @PluginMethod
    fun provaVera(call: PluginCall) {
        val quando = PromemoriaDiva.provaVeraTraDueMinuti(context, call.getString("id", "checkin"))
        val out = statoJson(); out.put("quando", quando); call.resolve(out)
    }

    @PluginMethod
    fun apriImpostazioniNotifiche(call: PluginCall) {
        try {
            val intento = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intento); call.resolve(statoJson())
        } catch (e: Exception) {
            call.reject("Impostazioni notifiche non apribili da qui.", e)
        }
    }

    @PluginMethod
    fun apriImpostazioniBatteria(call: PluginCall) {
        try {
            /* Scheda della nostra app: da li' Batteria > Non limitata
             * e limiti background Samsung, senza cercare nella lista. */
            val intento = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + context.packageName))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intento); call.resolve(statoJson())
        } catch (e: Exception) {
            call.reject("Impostazioni batteria non apribili da qui.", e)
        }
    }

    @PluginMethod
    fun stato(call: PluginCall) {
        call.resolve(statoJson())
    }

    @PluginMethod
    fun salvaImpostazioni(call: PluginCall) {
        val impostazioni = call.getObject("impostazioni")
        if (impostazioni == null) {
            call.reject("Impostazioni promemoria mancanti.")
            return
        }
        PromemoriaDiva.salvaImpostazioni(context, impostazioni.toString())
        call.resolve(statoJson())
    }

    @PluginMethod
    fun richiediPermesso(call: PluginCall) {
        if (Build.VERSION.SDK_INT < 33 || PromemoriaDiva.permessoConcesso(context)) {
            PromemoriaDiva.pianificaTutti(context)
            call.resolve(statoJson())
            return
        }
        requestPermissionForAlias("notifiche", call, "permessoRisposto")
    }

    @PermissionCallback
    fun permessoRisposto(call: PluginCall) {
        PromemoriaDiva.pianificaTutti(context)
        call.resolve(statoJson())
    }

    /* Apre la schermata Android «Allarmi e promemoria» per questa app:
     * il consenso agli orari precisi lo dà Alice, l'app non può darlo da sé. */
    @PluginMethod
    fun apriImpostazioniPrecisi(call: PluginCall) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val intento = Intent(
                    Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:" + context.packageName)
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intento)
            }
            call.resolve(statoJson())
        } catch (e: Exception) {
            call.reject("Impostazioni Android non apribili da qui: cercale in Impostazioni > App > Barbell Diva.", e)
        }
    }

    /* Sezione lasciata dal tocco su una notifica: si consuma una volta. */
    @PluginMethod
    fun sezioneInAttesa(call: PluginCall) {
        val prefs = context.getSharedPreferences(PromemoriaDiva.PREFS, Context.MODE_PRIVATE)
        val sezione = prefs.getString(PromemoriaDiva.CHIAVE_SEZIONE, null)
        if (!sezione.isNullOrBlank()) {
            prefs.edit().remove(PromemoriaDiva.CHIAVE_SEZIONE).apply()
        }
        val out = JSObject()
        out.put("sezione", sezione ?: "")
        call.resolve(out)
    }
}
