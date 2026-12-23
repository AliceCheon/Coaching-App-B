/* Barbell Diva B — il PC legge il check-in del telefono (passo 60, rifatto al 63).
 *
 * Solo lettura, come tutto il resto del PC: nessuna scrittura, nemmeno una
 * riga su Firestore. Il codice lungo del telefono (uid intero) si salva in
 * localStorage; il vecchio codice di 8 caratteri si accetta ancora in
 * transizione e si risolve confrontando i primi 8 caratteri degli uid dello
 * storico. I check-in si leggono dalla nuova posizione separata per telefono
 * (`checkins/{uid}/giorni`) unita allo storico vecchio (`checkins/{giorno}`).
 *
 * PASSO 63 — qui non si tocca l'accesso, mai.
 *   - nessun `signInAnonymously`, `signInWith*`, `signOut`, `setPersistence`,
 *     `initializeApp`: l'app "B" è già accesa da app-v31.js e si usa quella;
 *   - la lettura parte solo con un utente vero (vedi lettura-sicura.js), cioè
 *     dopo il primo `onAuthStateChanged` e solo se `isAnonymous === false`;
 *   - con sessione anonima o assente la card lo dice e non legge niente, mentre
 *     la zona B, la Dashboard, il Logbook e le Curve si caricano lo stesso.
 *
 * Dove finisce il dato: card del recupero in Dashboard (readiness = energia,
 * sonno = sonno) e riga «Check-in dal telefono: oggi 14:32» in Salute e
 * recupero. Senza check-in non si tocca niente: resta «non registrato».
 */

import {
  CHIAVE_CODICE,
  COLLEZIONE,
  etichettaQuando,
  identitaTelefono,
  istanteDi,
  leggiDettagli,
  pittaRecupero,
  pittaSalute,
  schermateDaDocumenti,
  SOTTO_CHECKIN,
  uidDaCodice,
  unisciDocumentiCheckin,
  ultimoCheckin,
  validaCodiceTelefono
} from "../comune/checkin-telefono.js";
import { renderIntegratori } from "../comune/vista-integratori.js";
import { renderTabellaCheckin } from "../comune/checkin-tabella.js";
import { pittaSchedaAnagrafica, aggiornaProfiloCalcoli } from "../comune/vista-dati-cliente.js";
import { risolviAnamnesi, mostraQuaderno } from "../comune/quaderno-b.js";
import { pittaSaluteRecupero } from "../comune/vista-salute-recupero.js";
import { attendiSessione, messaggioSessione, puoLeggere, testoErrore } from "./lettura-sicura.js";

const NOME_APP = "B";

/* L'app «B» la crea app-v31.js, che è un altro modulo e gira dopo questo: si
 * aspetta che ci sia, invece di leggere subito e dire «nessun account». */
export function attendiApp(sdk, entro) {
  const fine = Date.now() + (Number(entro) > 0 ? Number(entro) : 20000);
  return new Promise((risolvi) => {
    const guarda = () => {
      if (appDiB(sdk)) { risolvi(true); return; }
      if (Date.now() > fine) { risolvi(false); return; }
      setTimeout(guarda, 250);
    };
    guarda();
  });
}

/* L'app di B è quella che ha già acceso app-v31.js: qui si prende e basta. Se
 * non c'è ancora (o l'SDK manca) si dice, non si accende una seconda. */
export function appDiB(sdk) {
  const apps = (sdk && sdk.apps) || [];
  const gia = apps.filter((a) => a && a.name === NOME_APP)[0];
  return gia || null;
}

/* Legge gli ultimi documenti di `checkins`, risolve il codice e prende il più
 * recente del telefono indicato.
 *
 * `utente` è obbligatorio: senza un utente vero non parte nessuna query.
 * Stato: attesa · serve-account · senza-codice · errore · nessun-telefono ·
 * vuoto · letto. Nessuno di questi stati lancia: chi chiama non deve gestire
 * eccezioni, e la pagina non può cadere per colpa di questa lettura. */
export async function leggiDalTelefono(opz) {
  const o = opz || {};
  const sdk = o.sdk;
  const utente = o.utente;
  const codice = String(o.codice || "").trim();
  if (!o.sessioneDecisa) return { stato: "attesa" };
  if (!puoLeggere(utente)) return { stato: "serve-account" };
  if (!codice && !(utente && utente.uid)) return { stato: "senza-codice", motivo: "incolla il codice del telefono" };
  if (!sdk || typeof sdk.apps === "undefined") return { stato: "errore", motivo: "SDK Firebase non caricato nella pagina" };
  const app = appDiB(sdk);
  if (!app || typeof app.firestore !== "function") return { stato: "errore", metodo: "l'app del PC non è ancora accesa" };
  let db = null;
  try {
    db = app.firestore();
  } catch (e) {
    return { stato: "errore", motivo: "cloud non raggiungibile: " + testoErrore(e) };
  }

  const quanti = Number(o.limite) > 0 ? Number(o.limite) : 40;
  const raccogliIn = (lista) => (snap) => {
    if (snap && Array.isArray(snap.docs)) snap.docs.forEach((d) => lista.push({ id: d.id, dato: d.data() }));
    else if (snap && typeof snap.forEach === "function") snap.forEach((d) => lista.push({ id: d.id, dato: d.data ? d.data() : {} }));
  };
  const negato = (e) => /permission-denied|unauthorized|unauthenticated|insufficient permissions/i
    .test(String((e && e.code) || "") + " " + String((e && (e.message || e.code)) || ""));

  /* Storico vecchio: serve per risolvere il vecchio codice e per i giorni
   * già salvati nella posizione condivisa. */
  let vecchi = [];
  let erroreVecchi = null;
  try {
    raccogliIn(vecchi)(await db.collection(COLLEZIONE).orderBy("aggiornato", "desc").limit(quanti).get());
  } catch (e) {
    if (negato(e)) {
      erroreVecchi = e;
    } else {
      /* `orderBy("aggiornato")` scarta i documenti senza quel campo: ripiego
       * per data, poi senza ordine, come prima. */
      try {
        raccogliIn(vecchi)(await db.collection(COLLEZIONE).orderBy("data", "desc").limit(quanti).get());
      } catch (e2) {
        try {
          raccogliIn(vecchi)(await db.collection(COLLEZIONE).limit(quanti).get());
        } catch (e3) {
          erroreVecchi = e3;
        }
      }
    }
  }
  const uidVecchi = Array.from(new Set(vecchi.map((d) => d.dato && d.dato.uid).filter(Boolean)));
  const scelto = codice ? uidDaCodice(uidVecchi, codice) : { uid: utente.uid, motivo: null };
  const identita = identitaTelefono(utente, scelto.uid || codice);
  if (!identita.length) {
    if (erroreVecchi && negato(erroreVecchi)) {
      return { stato: "errore", motivo: "lettura non riuscita: " + testoErrore(erroreVecchi) };
    }
    return { stato: "nessun-telefono", motivo: scelto.motivo, documenti: vecchi.length };
  }

  /* Nuova posizione separata per telefono. Se le regole nuove non sono
   * ancora pubblicate in console, la lettura può essere negata: si usa lo
   * storico vecchio e lo si dichiara, senza fingere che sia tutto a posto. */
  let nuovi = [];
  let avvisoRegole = null;
  try {
    /* Google e vecchio codice sono la stessa Alice: si leggono entrambe le
       posizioni e si uniscono, senza cancellare nessuna delle due. */
    for (const idTelefono of identita) {
      const rif = db.collection(COLLEZIONE).doc(idTelefono).collection(SOTTO_CHECKIN);
      try {
        raccogliIn(nuovi)(await rif.orderBy("data", "desc").limit(quanti).get());
      } catch (e) {
        if (negato(e)) throw e;
        raccogliIn(nuovi)(await rif.limit(quanti).get());
      }
    }
  } catch (e) {
    avvisoRegole = negato(e)
      ? "nuova posizione check-in non ancora leggibile: pubblica le regole aggiornate in console Firebase"
      : "nuova posizione check-in non letta: " + testoErrore(e);
  }
  if (!nuovi.length && !vecchi.length && erroreVecchi) {
    return { stato: "errore", motivo: "lettura non riuscita: " + testoErrore(erroreVecchi) };
  }
  const elenco = unisciDocumentiCheckin(nuovi, vecchi, identita);
  const ck = ultimoCheckin(elenco);
  const oggi = giornoISO(typeof o.adesso === "function" ? o.adesso() : new Date());
  const extra = avvisoRegole ? { avvisoRegole } : {};
  if (!ck) return Object.assign({ stato: "vuoto", motivo: "questo telefono non ha ancora inviato check-in", uid: utente.uid, identita,
    elenco, dettagli: dettagliDi(elenco, oggi) }, extra);
  if (typeof globalThis !== "undefined" && typeof globalThis.dispatchEvent === "function" &&
      typeof globalThis.CustomEvent === "function") {
    try { globalThis.dispatchEvent(new globalThis.CustomEvent("bd-checkin", { detail: { uid: utente.uid, identita } })); } catch (e) { /* niente */ }
  }
  return Object.assign({ stato: "letto", checkin: ck, uid: utente.uid, identita, documenti: elenco.length,
    dettagli: dettagliDi(elenco, oggi),
    elenco }, extra);
}

/* La data di oggi nel fuso del PC, in ISO. */
export function giornoISO(d) {
  const x = d instanceof Date ? d : new Date();
  const due = (n) => (n < 10 ? "0" : "") + n;
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

/* I dettagli del documento di un giorno preciso (oggi), fra i documenti già
 * letti. Nessuna lettura in più: se il documento non c'è, `esiste: false`. */
export function dettagliDi(elenco, giorno) {
  const g = String(giorno || "");
  const trovato = (elenco || []).filter((d) => {
    if (!d) return false;
    const data = (d.dato && (d.dato.data || d.dato.giorno)) || d.id || "";
    return String(data) === g;
  })[0];
  return trovato ? leggiDettagli(trovato.dato || {}) : { esiste: false };
}

/* Pittura: due punti, una volta sola. */
export function pittaDaCheckin(doc, ck, adesso) {
  if (!doc || !ck) return { recupero: { pittato: false }, salute: { pittato: false } };
  return { recupero: pittaRecupero(doc, ck, adesso), salute: pittaSalute(doc, ck, adesso) };
}

function scriviNota(doc, testo, esito) {
  const n = doc.querySelector("#st-telefono-nota");
  if (!n) return;
  n.textContent = testo;
  n.setAttribute("data-esito", esito || "ok");
}

/* La riga dell'account: dice sempre con chi si legge, o che non si legge. */
function scriviAccount(doc, testo, esito) {
  const r = doc.querySelector("#st-telefono-account");
  if (!r) return;
  r.textContent = testo;
  r.setAttribute("data-esito", esito || "ok");
}

/* Il tasto per uscire e rientrare: compare solo quando la sessione è anonima,
 * perché è lì che serve. Non fa login: chiede l'uscita che il PC sa già fare
 * (globalThis.BD_ESCI, montato da app-v31.js). */
function mostraEsci(doc, mostra) {
  const b = doc.querySelector("#st-telefono-esci");
  if (!b) return;
  if (mostra) b.removeAttribute("hidden");
  else b.setAttribute("hidden", "");
}

/* Avvio: si aspetta la sessione, poi si decide.
 *
 * Ordine obbligatorio (passo 63): prima `attendiSessione` — che è il primo
 * `onAuthStateChanged` della pagina — e solo dopo, se e solo se c'è un utente
 * vero, la lettura. Mai una query con `currentUser` ancora null. */
export async function avvia(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;
  const sdk = o.sdk || win.firebase;
  const config = o.config || win.BD_B;
  if (!doc.querySelector("#st-telefono-campo")) return null;

  const campo = doc.querySelector("#st-telefono-campo");
  const tasto = doc.querySelector("#st-telefono-salva");
  const mostra = doc.querySelector("#st-telefono-codice");
  const esci = doc.querySelector("#st-telefono-esci");
  const adesso = typeof o.adesso === "function" ? o.adesso : () => new Date();
  const entro = Number(o.entro) > 0 ? Number(o.entro) : 0;

  let codice = "";
  try {
    codice = String(win.localStorage.getItem(CHIAVE_CODICE) || "");
  } catch (e) {
    codice = "";
  }
  campo.value = codice;
  if (mostra) mostra.textContent = codice
    ? (codice.length === 8 ? "vecchio codice salvato: incolla il codice lungo dal telefono" : "codice lungo salvato")
    : "non incollato";

  /* Lo stato dell'accesso: deciso una volta sola, poi aggiornato dall'ascolto. */
  let sessioneDecisa = false;
  let utente = null;

  async function leggi() {
    if (!sessioneDecisa) {
      scriviNota(doc, messaggioSessione("attesa").testo, "attesa");
      return { stato: "attesa" };
    }
    if (!puoLeggere(utente)) {
      const m = messaggioSessione(utente ? "anonimo" : "assente", utente);
      scriviNota(doc, m.testo, m.esito);
      return { stato: "serve-account" };
    }
    if (!codice && !(utente && utente.uid)) {
      scriviNota(doc, "Nessun codice: il check-in del telefono non si legge finché non lo incolli.", "attesa");
      return { stato: "senza-codice" };
    }
    scriviNota(doc, "Lettura in corso…", "attesa");
    const esito = await leggiDalTelefono({ sdk, utente, codice, limite: o.limite, sessioneDecisa });
    if (esito.stato === "letto") {
      /* Se la pagina non ha i punti da pittare, il check-in è letto lo stesso:
       * si dice il dato, non si fa cadere la card. */
      let p = { recupero: { readiness: "—", sonno: "—" } };
      try { p = pittaDaCheckin(doc, esito.checkin, adesso()); } catch (e) { p = { recupero: { readiness: "—", sonno: "—" } }; }
      try { pittaSchermateTelefono(doc, esito.elenco || []); } catch (e) { /* la pagina resta com'è */ }
      try { pittaFineBlocco(doc, esito.elenco || []); } catch (e) { /* la pagina resta com'è */ }
      try { win.dispatchEvent(new win.CustomEvent("bd-schermate-telefono", { detail: { uid: esito.uid || null, elenco: esito.elenco || [] } })); } catch (e) { /* niente */ }
      scriviNota(doc, "Check-in letto · " + etichettaQuando(esito.checkin.quando, adesso()) +
        " · readiness " + p.recupero.readiness + "/5 · sonno " + p.recupero.sonno + "/5" +
        (codice.length === 8 ? " · vecchio codice: incolla il codice lungo dal telefono per completare la migrazione" : "") +
        (esito.avvisoRegole ? " · " + esito.avvisoRegole : ""), esito.avvisoRegole ? "avviso" : "ok");
    } else if (esito.stato === "vuoto" || esito.stato === "nessun-telefono") {
      try { pittaSchermateTelefono(doc, esito.elenco || []); } catch (e) { /* la pagina resta com'è */ }
      scriviNota(doc, "Nessun check-in da leggere: " + (esito.motivo || "il telefono non ha ancora inviato."), "avviso");
    } else if (esito.stato === "serve-account" || esito.stato === "attesa") {
      const m = messaggioSessione(esito.stato === "attesa" ? "attesa" : (utente ? "anonimo" : "assente"), utente);
      scriviNota(doc, m.testo, m.esito);
    } else if (esito.stato === "errore") {
      scriviNota(doc, "Lettura non riuscita: " + (esito.metodo || esito.motivo), "errore");
    }
    return esito;
  }

  /* Un cambio di stato dell'accesso non legge da solo se l'utente non è vero:
   * se lo è, rilegge (l'utente è cambiato, i dati possono essere di un altro). */
  function cambio(esito) {
    const prima = utente;
    utente = esito.utente || null;
    sessioneDecisa = esito.stato !== "lento";
    if (esito.stato === "anonimo" || esito.stato === "assente") {
      const m = messaggioSessione(esito.stato, utente);
      scriviNota(doc, m.testo, m.esito);
      scriviAccount(doc, esito.stato === "anonimo" ? "sessione anonima: non leggo" : "nessun account: non leggo", "avviso");
      mostraEsci(doc, esito.stato === "anonimo");
      return;
    }
    if (esito.stato === "lento" || esito.stato === "errore") {
      const m = messaggioSessione(esito.stato, utente);
      scriviNota(doc, m.testo, m.esito);
      scriviAccount(doc, "in attesa della sessione", "attesa");
      mostraEsci(doc, false);
      return;
    }
    if (esito.stato === "utente") {
      const email = String(utente && (utente.email || utente.uid) || "");
      scriviAccount(doc, "collegato come " + email, "ok");
      mostraEsci(doc, false);
      const cambiato = !prima || prima.uid !== utente.uid;
      if (cambiato) return leggi().catch(() => null);
      if (!codice && !(utente && utente.uid)) scriviNota(doc, "Nessun codice: il check-in del telefono non si legge finché non lo incolli.", "attesa");
      return null;
    }
  }

  if (tasto) {
    tasto.addEventListener("click", async () => {
      /* Fase 1: il codice è una chiave, si valida la forma prima di
       * salvarlo; se non va, si dice perché e non si salva niente. */
      const controllo = validaCodiceTelefono(campo.value);
      if (!controllo.ok) {
        scriviNota(doc, "Codice non salvato: " + controllo.motivo + ".", "errore");
        return;
      }
      codice = controllo.codice;
      try {
        win.localStorage.setItem(CHIAVE_CODICE, codice);
      } catch (e) {
        scriviNota(doc, "Il codice non si salva su questo PC: " + testoErrore(e), "errore");
      }
      /* Passo 108 — il ponte delle sedute ascolta questo evento: cambiando il
       * codice non serve ricaricare la pagina perché parta la lettura giusta. */
      try { win.dispatchEvent(new win.CustomEvent("bd-codice-telefono", { detail: { lungo: codice.length >= 20 } })); } catch (e) { /* niente */ }
      if (mostra) mostra.textContent = codice.length === 8
        ? "vecchio codice salvato: incolla il codice lungo dal telefono"
        : "codice lungo salvato";
      await leggi();
    });
  }

  if (esci) {
    esci.addEventListener("click", () => {
      const funzione = win.BD_ESCI || (typeof globalThis !== "undefined" ? globalThis.BD_ESCI : null);
      if (typeof funzione !== "function") {
        scriviNota(doc, "Esci dal menu in alto a destra e rientra con Google: da qui non posso farlo.", "avviso");
        return;
      }
      scriviNota(doc, "Uscita in corso…", "attesa");
      Promise.resolve()
        .then(() => funzione())
        .then(() => scriviNota(doc, "Uscita fatta: rientra con Google e la lettura riparte con il tuo account.", "ok"))
        .catch((e) => scriviNota(doc, "Uscita non riuscita: " + testoErrore(e), "errore"));
    });
  }

  /* Prima si aspetta, poi si decide. Nessuna query prima di qui.
   * Questo modulo parte PRIMA di app-v31.js (ordine degli script in
   * desktop/index.html): senza aspettare che l'app "B" esista, auth è null,
   * la card resta «in attesa della sessione» per sempre anche con Alice
   * entrata con Google. Stessa attesa già usata da agganciaQuestionari. */
  await attendiApp(sdk, 20000);
  const primo = await attendiSessione(
    (function () {
      const app = appDiB(sdk);
      if (app && typeof app.auth === "function") { try { return app.auth(); } catch (e) { return null; } }
      return null;
    })(),
    { entro, dopo: cambio }
  );
  /* `cambio` fa il confronto prima/dopo: qui l'utente si lascia a com'era,
   * così il primo stato conta come «account nuovo» e la lettura parte. */
  const attesaLettura = cambio(primo);
  /* La prima lettura si aspetta: chi chiama `avvia` sa che dopo c'è già stata. */
  if (attesaLettura && typeof attesaLettura.then === "function") await attesaLettura;
  return { leggi, stato: primo.stato, utente };
}

/* Passo 80e — la tabella «Check-in settimanali» di Salute e recupero aveva due
 * righe finte del backup (07/09 e 21/10, «fame bassa/alta» scritte a mano). Ora
 * si costruisce dai check-in del telefono: data, fame e stress come li hai
 * dati (1-5), la nota del questionario se c'è. */
export function pittaStoricoCheckin(doc, elenco) {
  if (!doc) return { pittato: false };
  const cassa = doc.querySelector("#sr-ckstorico");
  if (!cassa) return { pittato: false };
  cassa.innerHTML = "";
  const righe = (elenco || [])
    .map((d) => (d && d.dato) || d || {})
    .filter((x) => x && x.data)
    .sort((a, b) => String(b.data).localeCompare(String(a.data)))
    .slice(0, 8);
  if (!righe.length) {
    const r = doc.createElement("div");
    r.className = "sr-jr";
    const s = doc.createElement("span");
    s.textContent = "Nessun check-in dal telefono";
    r.appendChild(s);
    cassa.appendChild(r);
    return { pittato: true, righe: 0 };
  }
  righe.forEach((x) => {
    const r = doc.createElement("div");
    r.className = "sr-jr";
    const d1 = doc.createElement("span");
    d1.textContent = giornoBreve(x.data);
    const fame = doc.createElement("span");
    fame.textContent = x.fame == null ? "—" : x.fame + "/5";
    const stress = doc.createElement("span");
    stress.textContent = x.stress == null ? "—" : x.stress + "/5";
    const nota = doc.createElement("em");
    const q = leggiDettagli(x).questionario;
    const n = q && q.nota;
    nota.textContent = n ? String(n) : (q ? "questionario compilato" : "");
    r.appendChild(d1);
    r.appendChild(fame);
    r.appendChild(stress);
    r.appendChild(nota);
    cassa.appendChild(r);
  });
  return { pittato: true, righe: righe.length };
}

/* Passo 88 — la scheda «Come ti senti dopo mangiato» in Reset / Bulk / Cut.
 * Legge `dettagli.nutrizione` dai check-in del telefono: le sei voci 1-10, la
 * nota e (dallo stesso giorno) la compliance dei pasti del questionario. Se non
 * c'è niente lo dice e spiega che si compila dal telefono; nessun numero
 * inventato, nessun giorno senza risposta messo in tabella. */
const VOCI_NUT = ["fame", "voglie", "pensiero_cibo", "gonfiore", "pesantezza", "difficolta_pasti"];
const ETICHETTE_NUT = {
  fame: "Fame",
  voglie: "Voglie",
  pensiero_cibo: "Pensiero",
  gonfiore: "Gonfiore",
  pesantezza: "Pesantezza",
  difficolta_pasti: "Pasti"
};

function nutrizioneDi(dato) {
  const n = leggiDettagli(dato).nutrizione;
  if (!n || typeof n !== "object") return null;
  const voci = {};
  let quante = 0;
  VOCI_NUT.forEach((k) => {
    const v = Number(n[k]);
    if (Number.isInteger(v) && v >= 1 && v <= 10) { voci[k] = v; quante += 1; } else { voci[k] = null; }
  });
  const nota = String(n.nota || "");
  if (!quante && !nota) return null;
  const q = leggiDettagli(dato).questionario;
  const compliance = Number(n.compliance);
  const compQ = Number(q && q.compliancePasti);
  return {
    giorno: String((dato && (dato.data || dato.giorno)) || ""),
    voci, quante, nota,
    compliance: Number.isInteger(compliance) && compliance >= 0 && compliance <= 100 ? compliance
      : Number.isInteger(compQ) && compQ >= 0 && compQ <= 100 ? compQ : null
  };
}

export function pittaNutrizione(doc, elenco) {
  if (!doc) return { pittato: false };
  const cassa = doc.querySelector("[data-nutrizione]");
  if (!cassa) return { pittato: false };
  const righe = (elenco || [])
    .map((d) => nutrizioneDi((d && d.dato) || d || {}))
    .filter(Boolean)
    .sort((a, b) => String(b.giorno).localeCompare(String(a.giorno)));
  const corpo = cassa.querySelector("[data-nut-corpo]");
  const vuoto = cassa.querySelector("[data-nut-vuoto]");
  const storico = cassa.querySelector("[data-nut-storico]");
  if (storico) storico.innerHTML = "";
  const frase = cassa.querySelector("[data-nut-frase]");
  if (!righe.length) {
    if (corpo) corpo.setAttribute("hidden", "");
    if (vuoto) vuoto.removeAttribute("hidden");
    /* Passo 108 — se non c'è la risposta si dice che non è arrivata (e da
     * dove si scrive), invece di lasciare la frase generica: è un dato che
     * manca, non una pagina rotta. */
    if (frase) frase.textContent = "Nessuna risposta dal telefono: si compila in Alimentazione › Come ti senti dopo mangiato, e arriva qui appena la salvi.";
    return { pittato: true, quanti: 0 };
  }
  if (vuoto) vuoto.setAttribute("hidden", "");
  if (corpo) corpo.removeAttribute("hidden");
  if (frase) frase.textContent = "Dal telefono, ultima risposta del " + giornoBreve(righe[0].giorno) + ".";
  const ultima = righe[0];
  const data = cassa.querySelector("[data-nut-data]");
  if (data) data.textContent = giornoBreve(ultima.giorno);
  VOCI_NUT.forEach((k) => {
    const el = cassa.querySelector('[data-nut-val="' + k + '"]');
    if (el) el.textContent = ultima.voci[k] == null ? "—" : String(ultima.voci[k]);
  });
  const nota = cassa.querySelector("[data-nut-nota]");
  if (nota) nota.textContent = ultima.nota ? ultima.nota : "nessuna nota";
  const comp = cassa.querySelector("[data-nut-compliance]");
  if (comp) comp.textContent = ultima.compliance == null ? "—" : ultima.compliance + "%";
  if (storico) {
    righe.slice(1, 9).forEach((r) => {
      const riga = doc.createElement("div");
      riga.className = "p7-note2";
      const pezzi = [];
      VOCI_NUT.forEach((k) => { if (r.voci[k] != null) pezzi.push(ETICHETTE_NUT[k].toLowerCase() + " " + r.voci[k]); });
      riga.textContent = giornoBreve(r.giorno) + " · " + (pezzi.length ? pezzi.join(" · ") : "nota");
      storico.appendChild(riga);
    });
    if (!storico.children.length) {
      const r = doc.createElement("div");
      r.className = "p7-note2";
      r.textContent = "Questa è la prima risposta: lo storico comincia da qui.";
      storico.appendChild(r);
    }
  }
  return { pittato: true, quanti: righe.length };
}

/* Passo 80d — la card «Fine blocco allenamento»: prima era HTML con date e
 * risposte inventate (21/10, «come ti senti: alto», storico 07/09). Ora prende
 * il questionario vero del telefono: domande aperte, voti 1-10, nota, e dietro
 * lo storico dei questionari che ci sono davvero. */
const ETICHETTE_Q = {
  q1: "Muscoli più affaticati",
  q2: "Muscoli recuperati meglio",
  q3: "Esercizi con migliori progressioni",
  q4: "Esercizi con peggiori progressioni",
  q5: "Seduta più pesante",
  q9: "Affaticamento dal programma",
  q10: "Affaticamento vita generale",
  q11: "Livello stress oggi",
  q12: "Stress medio ultime 4-6 settimane",
  q13: "Qualità sonno",
  q14: "Andamento nutrizione",
  q15: "Andamento allenamento",
  q16: "Motivazione"
};

function giornoBreve(valore) {
  const t = String(valore || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return t || "—";
  return t.split("-").reverse().join("/");
}

export function pittaFineBlocco(doc, elenco) {
  if (!doc) return { pittato: false };
  const card = doc.querySelector("[data-ck-fine]");
  /* Passo 88 — la card completa vive in Salute e recupero; in Dashboard resta
   * un rimando con l'ultimo questionario e la data. Lo stesso pittore serve
   * tutti e due: se una delle due case non c'è, scrive solo quella presente. */
  const rimando = doc.querySelector("[data-ck-rimando]");
  if (!card && !rimando) return { pittato: false };
  const conQuestionario = (elenco || [])
    .map((d) => {
      const dato = (d && d.dato) || d || {};
      const q = leggiDettagli(dato).questionario;
      if (!q) return null;
      return { quando: dato.aggiornato || q.data || dato.data || "", giorno: String(dato.data || dato.giorno || ""), q };
    })
    .filter(Boolean)
    /* Audit Dashboard 23/12: `aggiornato` è un Timestamp Firestore, non una
       stringa: ordinarlo come testo metteva i questionari a caso. Vince la
       data del questionario, poi l'istante di scrittura vero. */
    .sort((a, b) => {
      const da = String((a.q && a.q.data) || a.giorno || "");
      const db = String((b.q && b.q.data) || b.giorno || "");
      if (da !== db) return db.localeCompare(da);
      const ta = istanteDi(a.quando); const tb = istanteDi(b.quando);
      return (tb ? tb.getTime() : 0) - (ta ? ta.getTime() : 0);
    });

  const ultimoQ = conQuestionario[0] || null;
  if (rimando) {
    const rd = doc.querySelector("[data-ck-rimando-data]");
    const rf = doc.querySelector("[data-ck-rimando-frase]");
    if (rd) rd.textContent = ultimoQ ? giornoBreve(ultimoQ.q.data || ultimoQ.giorno) : "—";
    if (rf) rf.textContent = ultimoQ
      ? "ultimo compilato dal telefono · " + conQuestionario.length + (conQuestionario.length === 1 ? " in tutto" : " in tutto")
      : "nessun questionario arrivato dal telefono";
    /* Scelta Alice 23/12: card pulita e ordinata — le risposte principali
       in righe, non solo la data. Solo valori veri, niente inventato. */
    const righe = doc.querySelector("[data-ck-rimando-righe]");
    if (righe) {
      righe.innerHTML = "";
      const q = ultimoQ ? ultimoQ.q : null;
      const voci = q ? [
        ["Stress", q.voti && q.voti.q11 != null ? q.voti.q11 + "/10" : null],
        ["Qualità sonno", q.voti && q.voti.q13 != null ? q.voti.q13 + "/10" : null],
        ["Affaticamento programma", q.voti && q.voti.q9 != null ? q.voti.q9 + "/10" : null],
        ["Muscoli più affaticati", q.aperte && q.aperte.q1 ? String(q.aperte.q1) : null],
        ["Nota", q.nota ? String(q.nota) : null]
      ].filter((v) => v[1]) : [];
      if (!voci.length) {
        const r = doc.createElement("div");
        r.className = "ck-pw";
        const et = doc.createElement("span");
        et.textContent = q ? "Compilato senza risposte principali" : "Compilalo sul telefono: Altro › Questionario";
        r.appendChild(et);
        righe.appendChild(r);
      }
      voci.forEach(([etichetta, valore]) => {
        const r = doc.createElement("div");
        r.className = "ck-pw";
        const et = doc.createElement("span"); et.textContent = etichetta;
        const b = doc.createElement("b"); b.textContent = valore;
        r.appendChild(et); r.appendChild(b); righe.appendChild(r);
      });
    }
  }

  const corpo = doc.querySelector("[data-ck-fine-parole]");
  const storico = doc.querySelector("[data-ck-fine-storico]");
  const data = doc.querySelector("[data-ck-fine-data]");
  const sotto = doc.querySelector("[data-ck-fine-sotto]");
  if (corpo) corpo.innerHTML = "";
  if (storico) storico.innerHTML = "";

  if (!conQuestionario.length) {
    if (data) data.textContent = "—";
    if (sotto) sotto.textContent = "questionario · nessuna risposta dal telefono";
    if (storico) {
      const r = doc.createElement("div");
      r.className = "ck-qst";
      r.textContent = "Nessun questionario ancora compilato sul telefono.";
      storico.appendChild(r);
    }
    return { pittato: true, quanti: 0 };
  }

  const ultimo = ultimoQ;
  const q = ultimo.q;
  if (data) data.textContent = giornoBreve(q.data || ultimo.giorno);
  if (sotto) sotto.textContent = "questionario · " + conQuestionario.length + (conQuestionario.length === 1 ? " compilato" : " compilati");
  if (corpo) {
    const ordine = ["q1", "q2", "q3", "q4", "q5", "q9", "q10", "q11", "q12", "q13", "q14", "q15", "q16"];
    ordine.forEach((k) => {
      const grezzo = (q.aperte && q.aperte[k]) != null ? q.aperte[k] : (q.voti && q.voti[k]);
      if (grezzo == null || grezzo === "") return;
      const riga = doc.createElement("div");
      riga.className = "ck-pw";
      const et = doc.createElement("span");
      et.textContent = ETICHETTE_Q[k] || k;
      const b = doc.createElement("b");
      b.textContent = String(grezzo);
      riga.appendChild(et);
      riga.appendChild(b);
      corpo.appendChild(riga);
    });
    if (q.nota) {
      const riga = doc.createElement("div");
      riga.className = "ck-pw";
      const et = doc.createElement("span");
      et.textContent = "Nota";
      const b = doc.createElement("b");
      b.textContent = String(q.nota);
      riga.appendChild(et);
      riga.appendChild(b);
      corpo.appendChild(riga);
    }
  }
  if (storico) {
    conQuestionario.slice(1, 5).forEach((x) => {
      const qq = x.q;
      const riga = doc.createElement("div");
      riga.className = "ck-qst";
      const b = doc.createElement("b");
      b.textContent = giornoBreve(qq.data || x.giorno);
      const sp = doc.createElement("span");
      const pezzi = [];
      if (qq.voti && qq.voti.q11) pezzi.push("stress: " + qq.voti.q11);
      if (qq.voti && qq.voti.q13) pezzi.push("sonno: " + qq.voti.q13);
      if (qq.aperte && qq.aperte.q1) pezzi.push("affaticati: " + qq.aperte.q1);
      sp.textContent = pezzi.length ? pezzi.join(" · ") : "compilato";
      riga.appendChild(b);
      riga.appendChild(sp);
      storico.appendChild(riga);
    });
    if (!storico.children.length) {
      const r = doc.createElement("div");
      r.className = "ck-qst";
      r.textContent = "Questo è il primo questionario: lo storico comincia da qui.";
      storico.appendChild(r);
    }
  }
  return { pittato: true, quanti: conQuestionario.length };
}

/* Passo 80b — la pagina «Questionari atleta» aveva la riga «Check-in dal
 * telefono: non ancora collegato» scritta a mano e non la aggiornava nessuno:
 * il check-in arrivava dal telefono e la pagina continuava a dire che mancava.
 * Qui si legge con l'account vero, si dipinge quella riga e si riempiono i
 * questionari; se non c'è il codice, la riga resta quella di prima. */

/* v2.21 — le schermate collegate sul PC: passi, sonno/recupero, peso,
 * alimentazione/macro, integratori, profilo e anamnesi salvati dal
 * telefono (a mano o Garmin Health Connect) si mostrano dove la pagina
 * già li aspetta: tile Dashboard, box in Salute e recupero con le classi
 * esistenti, pagina Integratori, righe Anamnesi in Dati cliente.
 * Grafica intatta: si riempiono solo valori e testi di stato. */
/* v2.34 — Anelli Deboli, stile A Minimale elegante scelto da Alice:
   righe pulite con pallino, nome e piccola etichetta a destra. Le voci
   libere del telefono ("ginocchia ogni tanto, schiena sempre") si
   separano in righe; l'etichetta si ricava solo dalle parole scritte
   da lei, altrimenti resta onesta: "da sorvegliare". */
export function righeAnelliDeboli(lim) {
  const l = lim || {};
  const pulisci = (v) => String(v == null ? "" : v).trim().replace(/\s+/g, " ");
  const maiusc = (v) => v ? v.charAt(0).toUpperCase() + v.slice(1) : v;
  const etichetta = (testo) => {
    const t = testo.toLowerCase();
    if (/dolore|fa male|fastidio|fitta|pizzica/.test(t)) return "dolore";
    if (/mobilit|rigid|blocc|limitata|limitato/.test(t)) return "mobilità";
    if (/controllo|instabil|cede|compenso|valgo|varo/.test(t)) return "controllo";
    if (/sempre|ogni tanto|spesso|a volte/.test(t)) return "ricorrente";
    return "da sorvegliare";
  };
  const righe = [];
  (l.distretti || []).forEach((x) => { const v = pulisci(x); if (v) righe.push({ nome: maiusc(v), tag: etichetta(v) }); });
  (l.voci || []).forEach((x) => {
    pulisci(x).split(/[,;\n]+/).map(pulisci).filter(Boolean)
      .forEach((v) => righe.push({ nome: maiusc(v), tag: etichetta(v) }));
  });
  const nota = pulisci(l.nota);
  if (nota) righe.push({ nome: maiusc(nota), tag: "nota" });
  return righe;
}

export function pittaSchermateTelefono(doc, elenco) {
  if (!doc || !doc.querySelector) return { pittato: false };
  const sch = schermateDaDocumenti(elenco || []);
  const esc = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const numIt = (n) => String(n).replace(".", ",");
  const ultimoPassi = sch.passi.length ? sch.passi[sch.passi.length - 1] : null;
  const al = sch.alimentazione;
  let pittati = 0;
  /* Passo 108 — i numeri del telefono in un posto solo, per le pagine che li
   * leggono quando ridisegnano (Overview atleta): sonno, passi, alimentazione,
   * macro, pesate. Senza dati resta `null`: le pagine dicono «non arriva dal
   * telefono» invece di mostrare uno zero. */
  try {
    const w = doc.defaultView;
    if (w) w.BD_TELEFONO = {
      sonno: sch.sonno || null,
      passi: ultimoPassi || null,
      alimentazione: al || null,
      macro: sch.macro || null,
      pesate: Array.isArray(sch.pesate) ? sch.pesate : [],
      battitoRiposo: sch.battitoRiposo || null,
      /* Dati cliente (scelta Alice 23/12): profilo, anamnesi e limitazioni
       * del telefono in un posto solo, per chi li deve unire col PC. */
      profilo: sch.profilo || null,
      anamnesiTelefono: sch.anamnesiTelefono || null,
      limitazioni: sch.limitazioni || null,
      composizione: sch.composizione || null,
      quando: new Date().toISOString()
    };
    if (w && typeof w.dispatchEvent === "function" && typeof w.CustomEvent === "function") {
      w.dispatchEvent(new w.CustomEvent("bd-dati-telefono", { detail: w.BD_TELEFONO }));
    }
  } catch (e) { /* la pagina resta com'è */ }
  /* Tile Dashboard (Passi / Macro / Sonno): cercate per etichetta. */
  Array.from(doc.querySelectorAll(".ck-met")).forEach((tile) => {
    const etichetta = String((tile.querySelector(".ck-met-t span") || {}).textContent || "").trim();
    const valore = tile.querySelector(".ck-met-v");
    const nota = tile.querySelector(".ck-met-n");
    if (!valore) return;
    if (etichetta === "Passi" && ultimoPassi) {
      valore.textContent = ultimoPassi.passi.toLocaleString("it-IT");
      if (nota) nota.textContent = "passi · " + giornoBreve(ultimoPassi.data) + " · dal telefono/Garmin";
      pittati += 1;
    }
    if (etichetta === "Macro" && !(al && al.mangiate != null) && nota) {
      nota.textContent = "non arrivato dal telefono";
    }
    if (etichetta === "Macro" && al && al.mangiate != null) {
      valore.textContent = String(Math.round(al.mangiate));
      if (nota) nota.textContent = "kcal · " + giornoBreve(al.data) +
        (al.proteine != null ? " · proteine " + numIt(al.proteine) + " g" : "") +
        (sch.macro && sch.macro.kcal != null ? " · target " + sch.macro.kcal : "");
      pittati += 1;
    }
    if (etichetta === "Sonno" && sch.sonno && sch.sonno.oreSonno != null) {
      valore.textContent = numIt(sch.sonno.oreSonno);
      if (nota) nota.textContent = "h · " + giornoBreve(sch.sonno.data) + " · dal telefono/Garmin";
      pittati += 1;
    }
  });
  /* Box riassuntivo in Salute e recupero (classi esistenti sr-box). */
  const righe = [];
  if (ultimoPassi) righe.push(["🚶 Passi", ultimoPassi.passi.toLocaleString("it-IT") + " · " + giornoBreve(ultimoPassi.data) +
    (sch.passi.length > 1 ? " · media " + Math.round(sch.passi.slice(-7).reduce((a, x) => a + x.passi, 0) / sch.passi.slice(-7).length).toLocaleString("it-IT") + "/gg (ultimi " + Math.min(7, sch.passi.length) + ")" : "")]);
  if (sch.sonno && (sch.sonno.oreSonno != null || sch.sonno.qualita != null)) righe.push(["😴 Sonno", [
    sch.sonno.oreSonno != null ? numIt(sch.sonno.oreSonno) + " h" : null,
    sch.sonno.qualita != null ? "qualità " + sch.sonno.qualita + "/5" : null,
    giornoBreve(sch.sonno.data)].filter(Boolean).join(" · ")]);
  if (sch.battitoRiposo) righe.push(["💗 Battito a riposo", sch.battitoRiposo.bpm + " bpm · " + giornoBreve(sch.battitoRiposo.data)]);
  if (sch.composizione) {
    const cp = sch.composizione, parti = [];
    if (cp.grassoPercentuale != null) parti.push("grasso " + numIt(cp.grassoPercentuale) + "%");
    if (cp.massaMagraKg != null) parti.push("massa magra " + numIt(cp.massaMagraKg) + " kg");
    if (cp.acquaKg != null) parti.push("acqua " + numIt(cp.acquaKg) + " kg");
    if (cp.massaOsseaKg != null) parti.push("osso " + numIt(cp.massaOsseaKg) + " kg");
    if (cp.bmrKcal != null) parti.push("BMR " + cp.bmrKcal + " kcal");
    if (parti.length) righe.push(["⚖️ Composizione Fitdays", parti.join(" · ") + " · " + giornoBreve(cp.data)]);
  }
  if (sch.pesate.length) { const u = sch.pesate[sch.pesate.length - 1]; righe.push(["⚖️ Peso", numIt(u.kg) + " kg · " + giornoBreve(u.data) + " · " + sch.pesate.length + " pesate dal telefono"]); }
  if (al) righe.push(["🍽 Alimentazione", [
    al.mangiate != null ? Math.round(al.mangiate) + " kcal" : null,
    al.carbo != null ? "carbo " + numIt(al.carbo) + " g" : null,
    al.proteine != null ? "proteine " + numIt(al.proteine) + " g" : null,
    al.grassi != null ? "grassi " + numIt(al.grassi) + " g" : null,
    sch.macro && sch.macro.kcal != null ? "target " + sch.macro.kcal + " kcal" : null,
    giornoBreve(al.data)].filter(Boolean).join(" · ")]);
  if (sch.integratori && sch.integratori.length) righe.push(["💊 Integratori", sch.integratori.map((x) => x.nome + (x.dose ? " " + x.dose : "")).join(" · ") +
    (sch.integratoriSpunte ? " · spunte " + giornoBreve(sch.integratoriSpunte.data) + ": " +
      sch.integratoriSpunte.voci.filter((v) => v.preso).length + "/" + sch.integratoriSpunte.voci.length + " presi" : "")]);
  if (sch.profilo) righe.push(["🧍 I miei dati", [sch.profilo.nome, sch.profilo.cognome, sch.profilo.eta != null ? sch.profilo.eta + " anni" : null,
    sch.profilo.altezza_cm != null ? sch.profilo.altezza_cm + " cm" : null, sch.profilo.obiettivo, sch.profilo.livello].filter(Boolean).join(" · ")]);
  if (sch.anamnesiTelefono && sch.anamnesiTelefono.risposte) righe.push(["📋 Anamnesi", Object.keys(sch.anamnesiTelefono.risposte).length +
    " risposte dal telefono · " + giornoBreve(sch.anamnesiTelefono.data) + " (dettaglio in Dati cliente › Anamnesi)"]);
  /* v2.25 — Reset / Bulk / Cut: la fase scelta sul telefono e le kcal/macro
   * copiate a mano da Journal, in sola lettura. Solo testo nella nota che
   * già c'è: nessuna grafica PC toccata. */
  const notaFase = doc.querySelector("[data-fase-alim-pc]");
  if (notaFase && (sch.faseAlimentazione || al)) {
    const pezzi = [];
    if (sch.faseAlimentazione) pezzi.push("Fase scelta dal telefono: " + sch.faseAlimentazione.nome +
      " (" + sch.faseAlimentazione.breve + ")" +
      (sch.faseAlimentazione.data ? " · dal " + giornoBreve(sch.faseAlimentazione.data) : ""));
    else pezzi.push("Nessuna fase ancora scelta dal telefono (Alimentazione › Fase)");
    if (al && al.mangiate != null) pezzi.push("ultime kcal a mano da Journal: " + Math.round(al.mangiate) + " kcal" +
      (al.proteine != null ? " · proteine " + numIt(al.proteine) + " g" : "") +
      (al.carbo != null ? " · carbo " + numIt(al.carbo) + " g" : "") +
      (al.grassi != null ? " · grassi " + numIt(al.grassi) + " g" : "") +
      " · " + giornoBreve(al.data));
    notaFase.textContent = pezzi.join(" — ") + ".";
    pittati += 1;
  }
  if (sch.faseAlimentazione) righe.push(["🔄 Fase", sch.faseAlimentazione.nome + " (" + sch.faseAlimentazione.breve + ")" +
    (sch.faseAlimentazione.data ? " · dal " + giornoBreve(sch.faseAlimentazione.data) : "")]);
  const ancora = doc.querySelector("[data-sr-telefono]");
  if (ancora && righe.length) {
    let box = doc.querySelector("[data-telefono-schermate]");
    if (!box) {
      box = doc.createElement("div");
      box.className = "sr-box";
      box.setAttribute("data-telefono-schermate", "1");
      const padre = ancora.closest ? ancora.closest(".sr-box") : null;
      if (padre && padre.parentNode) padre.parentNode.insertBefore(box, padre.nextSibling);
      else if (ancora.parentNode) ancora.parentNode.appendChild(box);
    }
    box.innerHTML = '<div class="sr-boxh"><b>Dal telefono · schermate collegate</b>' +
      '<span class="sr-legend">passi, sonno, peso, alimentazione, integratori: ultimi valori salvati</span></div>' +
      righe.map(([k, v]) => '<p class="sr-legend" style="margin:8px 0 0"><b>' + esc(k) + ":</b> " + esc(v) + "</p>").join("");
    pittati += righe.length;
  }
  /* v2.27 + passo 113 — Pagina Integratori: la tabella della foto 08 letta
   * dall'elenco e dalle spunte che il telefono salva in Alimentazione. Prima
   * qui si riempivano le due colonne «Cosa ho già / Cosa manca»; ora la tab
   * ha la forma della foto e la disegna un modulo solo, così i due lettori non
   * possono dare due numeri diversi. Sola lettura: si scrive dal telefono. */
  const paginaInt = doc.querySelector("#pag-integratori");
  const boxInt = paginaInt ? paginaInt.querySelector("#int-vivo") : null;
  if (paginaInt && boxInt) {
    const elencoInt = Array.isArray(sch.integratori) ? sch.integratori.filter((x) => x && x.nome) : [];
    renderIntegratori(doc, boxInt, {
      elenco: elencoInt,
      spunte: Array.isArray(sch.integratoriSpunteTutte) ? sch.integratoriSpunteTutte : [],
      quantiGiorni: 7
    });
    pittati += 1;
  }
  /* Passo 116 — Salute e recupero: le quattro card e il Registro recupero
   * della foto 03. Il logbook (per i giorni di riposo e le note delle sedute)
   * può arrivare dopo: al suo arrivo il blocco si ridipinge. */
  if (doc.querySelector("[data-sr-salute]")) {
    const seduteLogbook = () => {
      const w = doc.defaultView;
      const LB = w && w.BD_LB;
      return LB && Array.isArray(LB.sedute) && (LB.fonte || LB.sedute.length) ? LB.sedute : null;
    };
    try {
      pittaSaluteRecupero(doc, elenco || [], { sedute: seduteLogbook(), oggi: new Date() });
      pittati += 1;
      const w = doc.defaultView;
      if (w && typeof w.addEventListener === "function") {
        w.__BD_SALUTE_ELENCO = elenco || [];
        if (!w.__BD_SALUTE_AGGANCIATO) {
          w.__BD_SALUTE_AGGANCIATO = true;
          const rifai = () => {
            try { pittaSaluteRecupero(doc, w.__BD_SALUTE_ELENCO || [], { sedute: seduteLogbook(), oggi: new Date() }); } catch (e) { /* niente */ }
          };
          w.addEventListener("bd-sedute", rifai);
          w.addEventListener("bd-settimana", rifai);
        }
      }
    } catch (e) { /* il blocco resta com'è */ }
  }
  /* Passo 115 — Dati cliente: la Scheda anagrafica atleta (foto 02) legge il
   * profilo che il telefono salva in Altro › I miei dati. */
  if (doc.querySelector("[data-dc-anagrafica]")) {
    try {
      pittaSchedaAnagrafica(doc, sch.profilo || null);
      pittati += 1;
    } catch (e) { /* la scheda resta com'è */ }
  }
  /* Età/altezza del telefono alimentano BMR Overview e Reset/Bulk/Cut
   * (prima leggevano solo i campi PC e restavano «—»): il profilo unico
   * si aggiorna e la pagina si ridipinge con l'evento di sempre. */
  try {
    const w = doc.defaultView;
    if (w) aggiornaProfiloCalcoli(w, { profiloTelefono: sch.profilo || null });
  } catch (e) { /* i calcoli dichiarano i mancanti */ }
  /* Passo 114 — Dashboard: la tabella «Questionari di check-in» della foto 01
   * (già aggiunta in pagina; qui si riempie con i check-in veri letti). */
  const boxQk = doc.querySelector("[data-qk-checkin]");
  if (boxQk) {
    try {
      renderTabellaCheckin(doc, boxQk, elenco || []);
      pittati += 1;
    } catch (e) { /* la tabella resta com'è */ }
  }
  /* Dati cliente › Peso/LBM dal telefono/Fitdays: prima leggevano solo il
     registro manuale e restavano vecchi. Non scrive nel registro. */
  try {
    const dcPeso = doc.querySelector("[data-dc-peso]");
    const dcLbm = doc.querySelector("[data-dc-lbm]");
    const ultimaPesata = (sch.pesate || []).slice().sort((a, b) => String(a.data).localeCompare(String(b.data))).pop();
    /* Sola lettura, con fonte e data VISIBILI (non solo nel title):
     * scriverci sopra non reggeva e sembrava un campo vero. */
    const fontePeso = doc.querySelector("[data-dc-peso-fonte]");
    const fonteLbm = doc.querySelector("[data-dc-lbm-fonte]");
    if (dcPeso && ultimaPesata && Number.isFinite(Number(ultimaPesata.kg))) {
      dcPeso.textContent = String(Number(ultimaPesata.kg)).replace(".", ",");
      dcPeso.classList.remove("vuoto");
      const testoFonte = "sola lettura · dal telefono · " + giornoBreve(ultimaPesata.data);
      dcPeso.title = testoFonte;
      if (fontePeso) fontePeso.textContent = testoFonte;
    }
    if (dcLbm && sch.composizione && Number.isFinite(Number(sch.composizione.massaMagraKg))) {
      dcLbm.textContent = String(Number(sch.composizione.massaMagraKg)).replace(".", ",");
      dcLbm.classList.remove("vuoto");
      const testoFonte = "sola lettura · da " + (sch.composizione.fonte || "Fitdays") +
        (sch.composizione.data ? " · " + giornoBreve(sch.composizione.data) : "");
      dcLbm.title = testoFonte;
      if (fonteLbm) fonteLbm.textContent = testoFonte;
    }
  } catch (e) { /* i campi restano come sono */ }
  /* Dati cliente › Anelli deboli: le limitazioni salvate dal telefono
     (Altro › Limitazioni e dolori) arrivano qui, non restano nel backup. */
  const anelli = doc.querySelector("[data-anelli-deboli]");
  if (anelli && sch.limitazioni) {
    const lim = sch.limitazioni;
    const righeAnelli = righeAnelliDeboli(lim);
    anelli.classList.add("dc-anelli");
    /* Dolori un posto solo: questa lista sta in Salute, accanto a
     * «Patologie o infortuni», e alimenta le stesse carte. Niente
     * sottotitolo duplicato. */
    anelli.innerHTML = righeAnelli.length
      ? '<div class="dc-anelli-tit">Limitazioni e dolori dal telefono</div>' +
        righeAnelli.map((r, i) =>
          '<div class="dc-anelli-riga"><span class="dc-anelli-dot d' + (i % 3) + '"></span>' +
          "<b>" + esc(r.nome) + "</b><span>" + esc(r.tag) + "</span></div>").join("") +
        '<div class="dc-anelli-foot">Aggiornato dal telefono · ' + esc(giornoBreve(lim.data)) + "</div>"
      : '<div class="dc-anelli-tit">Limitazioni e dolori dal telefono</div>' +
        '<div class="dc-anelli-vuoto">Nessuna limitazione dal telefono</div>' +
        '<div class="dc-anelli-foot">Lista vuota salvata il ' + esc(giornoBreve(lim.data)) + ".</div>";
    pittati += 1;
  }
  /* Dati cliente › Anamnesi: telefono e PC uniti con la regola «vince il
   * più recente, con origine e data visibili» (quaderno-b). Prima le
   * risposte del telefono coprivano in silenzio le correzioni del PC, e
   * Piano alimentare/Patologie/Intolleranze/Farmaci/Descriviti non
   * arrivavano proprio. Lo stato PC lo pubblica app-v31 quando legge il
   * registro; se non è ancora arrivato, si mostra il telefono e app-v31
   * ridipinge appena il registro c'è. */
  try {
    const w = doc.defaultView;
    const statoPc = (w && w.BD_QUADERNO_PC) || {};
    const unite = risolviAnamnesi(statoPc, sch.anamnesiTelefono || null);
    pittati += mostraQuaderno(doc, unite);
  } catch (e) { /* le righe restano come sono */ }
  return { pittato: pittati > 0, quanti: pittati, schermate: sch };
}

export async function agganciaQuestionari(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;
  const riga = doc.querySelector("[data-sr-telefono]");
  if (!riga) return null;
  const sdk = o.sdk || win.firebase;
  const config = o.config || win.BD_B;

  /* L'utente non si eredita da fuori: `avvia` restituisce il valore letto al
   * momento del ritorno, che è ancora null. Si aspetta qui la sessione vera,
   * così la riga dice lo stato giusto (utente / anonimo / SDK assente). */
  let utente = o.utente || null;
  if (!puoLeggere(utente)) {
    /* Questo modulo si carica PRIMA di app-v31.js: al primo giro l'app "B" di
     * Firebase non esiste ancora e `auth` sarebbe null — cioè «nessun account»
     * anche con Alice loggata. Si aspetta che l'app compaia. */
    const cApp = await attendiApp(sdk, 20000);
    o.appTrovata = cApp;
    const app = appDiB(sdk);
    const auth = app && typeof app.auth === "function" ? app.auth() : null;
    const primo = await attendiSessione(auth, { entro: 15000 });
    utente = primo.utente || null;
    o.statoSessione = primo.stato;
  }

  /* Prima di ogni altra riga: con quale account sta leggendo questa pagina, e
   * con quale build. Senza questo, «anonimo» e «loggata» restano due ipotesi e
   * si va avanti a tentativi — è quello che è successo stanotte. */
  const rigaAccount = doc.querySelector("[data-sr-account]");
  const build = String((win.BD_B && win.BD_B.build) || "build non dichiarata");
  if (rigaAccount) {
    let chi;
    if (!utente) {
      const appOra = appDiB(sdk);
      const authOra = appOra && typeof appOra.auth === "function" ? appOra.auth() : null;
      const corrente = authOra && authOra.currentUser ? "utente presente ma non leggibile" : "currentUser vuoto";
      chi = o.appTrovata === false
        ? "nessuno (l'app Firebase della pagina non è accesa)"
        : "nessuno (" + (authOra ? corrente : "auth non disponibile") + ")";
    }
    else if (utente.isAnonymous) chi = "anonimo · uid " + String(utente.uid || "").slice(0, 8) + "… — per i tuoi dati serve Google";
    else chi = (utente.email || "senza email") + " · uid " + String(utente.uid || "").slice(0, 8) + "…";
    rigaAccount.textContent = "Account della pagina: " + chi + " · " + build;
  }

  let codice = "";
  try { codice = String(win.localStorage.getItem(CHIAVE_CODICE) || ""); } catch (e) { codice = ""; }
  if (!codice && !(utente && utente.uid)) {
    riga.textContent = "Check-in dal telefono: nessun codice salvato su questo PC — incollalo in Impostazioni › Dati dal telefono.";
    return { stato: "senza-codice" };
  }

  if (!puoLeggere(utente)) {
    if (!utente) {
      /* Nessun utente: la pagina non ha fatto partire l'accesso. Non è «anonima»:
       * è l'accesso che non c'è, e va detto così. */
      riga.textContent = "Check-in dal telefono: in questa pagina non risulta nessun account collegato (l'accesso non è partito). Ricarica con Ctrl+Shift+R; se resta così, dimmelo: guardo l'accesso, non il check-in.";
      return { stato: "senza-sessione" };
    }
    /* Sessione anonima: la causa vera di «non c'è niente». Si dice cosa fare,
     * non solo che manca qualcosa. */
    riga.textContent = "Sei in una sessione anonima: i check-in del telefono si leggono solo con il tuo account Google. Esci dal menu in alto a destra e rientra con Google. ";
    const esci = doc.createElement("button");
    esci.type = "button";
    esci.textContent = "Esci adesso";
    esci.setAttribute("style", "margin-left:8px;padding:4px 10px;border-radius:999px;border:1px solid var(--core);background:transparent;color:var(--core);font:600 11px/1 inherit;cursor:pointer");
    esci.addEventListener("click", () => {
      const funzione = win.BD_ESCI || (typeof globalThis !== "undefined" ? globalThis.BD_ESCI : null);
      if (typeof funzione !== "function") {
        riga.textContent = "Esci dal menu in alto a destra e rientra con Google: da qui non posso farlo.";
        return;
      }
      esci.disabled = true;
      esci.textContent = "Esco…";
      Promise.resolve().then(() => funzione()).catch(() => {
        riga.textContent = "Uscita non riuscita: esci dal menu in alto a destra e rientra con Google.";
      });
    });
    riga.appendChild(esci);
    const fraseAnon = doc.querySelector("[data-sr-ck-frase]");
    if (fraseAnon) fraseAnon.textContent = "Con una sessione anonima la pagina non legge né la zona B né il telefono.";
    return { stato: "serve-account" };
  }
  /* Passo 96: 40 giorni non bastano quando si inseriscono i mesi scorsi —
   * le date più vecchie restavano fuori. La lettura è una per pagina. */
  const esito = await leggiDalTelefono({ sdk, utente, codice, limite: 200, sessioneDecisa: true });
  const adesso = typeof o.adesso === "function" ? o.adesso : () => new Date();
  /* Passo 88 — questionario, storico e dopo mangiato si dipingono da TUTTI i
   * documenti letti, anche quando il check-in di oggi con i cinque segnali non
   * c'è: un giorno con il solo questionario (o la sola nutrizione) è un dato
   * vero e non deve sparire dalla pagina. */
  /* Audit Dashboard 23/12: anche con elenco vuoto la card questionario va
     dipinta, altrimenti resta sulla frase d'attesa del markup e sembra che
     il questionario non arrivi mai. */
  try { pittaFineBlocco(doc, (esito && esito.elenco) || []); } catch (e) { /* la pagina resta com'è */ }
  if (esito && Array.isArray(esito.elenco) && esito.elenco.length) {
    try { pittaStoricoCheckin(doc, esito.elenco); } catch (e) { /* la pagina resta com'è */ }
    try { pittaNutrizione(doc, esito.elenco); } catch (e) { /* la pagina resta com'è */ }
    try { pittaPesoTelefono(doc, esito.elenco, win); } catch (e) { /* la pagina resta com'è */ }
    try { pittaSchermateTelefono(doc, esito.elenco); } catch (e) { /* la pagina resta com'è */ }
    try { win.dispatchEvent(new win.CustomEvent("bd-schermate-telefono", { detail: { uid: esito.uid || null, elenco: esito.elenco || [] } })); } catch (e) { /* niente */ }
  }
  if (esito.stato === "letto") {
    riga.textContent = "Check-in dal telefono: letto · " + etichettaQuando(esito.checkin.quando, adesso());
    try { pittaDaCheckin(doc, esito.checkin, adesso()); } catch (e) { /* la pagina resta com'è */ }
  } else if (esito.stato === "vuoto" || esito.stato === "nessun-telefono") {
    riga.textContent = "Check-in dal telefono: nessun check-in da leggere — " + (esito.motivo || "il telefono non ha ancora inviato.");
  } else {
    riga.textContent = "Check-in dal telefono: lettura non riuscita — " + (esito.motivo || esito.metodo || "errore");
  }
  return esito;
}

/* Passo 91 — Monitor peso legge anche le pesate del telefono.
 *
 * Le pesate del telefono arrivano dallo stesso documento del giorno
 * (`checkins/{AAAA-MM-GG}`, `dettagli.peso`). Qui si uniscono a quelle della
 * scheda della coach: a parità di giorno vince quella del telefono, e la
 * pagina si ridipinge con il suo pittore (`BDPESO_PITTA`). Se non c'è nessuna
 * pesata, lo stato resta quello di prima e la pagina dice perché è vuota. */
function pesateTelefono(elenco) {
  const fuori = [];
  (elenco || []).forEach((d) => {
    const dato = (d && d.dato) || d || {};
    const p = leggiDettagli(dato).peso;
    if (!p) return;
    const kg = Number(p.kg);
    const data = String(p.data || dato.data || dato.giorno || (d && d.id) || "");
    if (!Number.isFinite(kg) || kg < 30 || kg > 250 || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return;
    fuori.push({ data, kg: Math.round(kg * 10) / 10, fonte: "telefono" });
  });
  return fuori;
}

export function pittaPesoTelefono(doc, elenco, finestra) {
  const win = finestra || (typeof window !== "undefined" ? window : null);
  const P = win && win.BDPesoB;
  if (!doc || !P || typeof P.leggiPeso !== "function") return { pittato: false };
  const telefono = pesateTelefono(elenco);
  const perData = {};
  (Array.isArray(P.PESATE_SCHEDA) ? P.PESATE_SCHEDA : []).forEach((x) => {
    if (x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.data))) perData[x.data] = x;
  });
  telefono.forEach((x) => { perData[x.data] = x; });
  const pesate = Object.keys(perData).sort().map((k) => perData[k]);
  const stato = P.leggiPeso({ pesate });
  /* Passo 108 — le pesate unite (telefono + scheda) restano a disposizione
   * delle altre pagine: l'Overview atleta conta la sua linea da qui, o
   * resterebbe alle cinque pesate della scheda. */
  try { win.BD_PESO_PESATE = pesate; } catch (e) { /* la pagina resta com'è */ }
  const profilo = win.__BDPESO_ULTIMO && win.__BDPESO_ULTIMO.profilo ? win.__BDPESO_ULTIMO.profilo : null;
  if (typeof win.BDPESO_PITTA === "function") win.BDPESO_PITTA(stato, profilo);
  return { pittato: true, telefono: telefono.length, pesate: pesate.length, stato: stato.stato };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_CHECKIN_PC = { avvia, agganciaQuestionari, pittaFineBlocco, pittaStoricoCheckin, pittaNutrizione, pittaPesoTelefono, pittaSchermateTelefono, leggiDalTelefono, pittaDaCheckin, dettagliDi, appDiB, pesateTelefono };
  if (document.querySelector("#st-telefono-campo")) avvia({ entro: 10000 }).catch(() => {});
  /* Le pagine «Questionari atleta» e «Salute e recupero» non hanno il campo del
   * codice, ma hanno la riga da riempire: si agganciano da sole, sempre. Prima
   * aspettavano la card di Impostazioni e restavano con la frase scritta a mano
   * («non ancora collegato») — la pagina che Alice vedeva vuota. */
  if (document.querySelector("[data-sr-telefono]") || document.querySelector("[data-ck-fine]")) {
    /* Un secondo giro dopo 8 s: se il primo è passato mentre l'accesso stava
     * ancora partendo, la riga si corregge da sola. */
    agganciaQuestionari({}).catch(() => {});
    setTimeout(() => { agganciaQuestionari({}).catch(() => {}); }, 8000);
  }
}
