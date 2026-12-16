/* Barbell Diva B — il telefono scrive i check-in (passo 60).
 *
 * È l'UNICO file fuori dalla zona B che tocca il cloud in scrittura, e sta in
 * mobile/ apposta: l'app del PC è in sola lettura per scelta (comune/firebase-client.js)
 * e tests/02 lo pretende. Qui dentro:
 *   - la sessione anonima (signInAnonymously, persistenza locale: si fa una volta);
 *   - la scrittura di `checkins/{YYYY-MM-DD}` con merge, così rifare il check-in
 *     aggiorna la stessa riga invece di crearne una seconda;
 *   - la colla della schermata: il tasto spento finché i cinque segnali non ci
 *     sono, lo stato di attesa, l'esito vero e l'errore vero.
 *
 * Niente OAuth: Google blocca l'accesso dentro la WebView, e un account anonimo
 * basta per la regola «scrive solo chi è autenticato».
 */

import { CAMPI, codiceCorto } from "../comune/checkin-telefono.js";
/* Passo 97 — il ciclo (giorno e fase veri) si salva da qui, nello stesso
 * documento del giorno: il modulo sta in mobile/ciclo.js e si importa qui per
 * lasciare un solo ingresso di modulo nella pagina del telefono. */
import "./ciclo.js";

export const NOME_APP = "B";
export const COLLEZIONE = "checkins";

/* La data del giorno nel fuso del telefono: è l'id del documento. */
export function giornoLocale(d) {
  const x = d instanceof Date ? d : new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

export function oraBreve(d) {
  const x = d instanceof Date ? d : new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  return due(x.getHours()) + ":" + due(x.getMinutes());
}

/* I cinque cursori accesi nella card: {energia: 4, sonno: 3, …}. Un cursore
 * spento resta null: non diventa un 3 «così, tanto per». */
export function valoriDaSchermo(doc) {
  const out = {};
  CAMPI.forEach((k) => {
    const acceso = doc ? doc.querySelector('[data-sig="' + k + '"] .on') : null;
    const n = acceso ? Number(String(acceso.textContent).trim()) : NaN;
    out[k] = Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
  });
  return out;
}

export function completo(valori) {
  const v = valori || {};
  return CAMPI.every((k) => Number.isInteger(v[k]) && v[k] >= 1 && v[k] <= 5);
}

/* Una sola connessione per sessione: app "B" (stesso nome del PC, stessa
 * configurazione), persistenza locale, account anonimo se non c'è già. */
let collegamento = null;
let inCorsoCollegamento = null;

export function collega(sdk, config) {
  if (!sdk || typeof sdk.initializeApp !== "function") return Promise.reject(new Error("SDK Firebase non caricato nella pagina"));
  if (!config || !config.firebase) return Promise.reject(new Error("configurazione Firebase mancante"));
  if (collegamento) return Promise.resolve(collegamento);
  if (inCorsoCollegamento) return inCorsoCollegamento;

  let app;
  const gia = (sdk.apps || []).filter((a) => a && a.name === NOME_APP)[0];
  try {
    app = gia || sdk.initializeApp(config.firebase, NOME_APP);
  } catch (e) {
    return Promise.reject(new Error("Firebase non parte: " + ((e && e.message) || e)));
  }
  const auth = app.auth();
  const db = app.firestore();

  inCorsoCollegamento = Promise.resolve()
    .then(() => (typeof auth.setPersistence === "function" ? auth.setPersistence("local").catch(() => null) : null))
    .then(() => (auth.currentUser ? auth.currentUser : auth.signInAnonymously().then((r) => (r && r.user) || auth.currentUser)))
    .then((u) => {
      if (!u || !u.uid) throw new Error("la sessione anonima non si è aperta");
      collegamento = { app, auth, db, uid: u.uid };
      return collegamento;
    })
    .catch((e) => {
      inCorsoCollegamento = null;
      throw e;
    });
  return inCorsoCollegamento;
}

/* Per le prove e per un eventuale nuovo accesso. */
export function dimentica() {
  collegamento = null;
  inCorsoCollegamento = null;
}

/* set(..., { merge: true }) su checkins/{giorno}: cinque valori 1-5, la data,
 * l'ora del server e lo uid. Rifare il check-in aggiorna la stessa riga. */
export async function salvaCheckin(opz) {
  const o = opz || {};
  const valori = o.valori || {};
  /* Passo 80 — le spunte si salvano anche parziali: chi tocca due segnali ha
   * scritto due segnali, gli altri restano null (mai 0). Il controllo stretto
   * dei cinque vale ancora per chi chiama senza `parziale`. */
  const scelti = CAMPI.filter((k) => valori[k] !== null && valori[k] !== undefined);
  const fuoriScala = scelti.filter((k) => !(Number.isInteger(valori[k]) && valori[k] >= 1 && valori[k] <= 5));
  if (fuoriScala.length) throw new Error("valore fuori scala 1-5: " + fuoriScala.join(", "));
  const mancanti = CAMPI.filter((k) => scelti.indexOf(k) === -1);
  if (!o.parziale && mancanti.length) throw new Error("servono cinque valori 1-5: mancano " + mancanti.join(", "));
  if (o.parziale && !scelti.length) throw new Error("nessuna spunta: scegli almeno un segnale");
  const giorno = String(o.giorno || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new Error("giorno non valido");
  if (!o.db || !o.uid) throw new Error("connessione al cloud non pronta");

  const campo = o.sdk && o.sdk.firestore && o.sdk.firestore.FieldValue;
  const aggiornato = campo && typeof campo.serverTimestamp === "function" ? campo.serverTimestamp() : new Date();

  const riga = {
    data: giorno,
    energia: valori.energia == null ? null : valori.energia,
    sonno: valori.sonno == null ? null : valori.sonno,
    doms: valori.doms == null ? null : valori.doms,
    stress: valori.stress == null ? null : valori.stress,
    fame: valori.fame == null ? null : valori.fame,
    aggiornato,
    uid: o.uid
  };
  await o.db.collection(COLLEZIONE).doc(giorno).set(riga, { merge: true });
  return riga;
}

/* Passo 80 — i dettagli del check-in (sonno, questionario, limitazioni, peso,
 * circonferenze, pliche, ciclo) nello STESSO documento del giorno.
 *
 * Passo 97b — come sono scritti DAVVERO: con la chiave puntata
 * (`dettagli.sonno`, `dettagli.ciclo`…). In Firestore `set({ merge: true })`
 * lascia il punto NEL NOME del campo, non crea una mappa annidata: è quello
 * che c'è nei documenti veri della raccolta `checkins`. Con `merge` il
 * documento non perde energia, sonno, doms, stress, fame, e i dettagli di un
 * altro comando restano dove sono. Chi legge usa `dettagliGrezzi`
 * (comune/checkin-telefono.js), che trova sia questa forma sia quella
 * annidata. */
export async function salvaDettagli(opz) {
  const o = opz || {};
  const giorno = String(o.giorno || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new Error("giorno non valido");
  if (!o.db || !o.uid) throw new Error("connessione al cloud non pronta");
  const d = o.dettagli;
  if (!d || typeof d !== "object") throw new Error("niente da salvare: mancano i dettagli");
  const campi = {};
  Object.keys(d).forEach((k) => {
    const v = d[k];
    if (v === undefined || v === null || v === "") return;
    campi["dettagli." + k] = v;
  });
  if (!Object.keys(campi).length) throw new Error("niente da salvare: i dettagli sono vuoti");

  const campo = o.sdk && o.sdk.firestore && o.sdk.firestore.FieldValue;
  const aggiornato = campo && typeof campo.serverTimestamp === "function" ? campo.serverTimestamp() : new Date();
  const riga = { data: giorno, uid: o.uid, aggiornato };
  Object.keys(campi).forEach((k) => { riga[k] = campi[k]; });
  await o.db.collection(COLLEZIONE).doc(giorno).set(riga, { merge: true });
  return { giorno, campi: Object.keys(campi) };
}

/* Passo 94 — il cestino dello storico toglie DAVVERO il campo dal documento
 * del giorno: `dettagli.peso`, `dettagli.circonferenze` o `dettagli.pliche`.
 * È una cancellazione
 * di campo con merge, non un documento svuotato: gli altri dettagli del giorno
 * (sonno, questionario, limitazioni…) restano dove sono. Se la scrittura
 * fallisce, chi chiama lo dice e la riga resta. */
export async function cancellaDettaglio(opz) {
  const o = opz || {};
  const giorno = String(o.giorno || "");
  const campo = String(o.campo || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new Error("giorno non valido");
  if (campo !== "peso" && campo !== "circonferenze" && campo !== "pliche") throw new Error("campo non cancellabile: " + (campo || "vuoto"));
  if (!o.db || !o.uid) throw new Error("connessione al cloud non pronta");
  const FV = o.sdk && o.sdk.firestore && o.sdk.firestore.FieldValue;
  if (!FV || typeof FV.delete !== "function") throw new Error("il cloud non sa cancellare: riapri la pagina");
  const riga = {};
  riga["dettagli." + campo] = FV.delete();
  await o.db.collection(COLLEZIONE).doc(giorno).set(riga, { merge: true });
  return { giorno, campo };
}

/* La colla della schermata: un controllore per la card del check-in di oggi. */
export function creaCheckin(opz) {
  const o = opz || {};
  const doc = o.documento || o.document;
  const sdk = o.sdk;
  const config = o.config;
  const adesso = typeof o.adesso === "function" ? o.adesso : () => new Date();

  const stato = { inCorso: false, esito: null, errore: null, giorno: null, uid: "" };
  const bottone = () => doc.querySelector("[data-checkin-salva]");
  const nota = () => doc.querySelector("[data-checkin-stato]");
  const barra = () => doc.querySelector("[data-checkin-barra]");

  function valori() {
    return valoriDaSchermo(doc);
  }

  function aggiorna() {
    const v = valori();
    const quanti = CAMPI.filter((k) => v[k] != null).length;
    const b = barra();
    if (b) b.setAttribute("style", "width:" + Math.round((quanti / CAMPI.length) * 100) + "%");
    const t = bottone();
    if (t && !stato.inCorso) {
      /* Passo 80 — basta un segnale: anche uno solo è un check-in vero. */
      t.disabled = quanti === 0;
      t.setAttribute("aria-disabled", t.disabled ? "true" : "false");
    }
    const n = nota();
    if (n && !stato.inCorso && !stato.esito) {
      n.textContent = quanti === 0
        ? "Tocca almeno un segnale, poi salva: il check-in arriva al PC."
        : quanti < CAMPI.length
          ? "Pronti " + quanti + " segnali su 5: salva anche così, gli altri restano vuoti."
          : "Cinque segnali pronti: salva e il PC lo legge.";
    }
    return v;
  }

  async function invia() {
    if (stato.inCorso) return { ok: false, motivo: "in corso" };
    const v = valori();
    const quanti = CAMPI.filter((k) => v[k] != null).length;
    const t = bottone();
    const n = nota();
    if (!quanti) {
      const testo = "Nessuna spunta: scegli almeno un segnale, poi salva.";
      aggiorna();
      const n2 = nota();
      if (n2) n2.textContent = testo;
      return { ok: false, motivo: testo };
    }
    stato.inCorso = true;
    stato.esito = null;
    if (t) {
      t.disabled = true;
      t.textContent = "⏳ Salvo…";
    }
    if (n) n.textContent = "Sto scrivendo nel cloud…";
    try {
      const c = await collega(sdk, config);
      stato.uid = c.uid;
      const giorno = giornoLocale(adesso());
      await salvaCheckin({ sdk, db: c.db, uid: c.uid, valori: v, giorno, parziale: true });
      const ora = oraBreve(adesso());
      stato.inCorso = false;
      stato.esito = "salvato";
      stato.errore = null;
      stato.giorno = giorno;
      if (t) {
        t.disabled = false;
        t.textContent = "✓ Salvato · " + ora;
      }
      if (n) n.textContent = "Check-in di " + giorno + " salvato nel cloud · " + ora + ". Il PC lo legge appena apri la Dashboard.";
      return { ok: true, giorno, uid: c.uid };
    } catch (e) {
      stato.inCorso = false;
      stato.esito = "errore";
      stato.errore = e;
      const msg = (e && (e.message || e.code)) || "errore sconosciuto";
      if (t) {
        t.disabled = false;
        t.textContent = "💾 Salva le spunte di oggi";
      }
      if (n) n.textContent = "Non salvato: " + msg;
      return { ok: false, motivo: msg };
    }
  }

  function codice() {
    if (collegamento && collegamento.uid) return codiceCorto(collegamento.uid);
    return stato.uid ? codiceCorto(stato.uid) : "";
  }

  return { aggiorna, invia, valori, stato, codice };
}

/* --- presa unica per la pagina del telefono (telefono.js non importa) --- */
let corrente = null;

export function monta(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof globalThis !== "undefined" ? globalThis.document : null);
  if (!doc) return null;
  const card = doc.querySelector("[data-checkin-salva]");
  const codiceNodo = doc.querySelector("[data-codice-telefono]");
  if (!card && !codiceNodo) {
    corrente = null;
    return null;
  }
  if (card) {
    corrente = creaCheckin({ documento: doc, sdk: o.sdk, config: o.config, adesso: o.adesso });
    corrente.aggiorna();
  } else {
    corrente = null;
  }
  if (codiceNodo) {
    /* Fase 1 (privacy e accesso): il codice di abbinamento è una chiave.
     * Non si mostra da solo all'apertura della schermata: resta mascherato
     * finché Alice non preme «Mostra codice», e si può rinascondere. */
    codiceNodo.textContent = "••••••••";
    const tastoCodice = doc.querySelector("[data-mostra-codice]");
    let codiceVero = "";
    let codiceVisibile = false;
    const dipingiCodice = () => {
      codiceNodo.textContent = codiceVisibile && codiceVero ? codiceVero : "••••••••";
      if (tastoCodice) tastoCodice.textContent = codiceVisibile ? "Nascondi codice" : "Mostra codice";
    };
    if (tastoCodice && tastoCodice.dataset.agganciato !== "1") {
      tastoCodice.dataset.agganciato = "1";
      tastoCodice.addEventListener("click", () => {
        codiceVisibile = !codiceVisibile;
        dipingiCodice();
        const n = doc.querySelector("[data-codice-nota]");
        if (n && codiceVisibile) {
          n.textContent = codiceVero
            ? "Codice del telefono · incollalo nel PC, in Impostazioni › Dati dal telefono. Trattalo come una chiave: chi lo ha può leggere le schede pubblicate per questo telefono."
            : "Sto leggendo il codice…";
        }
      });
    }
    collega(o.sdk, o.config)
      .then((c) => {
        codiceVero = codiceCorto(c.uid);
        dipingiCodice();
      })
      .catch((e) => {
        codiceVero = "";
        codiceNodo.textContent = "non disponibile";
        const n = doc.querySelector("[data-codice-nota]");
        if (n) n.textContent = "Non riesco a leggere il codice: " + ((e && e.message) || e);
      });
  }
  return corrente;
}

export function invia() {
  return corrente ? corrente.invia() : Promise.resolve({ ok: false, motivo: "nessun check-in in questa schermata" });
}

export function aggiorna() {
  return corrente ? corrente.aggiorna() : null;
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_SYNC = { monta, invia, aggiorna, collega, salvaCheckin, salvaDettagli, cancellaDettaglio, giornoLocale, valoriDaSchermo, completo };
  /* auto-aggancio: il modulo gira dopo il primo disegno della schermata,
   * quindi la card del check-in va presa qui la prima volta. */
  if (globalThis.document && globalThis.document.querySelector("[data-checkin-salva]")) {
    try { monta({ documento: globalThis.document, sdk: globalThis.firebase, config: globalThis.BD_B }); } catch (e) { /* resta com'è */ }
  }
}

/* Passo 64 — la scheda della settimana sul telefono. Il modulo si carica da qui
 * perché la pagina ha un solo <script type="module">: quello di sync.js. */
import "./prescrizione.js";

/* Passo 80 — sonno, questionario e limitazioni: leggono la schermata e
 * chiamano salvaDettagli (qui sopra); nessuna scrittura nel modulo. */
import "./checkin-dettagli.js";

/* Passo 91 — la pesata: stesso documento del giorno (`dettagli.peso`), stessa
 * sessione; il conto del delta e la memoria locale stanno nel modulo. */
import "./peso.js";

/* Passo 94 — lo storico di peso e circonferenze: legge i documenti del giorno
 * (una sessione sola, quella di questo modulo), salva le circonferenze e
 * cancella davvero il campo scelto. */
import "./storico-misure.js";

/* Passo 73 — la seduta salvata dal telefono (seduteTelefono/{uid}/sedute): stesso
 * modulo, stessa sessione, nessun secondo accesso. */
import "./sedute.js";

/* Passo 75 — la Live legge la scheda vera, esercizio per esercizio: stesso
 * modulo, stessa sessione, nessun secondo accesso. */
import "./live-scheda.js";
/* Passo 77 — la sessione: serie scritte, recupero, prossimo esercizio. */
import "./sessione.js";
