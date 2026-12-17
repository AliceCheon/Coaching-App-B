package it.barbelldiva.coaching

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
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
    private val permessi = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class)
    )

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
                if (!concessi.containsAll(permessi)) {
                    val activity = activity as? MainActivity
                    if (activity == null) {
                        call.reject("Permessi Health Connect non concessi."); return@launch
                    }
                    activity.richiediPermessiSalute(permessi) { nuovi ->
                        if (nuovi.containsAll(permessi)) leggi(client, giorno, call)
                        else call.reject("Permessi Health Connect negati: puoi concederli da Impostazioni > Health Connect.")
                    }
                } else {
                    leggi(client, giorno, call)
                }
            } catch (e: Exception) {
                call.reject("Lettura Health Connect non riuscita: ${e.message}", e)
            }
        }
    }

    private fun leggi(client: HealthConnectClient, giorno: LocalDate, call: PluginCall) {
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

                val out = JSObject()
                aggregati[StepsRecord.COUNT_TOTAL]?.let { out.put("passi", it) }
                sonno[SleepSessionRecord.SLEEP_DURATION_TOTAL]?.let {
                    out.put("oreSonno", it.toMinutes() / 60.0)
                }
                aggregati[RestingHeartRateRecord.BPM_AVG]?.let { out.put("battitoRiposo", it) }
                pesi.firstOrNull()?.let { out.put("pesoKg", it.weight.inKilograms) }
                out.put("giorno", giorno.toString())
                call.resolve(out)
            } catch (e: Exception) {
                call.reject("Lettura Health Connect non riuscita: ${e.message}", e)
            }
        }
    }
}
