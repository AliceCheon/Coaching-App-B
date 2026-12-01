/* Barbell Diva B — il PC pubblica la settimana sul telefono (passo 64).
 *
 * UNICO modulo del PC che scrive, e scrive in un posto solo:
 * `prescrizioniTelefono/{codice}` — un documento per accoppiamento, con dentro
 * la scheda, la settimana e l'elenco degli esercizi. Niente `bdB_atleti` (resta
 * in sola lettura dal PC), niente `barbellDivaAccounts` (l'app A, mai toccata).
 * tests/02 dichiara questa esenzione e tests/202 verifica che il modulo non
 * scriva da nessun'altra parte.
 *
 * Non tocca l'accesso: usa l'app "B" già accesa da app-v31.js e la sessione che
 * c'è (passo 63: nessun signIn, nessun signOut, nessuna setPersistence).
 *
 * I dati non si inventano: arrivano da globalThis.BD_SETTIMANA, che la pagina
 * Programma riempie a ogni lettura con la scheda e la settimana che già mostra.
 */

import { COLLEZIONE, documentoPrescrizione } from "../comune/prescrizione-giorno.js";

const NOME_APP = "B";

export function appDiB(sdk) {
  const apps = (sdk && sdk.apps) || [];
  return apps.filter((a) => a && a.name === NOME_APP)[0] || null;
}

export function testoErrore(e) {
  return (e && (e.message || e.code)) || "errore sconosciuto";
}

/* Cosa serve per pubblicare, letto dalla pagina: { scheda, settimana, esercizi }.
 * Se manca qualcosa si dice quale, invece di scrivere un documento vuoto. */
export function datiPronti(dati, codice) {
  const d = dati || {};
  const c = String(codice || "").trim();
  if (!c || c.length < 8) return { ok: false, motivo: "manca il codice del telefono: incollalo qui sopra e salvalo" };
  if (!d.scheda) return { ok: false, motivo: "non c'è un programma attivo con una scheda: apri Programma e scegli la scheda" };
  if (!Array.isArray(d.esercizi) || !d.esercizi.length) return { ok: false, motivo: "la scheda non ha esercizi: non c'è niente da pubblicare" };
  return { ok: true };
}

/* La scrittura. `set(..., {merge: true})` sullo stesso documento: ripubblicare
 * la stessa settimana la corregge, non ne crea una seconda. */
export async function pubblicaSettimana(opz) {
  const o = opz || {};
  const codice = String(o.codice || "").trim();
  const pronto = datiPronti(o.dati, codice);
  if (!pronto.ok) return { ok: false, motivo: pronto.motivo };
  const sdk = o.sdk;
  const app = appDiB(sdk);
  if (!app || typeof app.firestore !== "function") return { ok: false, motivo: "l'app del PC non è ancora accesa: ricarica la pagina" };
  let db = null;
  try {
    db = o.db || app.firestore();
  } catch (e) {
    return { ok: false, motivo: "cloud non raggiungibile: " + testoErrore(e) };
  }

  const d = o.dati;
  const doc = documentoPrescrizione({
    scheda: d.scheda,
    settimana: d.settimana,
    esercizi: d.esercizi,
    uid: o.uid || ""
  });
  const campo = sdk && sdk.firestore && sdk.firestore.FieldValue;
  doc.aggiornato = campo && typeof campo.serverTimestamp === "function" ? campo.serverTimestamp() : new Date();

  try {
    await db.collection(COLLEZIONE).doc(codice).set(doc, { merge: true });
  } catch (e) {
    return { ok: false, motivo: "pubblicazione non riuscita: " + testoErrore(e) };
  }
  return { ok: true, documento: doc, percorso: COLLEZIONE + "/" + codice };
}

/* La colla della card in Impostazioni: tasto spento finché non ci sono codice e
 * settimana, esito vero sotto. Non legge niente e non scrive da solo. */
export function monta(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;
  const tasto = doc.querySelector("#st-prescrivi");
  if (!tasto) return null;
  const nota = doc.querySelector("#st-prescrivi-nota");
  const dati = () => (o.dati ? o.dati() : win.BD_SETTIMANA) || null;
  const codice = () => {
    try { return String(win.localStorage.getItem("bd-b.v1.codiceTelefono") || ""); } catch (e) { return ""; }
  };

  function scriviNota(testo, esito) {
    if (!nota) return;
    nota.textContent = testo;
    nota.setAttribute("data-esito", esito || "ok");
  }

  function aggiorna() {
    const d = dati();
    const pronto = datiPronti(d, codice());
    if (!pronto.ok) {
      tasto.setAttribute("disabled", "");
      tasto.textContent = "Pubblica la settimana sul telefono";
      scriviNota("Tasto spento: " + pronto.motivo + ".", "avviso");
      return pronto;
    }
    tasto.removeAttribute("disabled");
    tasto.textContent = "Pubblica la settimana sul telefono";
    scriviNota("Pronto: scheda " + d.scheda + " · settimana " + d.settimana + " · " + d.esercizi.length + " esercizi.", "ok");
    return pronto;
  }

  tasto.addEventListener("click", async () => {
    const d = dati();
    const pronto = aggiorna();
    if (!pronto.ok) return;
    tasto.setAttribute("disabled", "");
    tasto.textContent = "Pubblico…";
    scriviNota("Scrivo " + COLLEZIONE + "/" + codice() + "…", "attesa");
    const esito = await pubblicaSettimana({ sdk: o.sdk || win.firebase, codice: codice(), dati: d, uid: o.uid, db: o.db });
    if (esito.ok) {
      scriviNota("Pubblicata: scheda " + d.scheda + " · settimana " + d.settimana + " · " + d.esercizi.length + " esercizi. Sul telefono la vedi in Live.", "ok");
      tasto.textContent = "Ripubblica la settimana";
    } else {
      scriviNota("Non pubblicata: " + esito.motivo, "errore");
      tasto.textContent = "Pubblica la settimana sul telefono";
    }
    aggiorna();
  });

  /* La pagina Programma aggiorna BD_SETTIMANA a ogni lettura: la card si
   * riallinea da sola, senza che nessuno debba ricaricare. */
  win.addEventListener("bd-settimana", aggiorna);
  const attesa = setInterval(() => {
    if (((win.BD_SETTIMANA || {}).esercizi || []).length) { clearInterval(attesa); aggiorna(); }
  }, 400);
  setTimeout(() => clearInterval(attesa), 20000);
  aggiorna();
  return { aggiorna };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_PRESCRIVI = { monta, pubblicaSettimana, datiPronti };
  if (document.querySelector("#st-prescrivi")) monta({});
}
