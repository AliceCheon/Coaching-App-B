package it.barbelldiva.coaching

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/* L'allarme è scattato: la Diva suona e riprogramma la prossima volta. */
class RicevitorePromemoria : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        PromemoriaDiva.suona(context, intent.getStringExtra(PromemoriaDiva.EXTRA_ID))
    }
}

/* Riavvio telefono, aggiornamento app, cambio ora/fuso: gli allarmi di
 * Android non sopravvivono, le impostazioni sì — si riprogramma tutto. */
class RicevitoreAvvioPromemoria : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        PromemoriaDiva.pianificaTutti(context)
    }
}
