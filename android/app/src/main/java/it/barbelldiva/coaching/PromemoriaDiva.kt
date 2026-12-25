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
    const val EXTRA_PROVA_VERA = "bdProvaVera"
    const val EXTRA_RECUPERATO = "bdRecuperato"
    const val EXTRA_ORA_PREVISTA = "bdOraPrevista"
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
        recuperoPersi(context)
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

    /* v2.37: prossimo allarme PERSISTITO per voce (quello davvero
     * programmato in AlarmManager all'ultima pianificazione), non un
     * calcolo rifatto a schermo. 0 = spento, errore o mai programmato. */
    fun prossimi(context: Context): Map<String, Long> {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return VOCI.associate { voce -> voce.id to prefs.getLong("prossimo_" + voce.id, 0L) }
    }

    /* Esito dell'ultima pianificazione per voce: errori dichiarati,
     * mai ingoiati (v2.37). */
    fun pianificazioneEsiti(context: Context): Map<String, String> {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return VOCI.associate { voce ->
            voce.id to (prefs.getString("pianificazione_" + voce.id, "") ?: "")
        }
    }

    /* Ultimo esito PER VOCE (quando + testo): la prova non lo sovrascrive
     * più, così si vede se il promemoria vero è mai partito (v2.37). */
    fun ultimiPerVoce(context: Context): Map<String, Pair<Long, String>> {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return VOCI.associate { voce ->
            voce.id to Pair(
                prefs.getLong("ultimo_" + voce.id, 0L),
                prefs.getString("ultimoEsito_" + voce.id, "") ?: ""
            )
        }
    }

    fun ultimoProva(context: Context): Pair<Long, String> {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return Pair(prefs.getLong("ultimoProva", 0L), prefs.getString("ultimoEsitoProva", "") ?: "")
    }

    fun ultimoProvaVera(context: Context, id: String): Pair<Long, String> {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return Pair(
            prefs.getLong("ultimoProvaVera_" + id, 0L),
            prefs.getString("ultimoEsitoProvaVera_" + id, "") ?: ""
        )
    }

    /* --- diagnosi vera v2.37: Non disturbare, canale, tendina --------- */

    /* Filtro interruzioni Android: 1 = tutto passa (niente Non
     * disturbare), 2/3/4 = Non disturbare/Modalità Samsung attiva in
     * qualche forma, 0 = sconosciuto. */
    fun filtroInterruzione(context: Context): Int {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return try { manager.currentInterruptionFilter } catch (e: Exception) { 0 }
    }

    fun nonDisturbareAttivo(context: Context): Boolean =
        filtroInterruzione(context) != NotificationManager.INTERRUPTION_FILTER_ALL &&
            filtroInterruzione(context) != NotificationManager.INTERRUPTION_FILTER_UNKNOWN

    /* Il canale può aggirare il Non disturbare? Solo se Alice/Android
     * glielo hanno concesso: l'app non può concederselo da sola. */
    fun canaleBypassDnd(context: Context): Boolean {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return try { manager.getNotificationChannel(CANALE)?.canBypassDnd() ?: false }
        catch (e: Exception) { false }
    }

    /* Visibilità su schermata di blocco/cover: 1 pubblica, 0 privata,
     * -1 segreta o canale assente. */
    fun canaleLockscreen(context: Context): Int {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return try { manager.getNotificationChannel(CANALE)?.lockscreenVisibility ?: -1 }
        catch (e: Exception) { -1 }
    }

    fun canaleSuono(context: Context): Boolean {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return try { manager.getNotificationChannel(CANALE)?.sound != null }
        catch (e: Exception) { false }
    }

    /* Notifiche della Diva ora in tendina (id): prova che notify() è
     * arrivato in tendina, distinta dal «mostrata» registrato. */
    fun inTendina(context: Context): List<Int> {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return try { manager.activeNotifications.map { it.id } } catch (e: Exception) { emptyList() }
    }

    /* Registro eventi promemoria (ultimi 12, con commit sincrono):
     * programmato preciso/inesatto, scattato, recuperato, bloccato.
     * Il riarmo all'apertura non cancella piu' l'evidenza del perso. */
    fun registraEvento(context: Context, testo: String) {
        try {
            val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val ora = java.time.Instant.now().atZone(ZONA).format(
                java.time.format.DateTimeFormatter.ofPattern("dd/MM HH:mm:ss"))
            val righe = (prefs.getString("eventiPromemoria", "") ?: "")
                .split("\n").filter { it.isNotBlank() }.takeLast(11)
            prefs.edit().putString("eventiPromemoria",
                (righe + (ora + " · " + testo)).joinToString("\n")).commit()
        } catch (e: Exception) { }
    }
    fun ultimoEvento(context: Context): String =
        (context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString("eventiPromemoria", "") ?: "").split("\n").lastOrNull { it.isNotBlank() } ?: ""

    fun ultimoSuonato(context: Context): Long =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getLong(CHIAVE_ULTIMO, 0L)

    fun ultimoEsito(context: Context): String =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(CHIAVE_ULTIMO_ESITO, "") ?: ""

    /* Esito di una voce vera: aggiorna la sua riga e il riepilogo
     * generale. Le prove NON passano di qui (v2.37). */
    private fun registraEsitoVoce(context: Context, id: String, esito: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putLong("ultimo_" + id, System.currentTimeMillis())
            .putString("ultimoEsito_" + id, esito)
            .putLong(CHIAVE_ULTIMO, System.currentTimeMillis())
            .putString(CHIAVE_ULTIMO_ESITO, id + ": " + esito).apply()
    }

    private fun registraEsitoProva(context: Context, esito: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putLong("ultimoProva", System.currentTimeMillis())
            .putString("ultimoEsitoProva", esito).apply()
    }

    /* Riprogramma le cinque voci: accese = un allarme alla prossima
     * occorrenza, spente = allarme cancellato. Idempotente: si può
     * chiamare a ogni avvio, ripresa, salvataggio, riavvio telefono.
     * v2.37: prossimo ed esito persistiti per voce, errori dichiarati. */
    fun pianificaTutti(context: Context) {
        /* Il canale nasce alla pianificazione, non solo quando suona:
         * cosi' diagnosi e impostazioni Samsung lo vedono subito. */
        creaCanale(context)
        val allarmi = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val impostazioni = impostazioni(context)
        val adesso = ZonedDateTime.now(ZONA)
        val precisi = orariPrecisiConsentiti(context)
        val edit = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        for (voce in VOCI) {
            val (acceso, ora) = impostazioni[voce.id] ?: Pair(true, LocalTime.parse(voce.oraPredefinita))
            try {
                val pendente = intentoAllarme(context, voce)
                if (!acceso) {
                    allarmi.cancel(pendente)
                    edit.putLong("prossimo_" + voce.id, 0L)
                    edit.putString("pianificazione_" + voce.id, "spento: allarme cancellato")
                    continue
                }
                val quando = prossima(voce, ora, adesso).toInstant().toEpochMilli()
                if (precisi) {
                    try {
                        allarmi.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
                        edit.putLong("prossimo_" + voce.id, quando)
                        edit.putString("pianificazione_" + voce.id, "allarme preciso programmato")
                        registraEvento(context, voce.id + " programmato preciso")
                    } catch (e: SecurityException) {
                        /* Permesso esatto revocato tra controllo e scrittura:
                         * ripiego inesatto dichiarato, non silenzio. */
                        allarmi.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
                        edit.putLong("prossimo_" + voce.id, quando)
                        edit.putString(
                            "pianificazione_" + voce.id,
                            "allarme inesatto (preciso negato: " + (e.message ?: "SecurityException") + ")"
                        )
                    }
                } else {
                    allarmi.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, pendente)
                    edit.putLong("prossimo_" + voce.id, quando)
                    edit.putString("pianificazione_" + voce.id, "allarme inesatto (orari precisi non consentiti)")
                    registraEvento(context, voce.id + " programmato INESATTO (orari precisi no)")
                }
            } catch (e: Exception) {
                edit.putLong("prossimo_" + voce.id, 0L)
                edit.putString(
                    "pianificazione_" + voce.id,
                    "ERRORE pianificazione: " + e.javaClass.simpleName + " " + (e.message ?: "")
                )
            }
        }
        edit.apply()
    }

    private fun creaCanale(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val esistente = manager.getNotificationChannel(CANALE)
        if (esistente == null) {
            val canale = NotificationChannel(
                CANALE, "Promemoria della Diva", NotificationManager.IMPORTANCE_HIGH
            )
            canale.description = "Check-in, dopo pranzo, questionario, peso e misure"
            canale.enableVibration(true)
            canale.setShowBadge(true)
            /* v2.37: visibile su schermata di blocco e cover Z Flip7. */
            canale.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            manager.createNotificationChannel(canale)
        } else if (esistente.lockscreenVisibility != Notification.VISIBILITY_PUBLIC) {
            /* Canale già creato da versioni vecchie: si prova ad alzare la
             * visibilità a pubblica. Se Alice l'ha abbassata lei in
             * Samsung, Android può ignorarlo: la diagnosi lo dichiara. */
            try {
                esistente.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                manager.createNotificationChannel(esistente)
            } catch (e: Exception) {
                // La diagnosi mostra il valore vero rimasto.
            }
        }
    }

    /* Occorrenza di OGGI se il ritmo la prevede oggi, altrimenti null. */
    private fun occorrenzaOggi(voce: Voce, ora: LocalTime, adesso: ZonedDateTime): ZonedDateTime? {
        val oggi = adesso.toLocalDate()
        val previstaOggi = when (voce.ritmo) {
            "lunedi" -> oggi.dayOfWeek == DayOfWeek.MONDAY
            "primoDelMese" -> oggi.dayOfMonth == 1
            else -> true
        }
        return if (previstaOggi) ZonedDateTime.of(oggi, ora, ZONA) else null
    }

    @Volatile private var recuperoInCorso = false

    /* Recupero una tantum v2.37: se un promemoria di oggi è passato da
     * più di 90 secondi e da meno di 3 ore e non risulta mostrato oggi
     * (né in tendina), lo mostra ora dichiarandolo recuperato. Marcato
     * per id+data: riaprire l'app non lo duplica. Copre installazione/
     * apertura dopo l'ora e allarmi persi da Samsung. */
    fun recuperoPersi(context: Context) {
        if (recuperoInCorso) return
        recuperoInCorso = true
        try {
            val impostazioni = impostazioni(context)
            val adesso = ZonedDateTime.now(ZONA)
            val oggi = adesso.toLocalDate().toString()
            val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val tendina = inTendina(context)
            for (voce in VOCI) {
                val (acceso, ora) = impostazioni[voce.id] ?: Pair(true, LocalTime.parse(voce.oraPredefinita))
                if (!acceso) continue
                val previsto = occorrenzaOggi(voce, ora, adesso) ?: continue
                val dentroFinestra = adesso.isAfter(previsto.plusSeconds(90)) &&
                    !adesso.isAfter(previsto.plusHours(3))
                if (!dentroFinestra) continue
                if (prefs.getString("mostrato_" + voce.id, "") == oggi) continue
                if (prefs.getString("recuperato_" + voce.id, "") == oggi) continue
                if (tendina.contains(voce.codice)) continue
                /* Versione vecchia senza marcatore: se l'ultimo esito
                 * generale dice che questa voce è stata mostrata oggi,
                 * non duplicare. */
                val ultimoVecchio = ultimoSuonato(context)
                if (ultimoVecchio > 0 && (ultimoEsito(context).startsWith(voce.id + ": mostrata") || ultimoEsito(context).startsWith(voce.id + ": arrivato da solo")) &&
                    java.time.Instant.ofEpochMilli(ultimoVecchio).atZone(ZONA).toLocalDate().toString() == oggi
                ) continue
                suona(context, voce.id, recuperato = true, oraPrevista = ora.toString())
            }
        } catch (e: Exception) {
            // Il recupero non deve mai bloccare avvio/ripresa dell'app.
        } finally {
            recuperoInCorso = false
        }
    }

    /* Mostra la notifica della voce (se il permesso c'è) e riprogramma la
     * prossima occorrenza: la catena non si spezza mai.
     * provaVera = stessa voce, stesso canale/ricevitore, ma NON tocca
     * l'allarme vero e non segna la voce come mostrata oggi (v2.37). */
    fun suona(
        context: Context, id: String?,
        provaVera: Boolean = false, recuperato: Boolean = false, oraPrevista: String = "",
        daAllarme: Boolean = false
    ) {
        if (id == "prova") { provaOra(context, true); return }
        val voce = voce(id) ?: return
        registraEvento(context, voce.id + when {
            provaVera -> " prova vera scattata"
            recuperato -> " recuperato all'apertura"
            daAllarme -> " allarme scattato da solo"
            else -> " mostrato"
        })
        if (!provaVera) pianificaTutti(context)
        if (!permessoConcesso(context) || !notificheAttive(context)) {
            if (provaVera) {
                context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .putLong("ultimoProvaVera_" + voce.id, System.currentTimeMillis())
                    .putString("ultimoEsitoProvaVera_" + voce.id, "bloccata da permesso/notifiche spente")
                    .apply()
            } else {
                registraEsitoVoce(context, voce.id, "bloccata da permesso/notifiche spente")
            }
            return
        }
        creaCanale(context)
        val giornoAnno = LocalDate.now(ZONA).dayOfYear
        val titoloBase = voce.titoli[giornoAnno % voce.titoli.size]
        val testoBase = voce.frasi[giornoAnno % voce.frasi.size]
        val titolo = when {
            provaVera -> "Prova vera · " + titoloBase
            recuperato -> titoloBase
            else -> titoloBase
        }
        val testo = when {
            provaVera -> "Prova vera riuscita: questo è il promemoria vero, arrivato con lo stesso allarme. " + testoBase
            recuperato -> "Recuperato: era previsto alle " + oraPrevista + " e non risultava arrivato. " + testoBase
            else -> testoBase
        }
        val apri = Intent(context, MainActivity::class.java)
            .setAction("it.barbelldiva.coaching.APRI." + voce.id)
            .putExtra(EXTRA_SEZIONE, voce.sezione)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pendente = PendingIntent.getActivity(
            context, voce.codice + if (provaVera) 600 else 100, apri,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notifica = Notification.Builder(context, CANALE)
            .setSmallIcon(R.drawable.ic_stat_diva)
            .setPriority(Notification.PRIORITY_HIGH)
            .setWhen(System.currentTimeMillis())
            .setShowWhen(true)
            .setContentTitle(titolo)
            .setContentText(testo)
            .setStyle(Notification.BigTextStyle().bigText(testo))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pendente)
            .build()
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        try { manager.notify(if (provaVera) voce.codice + 500 else voce.codice, notifica) } catch (e: Exception) { registraEvento(context, voce.id + " ERRORE notifica: " + e.javaClass.simpleName); return }
        val oggi = LocalDate.now(ZONA).toString()
        when {
            provaVera -> context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putLong("ultimoProvaVera_" + voce.id, System.currentTimeMillis())
                .putString("ultimoEsitoProvaVera_" + voce.id, "arrivato da solo")
                .apply()
            recuperato -> {
                context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .putString("mostrato_" + voce.id, oggi)
                    .putString("recuperato_" + voce.id, oggi).apply()
                registraEsitoVoce(context, voce.id, "recuperato all'apertura (era delle " + oraPrevista + ")")
            }
            else -> {
                context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                    .putString("mostrato_" + voce.id, oggi).apply()
                registraEsitoVoce(context, voce.id, if (daAllarme) "arrivato da solo" else "mostrato")
            }
        }
    }

    /* Prova VERA tra 2 minuti (v2.37): stessa voce, stesso ricevitore,
     * stesso canale e stesso allarme preciso del promemoria vero, ma con
     * PendingIntent separato: l'allarme vero non viene cancellato né
     * riprogrammato. Se questa arriva, il percorso vero funziona. */
    fun provaVeraTraDueMinuti(context: Context, id: String?): Long {
        val voce = voce(id) ?: voce("checkin")!!
        val quando = System.currentTimeMillis() + 120_000L
        val intento = Intent(context, RicevitorePromemoria::class.java)
            .setAction("it.barbelldiva.coaching.PROMEMORIA.PROVA_VERA." + voce.id)
            .putExtra(EXTRA_ID, voce.id)
            .putExtra(EXTRA_PROVA_VERA, true)
        val pendente = PendingIntent.getBroadcast(
            context, voce.codice + 900, intento,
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
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putLong("ultimoProvaVera_" + voce.id, System.currentTimeMillis())
            .putString("ultimoEsitoProvaVera_" + voce.id, "programmata tra 2 minuti")
            .apply()
        return quando
    }

    /* Prova immediata visibile: separa "permesso/canale" da "allarme".
     * Se questa non compare, il problema e' permesso, canale o Samsung;
     * se compare ma quella tra 1 minuto no, e' allarme/batteria.
     * v2.37: l'esito va nella riga prova, non sovrascrive le voci vere. */
    fun provaOra(context: Context, daAllarme: Boolean = false): Boolean {
        if (!permessoConcesso(context) || !notificheAttive(context)) {
            registraEsitoProva(context, "prova: bloccata da permesso/notifiche spente")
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
            .setSmallIcon(R.drawable.ic_stat_diva)
            .setPriority(Notification.PRIORITY_HIGH)
            .setWhen(System.currentTimeMillis())
            .setShowWhen(true)
            .setContentTitle("Prova promemoria Diva 🔔")
            .setContentText(testo)
            .setStyle(Notification.BigTextStyle().bigText(testo))
            .setCategory(Notification.CATEGORY_REMINDER)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pendente)
            .build()
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        try { manager.notify(CODICE_PROVA, notifica) } catch (e: Exception) { registraEvento(context, "prova ERRORE notifica: " + e.javaClass.simpleName); return false }
        registraEsitoProva(context, if (daAllarme) "prova 1 minuto: arrivata da sola" else "prova immediata: mostrata")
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
        registraEsitoProva(context, "prova 1 minuto: programmata")
        return quando
    }
}
