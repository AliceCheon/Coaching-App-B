/* Barbell Diva B — lo spazio di lettura del telefono (passo 62).
 *
 * Il pasticcio del passo 60: la lettura faceva `signInAnonymously()` sull'app
 * "B", cioè la STESSA app della sessione dell'utente. Se la sessione Google non
 * era ancora pronta il PC diventava anonimo e da lì cercava i dati sotto lo uid
 * anonimo: zona vuota, schede e esercizi «non registrato». Qui la regola, una
 * volta sola, per check-in e sedute:
 *
 *   1. se l'app "B" ha già un utente, si legge con QUELLA sessione (le regole
 *      permettono la lettura a qualunque autenticato) e la seconda istanza non
 *      si crea nemmeno;
 *   2. se non c'è utente, si crea una SECONDA istanza con un nome diverso,
 *      "telefono", con la sua auth e il suo firestore: l'accesso anonimo si fa
 *      solo lì.
 *
 * Sull'app "B" non si chiama mai signIn*, né signOut, né setPersistence: la
 * sessione dell'utente è di chi la usa, non di questa lettura.
 */

export const APP_UTENTE = "B";
export const APP_TELEFONO = "telefono";

function testoErrore(e) {
  return (e && (e.message || e.code)) || "errore sconosciuto";
}

function elencoApp(sdk) {
  return sdk && Array.isArray(sdk.apps) ? sdk.apps : [];
}

export function appUtente(sdk) {
  const gia = elencoApp(sdk).filter((a) => a && a.name === APP_UTENTE)[0];
  return gia || null;
}

export function appTelefono(sdk, config) {
  const gia = elencoApp(sdk).filter((a) => a && a.name === APP_TELEFONO)[0];
  if (gia) return gia;
  return sdk.initializeApp(config.firebase, APP_TELEFONO);
}

/* Lo uid dell'utente del PC, o "" se non c'è: serve a confrontare prima e dopo
 * una lettura, senza toccare niente. */
export function utenteDelPc(sdk) {
  try {
    const app = appUtente(sdk);
    const auth = app && typeof app.auth === "function" ? app.auth() : null;
    return (auth && auth.currentUser && auth.currentUser.uid) || "";
  } catch (e) {
    return "";
  }
}

/* Lo spazio da cui leggere. `modo` dice con quale sessione si è letto, così la
 * card lo dice senza indovinare. Non lancia mai: risponde con `ok: false`. */
export async function spazioLettura(sdk, config) {
  if (!sdk || typeof sdk.initializeApp !== "function") {
    return { ok: false, motivo: "SDK Firebase non caricato nella pagina" };
  }
  if (!config || !config.firebase) {
    return { ok: false, motivo: "configurazione Firebase mancante" };
  }
  const utente = utenteDelPc(sdk);
  if (utente) {
    try {
      return { ok: true, db: appUtente(sdk).firestore(), modo: "utente", uidUtente: utente };
    } catch (e) {
      return { ok: false, motivo: "Firestore dell'utente non disponibile: " + testoErrore(e) };
    }
  }
  let app;
  try {
    app = appTelefono(sdk, config);
  } catch (e) {
    return { ok: false, motivo: "seconda istanza non creata: " + testoErrore(e) };
  }
  try {
    const authTelefono = app.auth();
    if (!authTelefono.currentUser) await authTelefono.signInAnonymously();
    return { ok: true, db: app.firestore(), modo: "telefono", uidUtente: "" };
  } catch (e) {
    return { ok: false, motivo: "accesso anonimo del telefono non riuscito: " + testoErrore(e) };
  }
}
