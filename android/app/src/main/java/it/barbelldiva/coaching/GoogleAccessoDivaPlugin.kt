package it.barbelldiva.coaching

import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.NoCredentialException
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/* Accesso Google nativo: restituisce solo idToken alla WebView.
 * Firebase JS crea poi la credenziale e mantiene una sola sessione dati.
 * Richiede Web client ID Firebase e SHA-1 della chiave stabile in console. */
@CapacitorPlugin(name = "GoogleAccessoDiva")
class GoogleAccessoDivaPlugin : Plugin() {
    @PluginMethod
    fun entra(call: PluginCall) {
        val serverClientId = call.getString("serverClientId")?.trim().orEmpty()
        if (!serverClientId.endsWith(".apps.googleusercontent.com")) {
            call.reject("Accesso Google non ancora configurato: manca il Web client ID Firebase.")
            return
        }
        val option = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(serverClientId)
            .setAutoSelectEnabled(false)
            .build()
        val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
        val manager = CredentialManager.create(context)
        CoroutineScope(Dispatchers.Main).launch {
            try {
                val result = manager.getCredential(activity, request)
                val credential = result.credential
                if (credential is CustomCredential &&
                    credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                    val google = GoogleIdTokenCredential.createFrom(credential.data)
                    val out = JSObject()
                    out.put("idToken", google.idToken)
                    out.put("email", google.id)
                    out.put("nome", google.displayName)
                    call.resolve(out)
                } else {
                    call.reject("Google non ha restituito una credenziale valida.")
                }
            } catch (e: GetCredentialCancellationException) {
                call.reject("Accesso Google annullato.")
            } catch (e: NoCredentialException) {
                call.reject("Nessun account Google disponibile su questo telefono.")
            } catch (e: Exception) {
                call.reject("Accesso Google non riuscito: ${e.message}", e)
            }
        }
    }
}
