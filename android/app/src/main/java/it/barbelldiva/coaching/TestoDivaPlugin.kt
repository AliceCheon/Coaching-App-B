package it.barbelldiva.coaching

import android.graphics.BitmapFactory
import android.util.Base64
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

/**
 * Ponte JS <-> lettura del testo nelle immagini (v2.90, Alice 29/12/2026).
 * Serve alla foto del report Fitdays: il telefono riconosce le scritte
 * (ML Kit, modello incluso nell'APK, funziona offline) e restituisce il
 * testo; il lettore puro in comune/fitdays-immagine.js trova data e misure.
 * Nessun permesso nuovo: l'immagine arriva dal file scelto in galleria.
 */
@CapacitorPlugin(name = "TestoDiva")
class TestoDivaPlugin : Plugin() {

    @PluginMethod
    fun riconosci(call: PluginCall) {
        val grezzo = call.getString("immagine")
        if (grezzo.isNullOrBlank()) {
            call.reject("immagine mancante")
            return
        }
        val base64 = if (grezzo.contains(",")) grezzo.substringAfter(",") else grezzo
        val byte: ByteArray = try {
            Base64.decode(base64, Base64.DEFAULT)
        } catch (e: Exception) {
            call.reject("immagine non leggibile")
            return
        }
        val bitmap = try {
            BitmapFactory.decodeByteArray(byte, 0, byte.size)
        } catch (e: Exception) {
            null
        }
        if (bitmap == null) {
            call.reject("immagine non leggibile")
            return
        }
        val immagine = InputImage.fromBitmap(bitmap, 0)
        val riconoscitore = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        riconoscitore.process(immagine)
            .addOnSuccessListener { risultato ->
                try {
                    // v2.91 (Alice, 29/12/2026): ogni riga porta anche la SUA
                    // posizione (x = sinistra, y = centro verticale, alto =
                    // altezza): nel report Fitdays etichette e numeri stanno in
                    // due colonne e a volte ML Kit le restituisce in blocchi
                    // separati (prima tutte le etichette, poi tutti i numeri).
                    // Con x/y il lettore in comune/fitdays-immagine.js riunisce
                    // la riga visiva vera: «Spalla 50.3 cm».
                    val righe = JSArray()
                    for (blocco in risultato.textBlocks) {
                        for (linea in blocco.lines) {
                            val o = JSObject()
                            o.put("testo", linea.text ?: "")
                            val box = linea.boundingBox
                            if (box != null) {
                                o.put("x", box.left)
                                o.put("y", (box.top + box.bottom) / 2)
                                o.put("alto", box.bottom - box.top)
                                o.put("largo", box.right - box.left)
                            }
                            righe.put(o)
                        }
                    }
                    val out = JSObject()
                    out.put("testo", risultato.text ?: "")
                    out.put("righe", righe)
                    call.resolve(out)
                } catch (e: Exception) {
                    call.reject("risultato non leggibile: " + (e.message ?: ""), e)
                }
            }
            .addOnFailureListener { e ->
                call.reject("riconoscimento non riuscito: " + (e.message ?: ""), e)
            }
    }
}
