/* Barbell Diva B — il telefono scrive i check-in (passo 60).
 *
 * È l'UNICO file fuori dalla zona B che tocca il cloud in scrittura, e sta in
 * mobile/ apposta: l'app del PC è in sola lettura per scelta (comune/firebase-client.js)
 * e tests/02 lo pretende. Qui dentro:
 *   - la sessione anonima (signInAnonymously, persistenza locale: si fa una volta);
 *   - la scrittura di `checkins/{uid}/giorni/{YYYY-MM-DD}` con merge, separata
 *     per telefono, così rifare il check-in aggiorna la stessa riga; se le
 *     regole nuove non sono ancora pubblicate in console, ripiego controllato
 *     sulla vecchia `checkins/{YYYY-MM-DD}` e avviso onesto, mai perdita;
 *   - la colla della schermata: il tasto spento finché nessun segnale è
 *     toccato oggi, lo stato di attesa, l'esito vero e l'errore vero.
 *
 * Google nativo via Credential Manager; anonimo solo ripiego finché Alice non entra.
 */

import { CAMPI, codiceLungo, SOTTO_CHECKIN } from "../comune/checkin-telefono.js?v=b2.59-passo128-audit-dashboard-20261223";
/* Passo 97 — il ciclo (giorno e fase veri) si salva da qui, nello stesso
 * documento del giorno: il modulo sta in mobile/ciclo.js e si importa qui per
 * lasciare un solo ingresso di modulo nella pagina del telefono. */
import "./ciclo.js?v=b2.59-passo128-audit-dashboard-20261223";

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

/* Il documento del giorno nella nuova posizione separata per telefono. */
export function documentoGiorno(db, uid, giorno) {
  return db.collection(COLLEZIONE).doc(String(uid)).collection(SOTTO_CHECKIN).doc(String(giorno));
}
function documentoVecchio(db, giorno) {
  return db.collection(COLLEZIONE).doc(String(giorno));
}
function negato(e) {
  return /permission-denied|insufficient permissions|unauthorized/i.test(String((e && (e.code || e.message)) || e || ""));
}
/* Scrittura con ripiego di transizione: prima la nuova posizione; se le
 * regole in console sono ancora quelle vecchie (permesso negato), si scrive
 * nella vecchia e lo si dichiara. Altri errori non si mascherano. */
async function scriviGiorno(db, uid, giorno, riga) {
  try {
    await documentoGiorno(db, uid, giorno).set(riga, { merge: true });
    return { percorso: "nuovo" };
  } catch (e) {
    if (!negato(e)) throw e;
    await documentoVecchio(db, giorno).set(riga, { merge: true });
    return { percorso: "vecchio", avviso: "regole nuove non ancora pubblicate: salvato nella vecchia posizione, il PC lo legge lo stesso" };
  }
}

/* I sei cursori accesi nella card: {energia: 4, sonno: 3, …}. Un cursore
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

  const primoStatoAuth = () => new Promise((risolvi) => {
    if (auth.currentUser) { risolvi(auth.currentUser); return; }
    if (typeof auth.onAuthStateChanged !== "function") { risolvi(null); return; }
    let finito=false;
    const stop = auth.onAuthStateChanged((u) => {
      if (finito) return; finito=true;
      try { if (typeof stop === "function") stop(); } catch(e) {}
      risolvi(u || null);
    }, () => { if(!finito){finito=true;risolvi(null);} });
    setTimeout(() => { if(!finito){finito=true;risolvi(auth.currentUser||null);} }, 5000);
  });
  inCorsoCollegamento = Promise.resolve()
    .then(() => (typeof auth.setPersistence === "function" ? auth.setPersistence("local").catch(() => null) : null))
    .then(primoStatoAuth)
    .then((u) => (u ? u : auth.signInAnonymously().then((r) => (r && r.user) || auth.currentUser)))
    .then((u) => {
      if (!u || !u.uid) throw new Error("la sessione anonima non si è aperta");
      collegamento = { app, auth, db, uid: u.uid, utente: u };
      if (typeof auth.onAuthStateChanged === "function" && !auth._bdAscoltoIdentita) {
        auth._bdAscoltoIdentita = true;
        auth.onAuthStateChanged((nuovo) => {
          if (nuovo && collegamento && nuovo.uid !== collegamento.uid) {
            collegamento = { app, auth, db, uid: nuovo.uid, utente: nuovo };
            try { globalThis.dispatchEvent(new CustomEvent("bd-identita-telefono", { detail: { uid: nuovo.uid } })); } catch(e) {}
          }
        });
      }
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

/* set(..., { merge: true }) su checkins/{uid}/giorni/{giorno}: cinque valori 1-5, la data,
 * l'ora del server e lo uid. Rifare il check-in aggiorna la stessa riga. */
export async function salvaCheckin(opz) {
  const o = opz || {};
  const valori = o.valori || {};
  /* Passo 80 — le spunte si salvano anche parziali: chi tocca due segnali ha
   * scritto due segnali, gli altri restano null (mai 0). La mobilità
   * (28/12/2026) segue la stessa regola: non è obbligatoria da sola, ma
   * un check-in tutto vuoto si rifiuta e non si segna fatto. Il controllo
   * stretto dei sei vale ancora per chi chiama senza `parziale`. */
  const scelti = CAMPI.filter((k) => valori[k] !== null && valori[k] !== undefined);
  const fuoriScala = scelti.filter((k) => !(Number.isInteger(valori[k]) && valori[k] >= 1 && valori[k] <= 5));
  if (fuoriScala.length) throw new Error("valore fuori scala 1-5: " + fuoriScala.join(", "));
  const mancanti = CAMPI.filter((k) => scelti.indexOf(k) === -1);
  if (!o.parziale && mancanti.length) throw new Error("servono sei valori 1-5: mancano " + mancanti.join(", "));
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
    mobilita: valori.mobilita == null ? null : valori.mobilita,
    aggiornato,
    uid: o.uid
  };
  const esito = await scriviGiorno(o.db, o.uid, giorno, riga);
  return Object.assign({}, riga, esito);
}

/* Passo 80 — i dettagli del check-in (sonno, questionario, limitazioni, peso,
 * circonferenze, pliche, ciclo) nello STESSO documento del giorno.
 *
 * Passo 97b — come sono scritti DAVVERO: con la chiave puntata
 * (`dettagli.sonno`, `dettagli.ciclo`…). In Firestore `set({ merge: true })`
 * lascia il punto NEL NOME del campo, non crea una mappa annidata: è quello
 * che c'è nei documenti veri della raccolta `checkins`. Con `merge` il
 * documento non perde energia, sonno, doms, stress, fame, mobilita, e i dettagli di un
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
  const esito = await scriviGiorno(o.db, o.uid, giorno, riga);
  return Object.assign({ giorno, campi: Object.keys(campi) }, esito);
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
  const riga = { data: giorno, uid: o.uid };
  riga["dettagli." + campo] = FV.delete();
  /* Transizione: il campo può stare nella nuova posizione, nella vecchia, o
   * in entrambe. Si toglie da entrambe; basta che una riesca, ma se entrambe
   * falliscono l'errore si dice e la riga resta. */
  let riuscito = 0;
  let ultimoErrore = null;
  for (const doc of [documentoGiorno(o.db, o.uid, giorno), documentoVecchio(o.db, giorno)]) {
    try { await doc.set(riga, { merge: true }); riuscito += 1; } catch (e) { ultimoErrore = e; }
  }
  if (!riuscito) throw ultimoErrore || new Error("cancellazione non riuscita");
  return { giorno, campo, posizioni: riuscito };
}

/* La colla della schermata: un controllore per la card del check-in di oggi. */
export function creaCheckin(opz) {
  const o = opz || {};
  const doc = o.documento || o.document;
  const sdk = o.sdk;
  const config = o.config;
  const adesso = typeof o.adesso === "function" ? o.adesso : () => new Date();

  const stato = { inCorso: false, esito: null, errore: null, giorno: null, uid: "" };
  /* Valori gia' salvati oggi all'apertura della card: Salva resta
   * spento finche' Alice non cambia davvero una spunta. Un tocco
   * accidentale (cover, telefono chiuso) non risalva "fatto". */
  let salvatiOggi = null;
  const bottone = () => doc.querySelector("[data-checkin-salva]");
  const nota = () => doc.querySelector("[data-checkin-stato]");
  const barra = () => doc.querySelector("[data-checkin-barra]");

  /* Salvataggio riuscito: la card si richiude da sola e la riga dice
   * «✓ Check-in di oggi fatto · ora». L'intestazione si aggiorna qui:
   * prima restava «Ultimo: <ieri>» anche dopo aver salvato oggi. */
  function richiudiFatto(ora, giorno) {
    const card = doc.querySelector("[data-checkin-data]");
    if (card && card.setAttribute) card.setAttribute("data-checkin-data", giorno);
    const titolo = doc.querySelector("[data-checkin-titolo]");
    if (titolo) titolo.textContent = "✓ Check-in di oggi fatto" + (ora ? " · " + ora : "");
    const sub = doc.querySelector("[data-checkin-sub]");
    if (sub) sub.textContent = "";
    const corpo = doc.querySelector("[data-checkin-corpo]");
    if (corpo) corpo.hidden = true;
    const riga = doc.querySelector("[data-checkin-apri]");
    if (riga && riga.setAttribute) riga.setAttribute("aria-expanded", "false");
    if (card && card.classList && card.classList.remove) card.classList.remove("ck-aperta");
  }

  function valori() {
    return valoriDaSchermo(doc);
  }

  function aggiorna() {
    const v = valori();
    const quanti = CAMPI.filter((k) => v[k] != null).length;
    const card = doc.querySelector("[data-checkin-data]");
    if (salvatiOggi === null && card && card.getAttribute("data-checkin-data") === giornoLocale(adesso()) && quanti > 0) {
      salvatiOggi = Object.assign({}, v);
    }
    const invariato = !!salvatiOggi && CAMPI.every((k) => (v[k] == null ? null : v[k]) === (salvatiOggi[k] == null ? null : salvatiOggi[k]));
    const b = barra();
    if (b) b.setAttribute("style", "width:" + Math.round((quanti / CAMPI.length) * 100) + "%");
    const t = bottone();
    if (t && !stato.inCorso) {
      /* Basta un segnale, ma deve essere toccato oggi: campi vuoti
       * o valori gia' salvati invariati = Salva spento. */
      t.disabled = quanti === 0 || invariato;
      t.setAttribute("aria-disabled", t.disabled ? "true" : "false");
      t.textContent = invariato ? "✓ Salvato" : salvatiOggi ? "💾 Salva modifiche" : "💾 Salva le spunte di oggi";
    }
    const n = nota();
    if (n && !stato.inCorso && !stato.esito) {
      n.textContent = invariato
        ? "Check-in di oggi salvato."
        : quanti === 0
          ? "Tocca almeno un segnale."
          : quanti + " segnali su " + CAMPI.length + " pronti.";
    }
    return v;
  }

  async function invia() {
    if (stato.inCorso) return { ok: false, motivo: "in corso" };
    const v = valori();
    const quanti = CAMPI.filter((k) => v[k] != null).length;
    const t = bottone();
    const n = nota();
    if (salvatiOggi && CAMPI.every((k) => (v[k] == null ? null : v[k]) === (salvatiOggi[k] == null ? null : salvatiOggi[k]))) {
      return { ok: false, motivo: "gia salvato oggi, nessuna modifica" };
    }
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
      const salvato = await salvaCheckin({ sdk, db: c.db, uid: c.uid, valori: v, giorno, parziale: true });
      try { if (typeof localStorage !== "undefined") localStorage.removeItem("bd.checkin.inAttesa.v1"); } catch (e) { /* niente */ }
      const ora = oraBreve(adesso());
      stato.inCorso = false;
      stato.esito = "salvato";
      stato.errore = null;
      stato.giorno = giorno;
      salvatiOggi = Object.assign({}, v);
      if (t) {
        t.disabled = true;
        t.setAttribute("aria-disabled", "true");
        t.textContent = "✓ Salvato · " + ora;
      }
      if (n) n.textContent = "Check-in di " + giorno + " salvato nel cloud · " + ora + ". Il PC lo legge appena apri la Dashboard." +
        (salvato && salvato.avviso ? " Nota: " + salvato.avviso + "." : "");
      richiudiFatto(ora, giorno);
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
      /* I valori restano sullo schermo e in memoria locale: non si perdono. */
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem("bd.checkin.inAttesa.v1", JSON.stringify({ giorno: giornoLocale(adesso()), valori: v }));
        }
      } catch (e2) { /* niente */ }
      if (n) n.textContent = "Non salvato nel cloud: " + msg + ". I valori restano qui: riprova tra poco, non devi riscriverli.";
      return { ok: false, motivo: msg };
    }
  }

  function codice() {
    if (collegamento && collegamento.uid) return codiceLungo(collegamento.uid);
    return stato.uid ? codiceLungo(stato.uid) : "";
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
    try { montaAccessoGoogle({ documento: doc, finestra: globalThis, collega: () => collega(o.sdk, o.config) }); } catch (e) {}
    /* Fase 1 (privacy e accesso): il codice di abbinamento è una chiave.
     * Non si mostra da solo all'apertura della schermata: resta mascherato
     * finché Alice non preme «Mostra codice», e si può rinascondere. */
    codiceNodo.textContent = "••••••••••••••••";
    const tastoCodice = doc.querySelector("[data-mostra-codice]");
    let codiceVero = "";
    let codiceVisibile = false;
    const dipingiCodice = () => {
      codiceNodo.textContent = codiceVisibile && codiceVero ? codiceVero : "••••••••••••••••";
      codiceNodo.setAttribute("style", "word-break:break-all");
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
            ? "Codice lungo del telefono · copialo e incollalo nel PC, in Impostazioni › Dati dal telefono. Trattalo come una chiave: chi lo ha può leggere le schede pubblicate per questo telefono."
            : "Sto leggendo il codice…";
        }
      });
    }
    const tastoCopia = doc.querySelector("[data-copia-codice]");
    if (tastoCopia && tastoCopia.dataset.agganciato !== "1") {
      tastoCopia.dataset.agganciato = "1";
      tastoCopia.addEventListener("click", async () => {
        const n = doc.querySelector("[data-codice-nota]");
        if (!codiceVero) { if (n) n.textContent = "Sto ancora leggendo il codice: riprova tra un attimo."; return; }
        try {
          const nav = typeof navigator !== "undefined" ? navigator : null;
          if (!nav || !nav.clipboard || typeof nav.clipboard.writeText !== "function") throw new Error("copia non disponibile");
          await nav.clipboard.writeText(codiceVero);
          if (n) n.textContent = "Codice copiato: incollalo nel PC, in Impostazioni › Dati dal telefono.";
        } catch (e) {
          codiceVisibile = true;
          dipingiCodice();
          if (n) n.textContent = "Non riesco a copiarlo da solo: te lo mostro, copialo a mano intero.";
        }
      });
    }
    collega(o.sdk, o.config)
      .then((c) => {
        codiceVero = codiceLungo(c.uid);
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
  globalThis.BD_SYNC = { monta, invia, aggiorna, collega, salvaCheckin, salvaDettagli, cancellaDettaglio, documentoGiorno, giornoLocale, valoriDaSchermo, completo };
  /* auto-aggancio: il modulo gira dopo il primo disegno della schermata,
   * quindi la card del check-in va presa qui la prima volta. */
  if (globalThis.document && globalThis.document.querySelector("[data-checkin-salva]")) {
    try { monta({ documento: globalThis.document, sdk: globalThis.firebase, config: globalThis.BD_B }); } catch (e) { /* resta com'è */ }
  }
}

/* Passo 64 — la scheda della settimana sul telefono. Il modulo si carica da qui
 * perché la pagina ha un solo <script type="module">: quello di sync.js. */
import "./prescrizione.js?v=b2.59-passo128-audit-dashboard-20261223";

/* Passo 80 — sonno, questionario e limitazioni: leggono la schermata e
 * chiamano salvaDettagli (qui sopra); nessuna scrittura nel modulo. */
import "./checkin-dettagli.js?v=b2.59-passo128-audit-dashboard-20261223";

/* Passo 91 — la pesata: stesso documento del giorno (`dettagli.peso`), stessa
 * sessione; il conto del delta e la memoria locale stanno nel modulo. */
import "./peso.js?v=b2.59-passo128-audit-dashboard-20261223";

/* Passo 94 — lo storico di peso e circonferenze: legge i documenti del giorno
 * (una sessione sola, quella di questo modulo), salva le circonferenze e
 * cancella davvero il campo scelto. */
import "./storico-misure.js?v=b2.59-passo128-audit-dashboard-20261223";

/* Passo 73 — la seduta salvata dal telefono (seduteTelefono/{uid}/sedute): stesso
 * modulo, stessa sessione, nessun secondo accesso. */
import "./sedute.js?v=b2.59-passo128-audit-dashboard-20261223";

/* Passo 75 — la Live legge la scheda vera, esercizio per esercizio: stesso
 * modulo, stessa sessione, nessun secondo accesso. */
import "./live-scheda.js?v=b2.59-passo128-audit-dashboard-20261223";
/* Passo 77 — la sessione: serie scritte, recupero, prossimo esercizio. */
import "./sessione.js?v=b2.59-passo128-audit-dashboard-20261223";

import "./health-connect.js?v=b2.59-passo128-audit-dashboard-20261223";
import { montaAccessoGoogle } from "./accesso-google.js?v=b2.59-passo128-audit-dashboard-20261223";
/* v2.05 — popup col messaggio della coach in Workout e promemoria locali
 * Android (impostazioni in Altro › Promemoria, allarmi nativi). */
import "./messaggio-atleta.js?v=b2.59-passo128-audit-dashboard-20261223";
/* v2.79 — il pre-workout dalla scheda (esercizio MOBILITÀ) */
import "./preworkout.js?v=b2.59-passo128-audit-dashboard-20261223";
import "./notifiche.js?v=b2.59-passo128-audit-dashboard-20261223";
/* v2.20 — workout vivo: spunta serie, timer/metronomo, tastiera in-app,
 * Diva Bot attiva/spostabile, popup PR, condividi vero. */
import "./workout-vivo.js?v=b2.59-passo128-audit-dashboard-20261223";

/* v2.27 — Backup export cloud completo (decisione Alice). */
import "./backup-cloud.js?v=b2.59-passo128-audit-dashboard-20261223";
/* v2.55 — le regole della bozza della seduta (giorno, inCorso, contenuto) su
 * `window.BD_BOZZA_LIVE`: telefono.js le usa all'avvio per rientrare nella Live
 * dopo una ricarica (cover → schermo aperto). */
import * as BOZZA_LIVE from "./bozza-live.js?v=b2.59-passo128-audit-dashboard-20261223";
if (typeof window !== "undefined") window.BD_BOZZA_LIVE = BOZZA_LIVE;
/* v2.56 — la scheda prossima dall'ultima fatta. telefono.js la cerca su
 * `window.BD_SCHEDA_PROSSIMA` dalla v2.41, ma nessuno gliela metteva: la
 * funzione usciva subito (null) e Alice restava sulla scheda pubblicata dal PC
 * — «mi dice che devo fare scheda D e invece dovrei fare la B». */
import * as SCHEDA_PROSSIMA from "../comune/scheda-prossima.js?v=b2.59-passo128-audit-dashboard-20261223";
if (typeof window !== "undefined") window.BD_SCHEDA_PROSSIMA = SCHEDA_PROSSIMA;

/* Passo 126 — lo storico dei mesi scorsi (circonferenze, pliche e peso) esce
 * dall'Excel di Alice e entra nei documenti del giorno, con UNA data per
 * documento. Sta qui perché la pagina ha un solo <script type="module">:
 * quello di sync.js. Si aggancia a `window.BD_IMPORT_STORICO`; la scrittura è
 * `salvaDettagli`, la stessa dei tasti. All'apertura fa un giro da solo (una
 * volta sola: la memoria dell'importatore dice se è già entrato). */
import * as IMPORT_STORICO from "./import-storico.js?v=b2.59-passo128-audit-dashboard-20261223";
if (typeof window !== "undefined") {
  window.BD_IMPORT_STORICO = IMPORT_STORICO;
  /* Il giro automatico parte quando la pagina ha finito di disegnarsi: non
   * deve contendersi la rete con i numeri e le schede. */
  window.setTimeout(() => {
    IMPORT_STORICO.auto({ finestra: window }).then((esito) => {
      if (esito && esito.ok && !esito.saltato && window.BD_TELEFONO && typeof window.BD_TELEFONO.aggiornaDopoImport === "function") {
        window.BD_TELEFONO.aggiornaDopoImport();
      }
    }).catch(() => {});
  }, 5000);
}
