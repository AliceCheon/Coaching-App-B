package it.barbelldiva.coaching

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.PowerManager
import org.json.JSONObject
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.temporal.TemporalAdjusters

/* Promemoria locali della Diva (v2.05): cinque allarmi generati dal
 * telefono, nessun server. Le impostazioni (acceso/orario per voce)
 * vivono in SharedPreferences, così sopravvivono a chiusura app,
 * aggiornamento e riavvio; il ricevitore di avvio riprogramma tutto.
 *
 * Orari in Europe/Rome anche se il telefono viaggia. Precisione onesta:
 * allarme esatto solo se Android lo consente (canScheduleExactAlarms),
 * altrimenti allarme inesatto che può slittare di qualche minuto.
 * Niente USE_EXACT_ALARM: quello è riservato ad app sveglia/calendario. */
object PromemoriaDiva {
    const val PREFS = "notifiche-diva"
    const val CHIAVE_IMPOSTAZIONI = "impostazioni"
    const val CHIAVE_SEZIONE = "sezioneInAttesa"
    const val EXTRA_SEZIONE = "bdSezione"
    const val EXTRA_ID = "bdPromemoria"
    private const val CANALE = "diva-promemoria"
    const val CHIAVE_ULTIMO = "ultimoSuonato"
    const val CHIAVE_ULTIMO_ESITO = "ultimoEsito"
    private const val CODICE_PROVA = 2199
    private val ZONA: ZoneId = ZoneId.of("Europe/Rome")

    data class Voce(
        val id: String,
        val codice: Int,
        val sezione: String,
        val ritmo: String,
        val oraPredefinita: String,
        val titoli: List<String>,
        val frasi: List<String>
    )

    val VOCI: List<Voce> = listOf(
        Voce(
            "checkin", 2101, "casa", "giornaliero", "11:00",
            listOf("Check-in, diva 💜", "La Diva ti chiama ✨", "Cinque segnali, trenta secondi"),
            listOf(
                "Energia, sonno, DOMS, stress, fame: dimmi come stai oggi.",
                "Il check-in di oggi ti aspetta in Dashboard. Io ho la penna pronta.",
                "Un segnale solo va bene lo stesso. Vieni a dirmelo?",
                "Come va oggi, davvero? Segnalo prima di dimenticarlo."
            )
        ),
        Voce(
            "dopoPranzo", 2102, "alimentazione", "giornaliero", "14:30",
            listOf("Dopo pranzo 🍽", "Pancia contenta?", "La Diva dopo mangiato"),
            listOf(
                "Fame, voglie, gonfiore: come ti senti dopo pranzo?",
                "Trenta secondi in Alimentazione e la giornata è registrata.",
                "Leggera o appesantita? Dillo alla Diva, senza giudizio.",
                "Il dopo-pranzo di oggi: lo segniamo insieme?"
            )
        ),
        Voce(
            "questionario", 2103, "questionario", "lunedi", "12:00",
            listOf("Questionario del lunedì 📋", "La settimana in parole tue", "Diva Bot fa le domande"),
            listOf(
                "Affaticamento, stress, benessere: il questionario settimanale ti aspetta.",
                "Nuova settimana, nuovo questionario. Io prendo appunti.",
                "Com'è andata davvero la settimana scorsa? Raccontamelo qui.",
                "Dieci minuti per te e per la coach: questionario del lunedì."
            )
        ),
        Voce(
            "peso", 2104, "corpo", "lunedi", "11:00",
            listOf("Peso del lunedì ⚖️", "La pesata della settimana", "Un numero, niente drammi"),
            listOf(
                "È lunedì: la pesata della settimana va in Corpo.",
                "Il peso è solo un numero, io guardo il trend. Segnalo?",
                "Bilancia, trenta secondi, fatto. La Diva registra.",
                "Pesata del lunedì: stessa ora, stessa diva."
            )
        ),
        Voce(
            "misure", 2105, "pliche", "primoDelMese", "11:00",
            listOf("Pliche e circonferenze 📐", "Il controllo del mese", "Metro e plicometro, diva"),
            listOf(
                "1° del mese: pliche e circonferenze in Corpo, con calma.",
                "Le misure del mese raccontano più della bilancia. Le prendiamo?",
                "Metro alla mano: oggi si aggiorna lo storico delle misure.",
                "Controllo mensile della Diva: pliche e circonferenze ti aspettano."
            )
        )
    )

    fun voce(id: String?): Voce? = VOCI.firstOrNull { it.id == id }

    /* Impostazioni salvate in forma sana: voci note, orari HH:mm validi. */
    fun impostazioni(context: Context): Map<String, Pair<Boolean, LocalTime>> {
        val grezze = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(CHIAVE_IMPOSTAZIONI, null)
        val json = try {
            if (grezze.isNullOrBlank()) JSONObject() else JSONObject(grezze)
        } catch (e: Exception) {
            JSONObject()
        }
        return VOCI.associate { v ->
            val o = json.optJSONObject(v.id)
            val acceso = o?.optBoolean("acceso", true) ?: true
            val oraTesto = o?.optString("ora", v.oraPredefinita) ?: v.oraPredefinita
            val ora = try {
                LocalTime.parse(oraTesto)
            } catch (e: Exception) {
                LocalTime.parse(v.oraPredefinita)
            }
            v.id to Pair(acceso, ora)
        }
    }

    fun salvaImpostazioni(context: Context, json: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(CHIAVE_IMPOSTAZIONI, json).apply()
        pianificaTutti(context)
    }

    /* La prossima occorrenza in Europe/Rome, sempre nel futuro. */
    fun prossima(voce: Voce, ora: LocalTime, adesso: ZonedDateTime): ZonedDateTime {
        val oggi = adesso.toLocalDate()
        return when (voce.ritmo) {
            "lunedi" -> {
                var giorno = oggi.with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY))
                var quando = ZonedDateTime.of(giorno, ora, ZONA)
                if (!quando.isAfter(adesso)) {
                    giorno = giorno.plusWeeks(1)
                    quando = ZonedDateTime.of(giorno, ora, ZONA)
                }
                quando
            }
            "primoDelMese" -> {
                var giorno = LocalDate.of(oggi.year, oggi.month, 1)
                var quando = ZonedDateTime.of(giorno, ora, ZONA)
                if (!quando.isAfter(adesso)) {
                    giorno = giorno.plusMonths(1)
                    quando = ZonedDateTime.of(giorno, ora, ZONA)
                }
                quando
            }
            else -> {
                var quando = ZonedDateTime.of(oggi, ora, ZONA)
                if (!quando.isAfter(adesso)) quando = quando.plusDays(1)
                quando
            }
        }
    }

    private fun intentoAllarme(context: Context, voce: Voce): PendingIntent {
        val intento = Intent(context, RicevitorePromemoria::class.java)
            .setAction("it.barbelldiva.coaching.PROMEMORIA." + voce.id)
            .putExtra(EXTRA_ID, voce.id)
        return PendingIntent.getBroadcast(
            context, voce.codice, intento,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    fun orariPrecisiConsentiti(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val allarmi = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return allarmi.canScheduleExactAlarms()
    }

    fun permessoConcesso(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < 33) return true
        return context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
    }

    fun notificheAttive(context: Context): Boolean {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return manager.areNotificationsEnabled()
    }

    /* -1 = canale non ancora creato; 0 = bloccato; 1-2 = silenzioso/basso;
     * 3 = normale; 4-5 = alto. Samsung puo' abbassarlo dalle impostazioni:
     * l'app non puo' rialzarlo da sola, va detto in schermata. */
    fun importanzaCanale(context: Context): Int {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return manager.getNotificationChannel(CANALE)?.importance ?: -1
    }

    fun batteriaLibera(context: Context): Boolean {
        val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return power.isIgnoringBatteryOptimizations(context.packageName)
    }

    fun prossimi(context: Context): Map<String, Long> {
        val impostazioni = impostazioni(context)
        val adesso = ZonedDateTime.now(ZONA)
        return VOCI.associate { voce ->
            val (acceso, ora) = impostazioni[voce.id] ?: Pair(true, LocalTime.parse(voce.oraPredefinita))
            voce.id to if (acceso) prossima(voce, ora, adesso).toInstant().toEpochMilli() else 0L
        }
    }

    fun ultimoSuonato(context: Context): Long =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong(CHIAVE_ULTIMO, 0L)

    fun ultimoEsito(context: Context): String =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(CHIAVE_ULTIMO_ESITO, "") ?: ""

    private fun registraEsito(context: Context, esito: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putLong(CHIAVE_ULTIMO, System.currentTimeMillis())
            .putString(CHIAVE_ULTIMO_ESITO, esito).apply()
    }

    /* Riprogramma le cinque voci: accese = un allarme alla prossima
     * occorrenza, spente = allarme cancellato. Idempotente: si può
     * chiamare a ogni avvio, salvataggio, riavvio telefono. */
    fun pianificaTutti(context: Context) {
        val allarmi = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val impostazioni = impostazioni(context)
        val adesso = ZonedDateTime.now(ZONA)
        val precisi = orariPrecisiConsentiti(context)
        for (voce in VOCI) {
            val (acceso, ora) = impostazioni[voce.id] ?: Pair(true, LocalTime.parse(voce.oraPredefinita))
            val pendente = intentoAllarme(context, voce)
            if (!acceso) {
                allarmi.cancel(pendente)
                continue
            }
            val quando = prossima(voce, ora, adesso).toInstant().toEpochMilli()
            try {
                if (precisi) {
                    allarmi.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
                } else {
                    allarmi.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
                }
            } catch (e: SecurityException) {
                /* Permesso esatto revocato tra il controllo e la scrittura:
                 * si ripiega sull'inesatto invece di perdere il promemoria. */
                try {
                    allarmi.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
                } catch (ignored: Exception) {
                    // Il prossimo avvio dell'app riprogramma comunque.
                }
            }
        }
    }

    private fun creaCanale(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (manager.getNotificationChannel(CANALE) == null) {
            val canale = NotificationChannel(
                CANALE, "Promemoria della Diva", NotificationManager.IMPORTANCE_HIGH
            )
            canale.description = "Check-in, dopo pranzo, questionario, peso e misure"
            canale.enableVibration(true)
            canale.setShowBadge(true)
            manager.createNotificationChannel(canale)
        }
    }

    /* Mostra la notifica della voce (se il permesso c'è) e riprogramma la
     * prossima occorrenza: la catena non si spezza mai. */
    fun suona(context: Context, id: String?) {
        if (id == "prova") { provaOra(context, true); return }
        val voce = voce(id) ?: return
        pianificaTutti(context)
        if (!permessoConcesso(context) || !notificheAttive(context)) {
            registraEsito(context, voce.id + ": bloccata da permesso/notifiche spente")
            return
        }
        creaCanale(context)
        val giornoAnno = LocalDate.now(ZONA).dayOfYear
        val titolo = voce.titoli[giornoAnno % voce.titoli.size]
        val testo = voce.frasi[giornoAnno % voce.frasi.size]
        val apri = Intent(context, MainActivity::class.java)
            .setAction("it.barbelldiva.coaching.APRI." + voce.id)
            .putExtra(EXTRA_SEZIONE, voce.sezione)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pendente = PendingIntent.getActivity(
            context, voce.codice + 100, apri,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notifica = Notification.Builder(context, CANALE)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(titolo)
            .setContentText(testo)
            .setStyle(Notification.BigTextStyle().bigText(testo))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(pendente)
            .build()
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(voce.codice, notifica)
        registraEsito(context, voce.id + ": mostrata")
    }

    /* Prova immediata visibile: separa "permesso/canale" da "allarme".
     * Se questa non compare, il problema e' permesso, canale o Samsung;
     * se compare ma quella tra 1 minuto no, e' allarme/batteria. */
    fun provaOra(context: Context, daAllarme: Boolean = false): Boolean {
        if (!permessoConcesso(context) || !notificheAttive(context)) {
            registraEsito(context, "prova: bloccata da permesso/notifiche spente")
            return false
        }
        creaCanale(context)
        val apri = Intent(context, MainActivity::class.java)
            .setAction("it.barbelldiva.coaching.APRI.prova")
            .putExtra(EXTRA_SEZIONE, "notifiche")
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pendente = PendingIntent.getActivity(
            context, CODICE_PROVA + 100, apri,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val testo = if (daAllarme)
            "Prova arrivata dopo 1 minuto: allarme e notifica funzionano 💜"
        else
            "Prova immediata riuscita: permesso e canale funzionano 💜"
        val notifica = Notification.Builder(context, CANALE)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Prova promemoria Diva 🔔")
            .setContentText(testo)
            .setStyle(Notification.BigTextStyle().bigText(testo))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(pendente)
            .build()
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(CODICE_PROVA, notifica)
        registraEsito(context, if (daAllarme) "prova 1 minuto: mostrata" else "prova immediata: mostrata")
        return true
    }

    fun provaTraUnMinuto(context: Context): Long {
        val quando = System.currentTimeMillis() + 60_000L
        val intento = Intent(context, RicevitorePromemoria::class.java)
            .setAction("it.barbelldiva.coaching.PROMEMORIA.prova")
            .putExtra(EXTRA_ID, "prova")
        val pendente = PendingIntent.getBroadcast(
            context, CODICE_PROVA, intento,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val allarmi = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        try {
            if (orariPrecisiConsentiti(context)) {
                allarmi.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
            } else {
                allarmi.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
            }
        } catch (e: SecurityException) {
            allarmi.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
        }
        registraEsito(context, "prova 1 minuto: programmata")
        return quando
    }
}
