package it.barbelldiva.coaching

import android.app.Activity
import android.os.Bundle
import android.widget.ScrollView
import android.widget.TextView

class PermissionsRationaleActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val testo = TextView(this).apply {
            text = """
                Barbell Diva e i dati salute

                Con il tuo permesso, l'app legge da Health Connect solo:
                passi, durata del sonno, battito a riposo e peso del giorno scelto.

                I dati servono a compilare il check-in e mostrarli nella tua
                Dashboard PC. Vengono salvati nel tuo account Firebase, protetto
                dalle regole di accesso, con fonte "Health Connect (Garmin)".

                L'app non scrive in Health Connect, non vende i dati e non li
                usa per pubblicità. Puoi revocare i permessi in qualsiasi
                momento da Impostazioni > Health Connect > Permessi app.
                Senza permesso, resta disponibile l'inserimento a mano.
            """.trimIndent()
            textSize = 17f
            setPadding(48, 48, 48, 48)
        }
        setContentView(ScrollView(this).apply { addView(testo) })
    }
}
