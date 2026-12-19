package it.barbelldiva.coaching

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BasalMetabolicRateRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.BodyWaterMassRecord
import androidx.health.connect.client.records.BoneMassRecord
import androidx.health.connect.client.records.LeanBodyMassRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.ZoneId

@CapacitorPlugin(name = "HealthConnectDiva")
class HealthConnectDivaPlugin : Plugin() {
    // Base Garmin: senza questi l'import automatico resta silenzioso.
    private val permessiBase = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class)
    )
    // v2.28 composizione corporea Fitdays via Health Connect: opzionali.
    // Se Alice ne nega uno, passi/sonno/peso Garmin continuano a funzionare;
    // il pulsante manuale li chiede una volta insieme agli altri.
    private val permessiCorpo = setOf(
        HealthPermission.getReadPermission(BodyFatRecord::class),
        HealthPermission.getReadPermission(LeanBodyMassRecord::class),
        HealthPermission.getReadPermission(BodyWaterMassRecord::class),
        HealthPermission.getReadPermission(BoneMassRecord::class),
        HealthPermission.getReadPermission(BasalMetabolicRateRecord::class)
    )
    private val permessi = permessiBase + permessiCorpo

    @PluginMethod
    fun leggiGiorno(call: PluginCall) {
        val giornoTesto = call.getString("giorno")
        val giorno = try {
            if (giornoTesto.isNullOrBlank()) LocalDate.now() else LocalDate.parse(giornoTesto)
        } catch (e: Exception) {
            call.reject("Data non valida", e); return
        }
        val stato = HealthConnectClient.getSdkStatus(context)
        if (stato != HealthConnectClient.SDK_AVAILABLE) {
            call.reject("Health Connect non disponibile su questo telefono: installalo o aggiornalo, poi riprova.")
            return
        }
        val client = HealthConnectClient.getOrCreate(context)
        CoroutineScope(Dispatchers.Main).launch {
            try {
                val concessi = client.permissionController.getGrantedPermissions()
                if (!concessi.containsAll(permessiBase) || (call.getBoolean("silenzioso", false) != true && !concessi.containsAll(permessi))) {
                    // v2.19 import automatico silenzioso: niente popup permessi
                    // a sorpresa all'apertura/in Altro/a fine workout. Il
                    // pulsante manuale (silenzioso=false) li chiede una volta.
                    if (call.getBoolean("silenzioso", false) == true) {
                        call.reject("Permessi Health Connect non ancora concessi.")
                        return@launch
                    }
                    val activity = activity as? MainActivity
                    if (activity == null) {
                        call.reject("Permessi Health Connect non concessi."); return@launch
                    }
                    activity.richiediPermessiSalute(permessi) { nuovi ->
                        // Basta la base: la composizione resta opzionale.
                        if (nuovi.containsAll(permessiBase)) leggi(client, giorno, call, nuovi)
                        else call.reject("Permessi Health Connect negati: puoi concederli da Impostazioni > Health Connect.")
                    }
                } else {
                    leggi(client, giorno, call, concessi)
                }
            } catch (e: Exception) {
                call.reject("Lettura Health Connect non riuscita: ${e.message}", e)
            }
        }
    }

    private fun leggi(client: HealthConnectClient, giorno: LocalDate, call: PluginCall, concessi: Set<String>) {
        CoroutineScope(Dispatchers.Main).launch {
            try {
                val zona = ZoneId.systemDefault()
                val inizio = giorno.atStartOfDay(zona).toInstant()
                val fine = giorno.plusDays(1).atStartOfDay(zona).toInstant()
                // Sonno della notte che finisce nel giorno scelto: da mezzogiorno prima a fine giorno.
                val inizioSonno = giorno.minusDays(1).atTime(12, 0).atZone(zona).toInstant()

                val aggregati = client.aggregate(
                    AggregateRequest(
                        metrics = setOf(StepsRecord.COUNT_TOTAL, RestingHeartRateRecord.BPM_AVG),
                        timeRangeFilter = TimeRangeFilter.between(inizio, fine)
                    )
                )
                val sonno = client.aggregate(
                    AggregateRequest(
                        metrics = setOf(SleepSessionRecord.SLEEP_DURATION_TOTAL),
                        timeRangeFilter = TimeRangeFilter.between(inizioSonno, fine)
                    )
                )
                val pesi = client.readRecords(
                    ReadRecordsRequest(
                        recordType = WeightRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(inizio, fine),
                        ascendingOrder = false,
                        pageSize = 1
                    )
                ).records

                // Esercizio fisico del giorno (Garmin scrive la sessione in
                // Health Connect): durata + calorie attive + battito medio/max
                // aggregati sull'intervallo della sessione più lunga.
                val sessioni = client.readRecords(
                    ReadRecordsRequest(
                        recordType = ExerciseSessionRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(inizio, fine),
                        ascendingOrder = true
                    )
                ).records
                val out = JSObject()
                val migliore = sessioni.maxByOrNull { it.endTime.epochSecond - it.startTime.epochSecond }
                if (migliore != null) {
                    val agg = client.aggregate(
                        AggregateRequest(
                            metrics = setOf(
                                ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL,
                                HeartRateRecord.BPM_AVG,
                                HeartRateRecord.BPM_MAX
                            ),
                            timeRangeFilter = TimeRangeFilter.between(migliore.startTime, migliore.endTime)
                        )
                    )
                    val garmin = JSObject()
                    garmin.put("inizio", migliore.startTime.toString())
                    garmin.put("fine", migliore.endTime.toString())
                    garmin.put("durataMinuti", ((migliore.endTime.epochSecond - migliore.startTime.epochSecond) / 60.0))
                    garmin.put("tipo", migliore.exerciseType)
                    migliore.title?.let { garmin.put("titolo", it) }
                    agg[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.let { garmin.put("calorieAttive", it.inKilocalories) }
                    agg[HeartRateRecord.BPM_AVG]?.let { garmin.put("battitoMedio", it) }
                    agg[HeartRateRecord.BPM_MAX]?.let { garmin.put("battitoMax", it) }
                    out.put("allenamentoGarmin", garmin)
                    out.put("sessioniGarmin", sessioni.size)
                }
                aggregati[StepsRecord.COUNT_TOTAL]?.let { out.put("passi", it) }
                sonno[SleepSessionRecord.SLEEP_DURATION_TOTAL]?.let {
                    out.put("oreSonno", it.toMinutes() / 60.0)
                }
                aggregati[RestingHeartRateRecord.BPM_AVG]?.let { out.put("battitoRiposo", it) }
                pesi.firstOrNull()?.let {
                    out.put("pesoKg", it.weight.inKilograms)
                    out.put("pesoOra", it.time.toString())
                    out.put("pesoFonte", it.metadata.dataOrigin.packageName)
                }
                // v2.28: ultima composizione del giorno, solo tipi concessi.
                // Fitdays scrive questi record se in Health Connect ha il
                // permesso di scrittura per ciascuno; assenti = niente inventato.
                val corpo = JSObject()
                suspend fun <T : androidx.health.connect.client.records.Record> ultimo(
                    tipo: kotlin.reflect.KClass<T>, permesso: String
                ): T? = if (permesso !in concessi) null else client.readRecords(
                    ReadRecordsRequest(recordType = tipo, timeRangeFilter = TimeRangeFilter.between(inizio, fine), ascendingOrder = false, pageSize = 1)
                ).records.firstOrNull()
                ultimo(BodyFatRecord::class, HealthPermission.getReadPermission(BodyFatRecord::class))?.let {
                    corpo.put("grassoPercentuale", it.percentage.value); corpo.put("ora", it.time.toString()); corpo.put("fonte", it.metadata.dataOrigin.packageName)
                }
                ultimo(LeanBodyMassRecord::class, HealthPermission.getReadPermission(LeanBodyMassRecord::class))?.let {
                    corpo.put("massaMagraKg", it.mass.inKilograms); if (!corpo.has("fonte")) { corpo.put("ora", it.time.toString()); corpo.put("fonte", it.metadata.dataOrigin.packageName) }
                }
                ultimo(BodyWaterMassRecord::class, HealthPermission.getReadPermission(BodyWaterMassRecord::class))?.let { corpo.put("acquaKg", it.mass.inKilograms) }
                ultimo(BoneMassRecord::class, HealthPermission.getReadPermission(BoneMassRecord::class))?.let { corpo.put("massaOsseaKg", it.mass.inKilograms) }
                ultimo(BasalMetabolicRateRecord::class, HealthPermission.getReadPermission(BasalMetabolicRateRecord::class))?.let { corpo.put("bmrKcal", it.basalMetabolicRate.inKilocaloriesPerDay) }
                if (corpo.length() > 0) out.put("composizione", corpo)
                out.put("giorno", giorno.toString())
                call.resolve(out)
            } catch (e: Exception) {
                call.reject("Lettura Health Connect non riuscita: ${e.message}", e)
            }
        }
    }
}
