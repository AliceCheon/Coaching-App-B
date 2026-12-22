/* Barbell Diva B — il PC pubblica la settimana e i numeri sul telefono (passo 64, cresciuto al 65).
 *
 * UNICO modulo del PC che scrive, e scrive in un posto solo:
 * `prescrizioniTelefono/{uid intero}` — un documento per accoppiamento, con dentro
 * la scheda, la settimana, l'elenco degli esercizi e (passo 65) il campo
 * `numeri` con i valori veri dell'atleta. Niente zona B (resta in sola lettura
 * dal PC), niente dati dell'app A.
 * tests/02 dichiara questa esenzione e tests/202/203 verificano che il modulo
 * non scriva da nessun'altra parte.
 *
 * Non tocca l'accesso: usa l'app "B" già accesa da app-v31.js e la sessione che
 * c'è (passo 63: nessun signIn, nessun signOut, nessuna setPersistence).
 *
 * I dati non si inventano: la scheda arriva da globalThis.BD_SETTIMANA, i
 * numeri da comune/numeri-telefono.js (null + motivo quando il dato manca).
 */

import { COLLEZIONE, documentoPrescrizione } from "../comune/prescrizione-giorno.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";
import { componiNumeri } from "../comune/numeri-telefono.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";
import { storicoCheckin, validaCodiceTelefono, schermateDaDocumenti } from "../comune/checkin-telefono.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";
import { leggiDalTelefono } from "./checkin-telefono-pc.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";
import { monta as montaAuto } from "./pubblica-auto.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";
/* Passo 79 — la diagnostica delle schede: legge i dati già in pagina e ricorda
 * (solo in memoria) ora e campi dell'ultima pubblicazione. Non scrive niente. */
import { montaDiagnostica, ricordaPubblicazione } from "./diagnostica-schede.js?v=b2.53-passo122b-fix-etichette-anagrafica-20261222";

const NOME_APP = "B";
const TASTO_PRONTO = "Pubblica sul telefono";
export const TIMEOUT_PUBBLICAZIONE = 15000;
export function conTimeout(promessa, ms, motivo) {
  let timer;
  return Promise.race([
    Promise.resolve(promessa),
    new Promise((_, rifiuta) => { timer = setTimeout(() => rifiuta(new Error(motivo || "tempo scaduto")), ms || TIMEOUT_PUBBLICAZIONE); })
  ]).finally(() => clearTimeout(timer));
}

export function canonicoSettimaneFatte(v) {
  const o = v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const out = {};
  const numeri = (x) => {
    if (Array.isArray(x)) return x.flatMap(numeri);
    if (x && typeof x === "object") return Object.keys(x).sort((a,b)=>Number(a)-Number(b)).flatMap((k)=>numeri(x[k]));
    if (typeof x === "string") return x.split(/[^0-9]+/).filter(Boolean).map(Number);
    return [Number(x)];
  };
  Object.keys(o).sort((a,b)=>String(a).trim().toUpperCase().localeCompare(String(b).trim().toUpperCase())).forEach((k) => {
    const codice = String(k).trim().toUpperCase();
    if (!/^[A-D]$/.test(codice)) return;
    const settimane = numeri(o[k]).filter((n) => Number.isInteger(n) && n >= 1 && n <= 52).sort((a,b)=>a-b);
    if (settimane.length) out[codice] = [...new Set([...(out[codice] || []), ...settimane])].sort((a,b)=>a-b);
  });
  return out;
}
export function verificaDocumentoCloud(cloud, doc) {
  if (!cloud) return { ok: false, motivo: "documento assente nella verifica cloud" };
  if ((cloud.scheda || null) !== (doc.scheda || null)) return { ok: false, motivo: "scheda cloud diversa" };
  const a = canonicoSettimaneFatte(cloud.numeri && cloud.numeri.allenamento && cloud.numeri.allenamento.settimaneFatte);
  const b = canonicoSettimaneFatte(doc.numeri && doc.numeri.allenamento && doc.numeri.allenamento.settimaneFatte);
  if (JSON.stringify(a) !== JSON.stringify(b)) return { ok: false, motivo: "progresso cloud diverso", cloud: a, atteso: b };
  const buildCloud = cloud.diagnostica && cloud.diagnostica.buildPc;
  const buildDoc = doc.diagnostica && doc.diagnostica.buildPc;
  if (buildDoc && buildCloud !== buildDoc) return { ok: false, motivo: "build PC cloud diversa" };
  return { ok: true, settimaneFatte: a };
}

export function appDiB(sdk) {
  const apps = (sdk && sdk.apps) || [];
  return apps.filter((a) => a && a.name === NOME_APP)[0] || null;
}

export function testoErrore(e) {
  return (e && (e.message || e.code)) || "errore sconosciuto";
}

/* Cosa serve per pubblicare, letto dalla pagina: { scheda, settimana, esercizi }.
 * Se manca qualcosa si dice quale, invece di scrivere un documento vuoto. */
export function datiPronti(dati, codice, uidGoogle) {
  const d = dati || {};
  const c = String(codice || "").trim();
  /* Fase 1: senza un codice valido non si pubblica niente, e si dice perché. */
  const controllo = validaCodiceTelefono(c);
  const google = String(uidGoogle || "").trim();
  if (!controllo.ok && google.length < 20) return { ok: false, motivo: controllo.motivo };
  /* Passo 65b — senza una scheda attiva si pubblicano lo stesso i NUMERI
   * (peso, check-in, sedute): la Dashboard del telefono non deve restare
   * d'esempio solo perché il programma comincia fra due settimane. */
  if (!d.scheda) return { ok: true, senzaScheda: true, motivo: "nessuna scheda attiva: pubblico solo i numeri" };
  if (!Array.isArray(d.esercizi) || !d.esercizi.length) {
    return { ok: true, senzaScheda: true, motivo: "la scheda non ha esercizi: pubblico solo i numeri" };
  }
  return { ok: true };
}

/* Gli ultimi check-in del telefono, letti senza toccare l'accesso. La stessa
 * lettura di prima porta già i documenti: da lì nasce la storia (passo 70).
 * Se non si legge (sessione anonima, rete giù, nessun check-in) si prosegue lo
 * stesso: il campo recupero resterà null con il suo motivo. */
async function checkinDalTelefono(sdk, app, codice) {
  try {
    const auth = app && typeof app.auth === "function" ? app.auth() : null;
    const utente = auth && auth.currentUser ? auth.currentUser : null;
    /* v2.21: 200 documenti come Salute/Questionari, così passi, pesate e
     * schermate vecchie non restano fuori dalla ripubblicazione. */
    const esito = await leggiDalTelefono({ sdk, utente, codice, limite: 200, sessioneDecisa: true });
    if (!esito || (esito.stato !== "letto" && esito.stato !== "vuoto")) return { checkin: null, storico: [], uidTelefono: null, schermate: null };
    return {
      checkin: esito.checkin || null,
      storico: storicoCheckin(esito.elenco || [], 14),
      uidTelefono: esito.uid || null,
      /* Passi, sonno, peso, alimentazione/macro, integratori, profilo e
       * anamnesi salvati dal telefono: rientrano nei numeri pubblicati. */
      schermate: schermateDaDocumenti(esito.elenco || [])
    };
  } catch (e) {
    return { checkin: null, storico: [], uidTelefono: null, schermate: null };
  }
}

/* La scrittura. `set(doc)` completo sullo stesso documento: ripubblicare
 * corregge e purga campi annidati vecchi, non ne crea una seconda. */
export async function pubblicaSettimana(opz) {
  const o = opz || {};
  const codice = String(o.codice || "").trim();
  const sdk = o.sdk || (o.finestra && o.finestra.firebase) || (typeof window !== "undefined" ? window.firebase : null) || globalThis.firebase;
  const app = appDiB(sdk);
  if (!app || typeof app.firestore !== "function") return { ok: false, motivo: "l'app del PC non è ancora accesa: ricarica la pagina" };
  let uidCorrente = String(o.uid || "").trim();
  try { if (!uidCorrente) uidCorrente = String(app.auth().currentUser?.uid || "").trim(); } catch (e) {}
  if (!uidCorrente) return { ok: false, motivo: "account Google del PC non ancora pronto" };
  const pronto = datiPronti(o.dati, codice, uidCorrente);
  if (!pronto.ok) return { ok: false, motivo: pronto.motivo };
  let db = null;
  try {
    db = o.db || app.firestore();
  } catch (e) {
    return { ok: false, motivo: "cloud non raggiungibile: " + testoErrore(e) };
  }

  const d = o.dati || {};
  const conScheda = Boolean(d.scheda) && Array.isArray(d.esercizi) && d.esercizi.length > 0;
  const doc = conScheda ? documentoPrescrizione({
    scheda: d.scheda,
    settimana: d.settimana,
    esercizi: d.esercizi,
    /* Passo 78 — tutte le schede della settimana: arrivano da BD_SETTIMANA,
     * già composte dalla pagina Programma. Se non ci sono, il campo non
     * compare e il telefono resta come prima. */
    schede: d.schede,
    programma: d.programma || null,
    messaggioAtleta: d.messaggioAtleta || "",
    uid: uidCorrente
  }) : { uid: uidCorrente, scheda: null, settimana: null, esercizi: [], schede: {}, programma: d.programma || null, messaggioAtleta: String(d.messaggioAtleta || "").trim().slice(0, 1000) };
  /* Fase 2 — con merge:true i campi vecchi resterebbero nel documento:
   * una scheda tolta o ridotta continuerebbe a vedersi sul telefono.
   * I campi della scheda si riscrivono sempre, anche vuoti. */
  if (conScheda && !doc.schede) doc.schede = {};
  const campo = sdk && sdk.firestore && sdk.firestore.FieldValue;
  doc.aggiornato = campo && typeof campo.serverTimestamp === "function" ? campo.serverTimestamp() : new Date();

  /* Passo 65 — i numeri veri. L'ultimo check-in e la sua storia si leggono qui
   * (sola lettura); tutto il resto lo passa la pagina. Quello che non c'è
   * resta null, con il motivo. */
  let checkin = o.checkin || null;
  let storico = Array.isArray(o.storicoCheckin) ? o.storicoCheckin : [];
  let uidTelefono = null;
  let schermate = o.schermate || null;
  /* v2.21: si legge dal telefono anche senza codice incollato (account
   * Google = stesso uid) e anche se il check-in è già passato da fuori:
   * le schermate collegate devono rientrare nei numeri comunque. */
  if (!o.numeriPronti && (codice || uidCorrente)) {
    const letto = await conTimeout(checkinDalTelefono(sdk, app, codice || uidCorrente), o.timeoutMs, "lettura check-in troppo lenta").catch(() => ({ checkin: null, storico: [], uidTelefono: null, schermate: null }));
    if (!checkin) checkin = letto.checkin;
    uidTelefono = letto.uidTelefono;
    if (!storico.length) storico = letto.storico;
    if (!schermate) schermate = letto.schermate;
  }
  /* Destinazione: sempre il documento col codice lungo. Se sul PC c'è ancora
   * il vecchio codice di 8 caratteri ma lo uid si risolve dai check-in, si
   * pubblica già sul lungo e si dichiara la migrazione; il vecchio documento
   * non viene più aggiornato e si cancella a mano dopo la verifica sul
   * telefono. Se lo uid non si risolve, ripiego temporaneo sul vecchio
   * documento, dichiarato: mai doppia pubblicazione. */
  const uidGooglePc = uidCorrente;
  const destinazione = codice.length >= 20 ? codice : (uidTelefono || uidGooglePc || codice);
  const destinazioniGoogle = [...new Set([codice.length >= 20 ? codice : uidTelefono, uidGooglePc].filter((x) => x && x.length >= 20))];
  const migrazione = destinazione !== codice
    ? { daVecchioCodice: true, codiceLungo: destinazione }
    : (codice.length === 8 ? { daVecchioCodice: false, avviso: "vecchio codice: incolla il codice lungo dal telefono per completare la migrazione" } : null);
  const adesso = typeof o.adesso === "function" ? o.adesso() : (o.adesso || new Date());
  doc.numeri = o.numeriPronti || componiNumeri({
    oggi: adesso,
    aggiornato: adesso,
    atleta: o.atleta || d.atleta || null,
    checkin: checkin,
    storicoCheckin: storico,
    pesate: o.pesate || d.pesate || [],
    passi: o.passi || d.passi || [],
    sedute: o.sedute || d.sedute || [],
    /* Passo 70 — la settimana pubblicata: la pagina la porta in BD_SETTIMANA. */
    scheda: d.scheda,
    settimana: d.settimana,
    settimane: d.settimane,
    programma: d.programma || null,
    programmi: d.programmi || o.programmi || [],
    ciclo: o.ciclo || d.ciclo || null,
    macro: o.macro || d.macro || null,
    alimentazione: o.alimentazione || d.alimentazione || null,
    schermate: schermate
  });

  const tipiDestinazioni = destinazioniGoogle.map((dest) => dest === uidGooglePc ? "google" : "codice");
  doc.diagnostica = {
    schema: 214,
    buildPc: String(o.build || (typeof window !== "undefined" && window.BD_B && window.BD_B.build) || globalThis.BD_B?.build || "build-pc-non-dichiarata"),
    pubblicatoIlClient: adesso instanceof Date ? adesso.toISOString() : new Date(adesso).toISOString(),
    scheda: doc.scheda || null,
    settimana: doc.settimana || null,
    programma: doc.programma && doc.programma.nome ? doc.programma.nome : null,
    settimaneFatte: canonicoSettimaneFatte(doc.numeri && doc.numeri.allenamento && doc.numeri.allenamento.settimaneFatte),
    diagnosticaProgresso: doc.numeri && doc.numeri.allenamento ? doc.numeri.allenamento.diagnosticaProgresso || null : null,
    destinazioni: tipiDestinazioni.length ? tipiDestinazioni : ["codice"]
  };
  /* Passo 76 — il pubblicatore automatico chiede prima i numeri senza
   * scrivere (`soloNumeri`) per confrontarli con quelli di prima; se sono
   * cambiati li ripassa qui (`numeriPronti`) e si scrive una volta sola. */
  /* Fase 2 — il contenuto completo da confrontare prima di scrivere:
   * numeri E scheda/settimana/esercizi/schede. Prima l'impronta guardava
   * solo i numeri: una scheda cambiata con numeri uguali non partiva,
   * e la card diceva comunque «aggiornato». */
  const contenuto = {
    numeri: doc.numeri,
    scheda: doc.scheda || null,
    settimana: doc.settimana || null,
    esercizi: doc.esercizi || [],
    schede: doc.schede || {},
    programma: doc.programma || null,
    /* Anche il messaggio entra nell'impronta: cambiarlo sul PC deve
     * far partire la pubblicazione automatica da solo. */
    messaggioAtleta: doc.messaggioAtleta || "",
    diagnostica: { schema: doc.diagnostica.schema, buildPc: doc.diagnostica.buildPc, destinazioni: doc.diagnostica.destinazioni }
  };
  /* I numeri si lasciano in pagina SEMPRE, anche quando il pubblicatore
   * automatico li chiede solo per confrontarli (`soloNumeri`): senza questo,
   * a ogni avvio in cui nulla era cambiato la Diva restava senza check-in né
   * sedute e parlava solo di dati mancanti. Nessuna lettura nuova. */
  try {
    if (typeof window !== "undefined" && doc && doc.numeri) {
      window.BD_NUMERI = doc.numeri;
      window.dispatchEvent(new CustomEvent("bd-numeri"));
    }
  } catch (_) { /* niente: la pubblicazione non dipende dalla Diva */ }
  if (o.soloNumeri) {
    return { ok: true, numeri: doc.numeri, contenuto, percorso: COLLEZIONE + "/" + destinazione, destinazioniGoogle, migrazione, soloNumeri: true };
  }

  try {
    const destinazioniScrittura = destinazioniGoogle.length ? destinazioniGoogle : [destinazione].filter(Boolean);
    if (!destinazioniScrittura.length) throw new Error("nessuna destinazione telefono/Google");
    /* v2.12: Google prima e TUTTE le destinazioni tentate. Prima il vecchio
       codice veniva scritto/verificato per primo: un mismatch lì lanciava
       l'errore e il documento Google, quello letto dal telefono, non veniva
       mai raggiunto. La verifica è canonica: Firestore non garantisce
       l'ordine delle chiavi di una mappa. */
    const ordinate = destinazioniScrittura.slice().sort((a,b) => (a === uidGooglePc ? -1 : 0) - (b === uidGooglePc ? -1 : 0));
    const esitiDestinazioni = [];
    for (const dest of ordinate) {
      const tipo = dest === uidGooglePc ? "google" : "codice";
      try {
        const rif = db.collection(COLLEZIONE).doc(dest);
        /* v2.13: sovrascrittura completa, niente merge. Con merge:true Firestore
           conserva chiavi annidate vecchie (settimaneFatte storiche): la
           verifica leggeva progresso diverso e il telefono celle implausibili,
           anche se diagnostica A/B/C era giusta. Il documento è solo del PC. */
        await conTimeout(rif.set(doc), o.timeoutMs, "scrittura sul cloud troppo lenta");
        let verifica = { ok: true };
        if (rif && typeof rif.get === "function") {
          let snap;
          try { snap = await conTimeout(rif.get({ source: "server" }), o.timeoutMs, "verifica cloud troppo lenta"); }
          catch (e) { snap = await conTimeout(rif.get(), o.timeoutMs, "verifica cloud troppo lenta"); }
          verifica = verificaDocumentoCloud(snap && typeof snap.data === "function" ? snap.data() : null, doc);
        }
        esitiDestinazioni.push({ tipo, ok: verifica.ok, motivo: verifica.ok ? "" : verifica.motivo });
      } catch (e) {
        esitiDestinazioni.push({ tipo, ok: false, motivo: testoErrore(e) });
      }
    }
    const googleOk = esitiDestinazioni.some((x) => x.tipo === "google" && x.ok);
    const qualcunaOk = esitiDestinazioni.some((x) => x.ok);
    if (!googleOk && !qualcunaOk) {
      throw new Error("verifica cloud non allineata (" + esitiDestinazioni.map((x)=>x.tipo+": "+x.motivo).join("; ") + "): riprovo da solo");
    }
    doc.diagnostica.destinazioniVerificate = esitiDestinazioni.filter((x)=>x.ok).map((x)=>x.tipo);
    doc.diagnostica.destinazioniNonVerificate = esitiDestinazioni.filter((x)=>!x.ok).map((x)=>x.tipo+": "+x.motivo);
    o._esitiDestinazioni = esitiDestinazioni;
    /* Migrazione riuscita: il PC ricorda il codice lungo, così le prossime
     * pubblicazioni vanno dirette lì senza risolvere di nuovo. */
    if (migrazione && migrazione.daVecchioCodice) {
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem("bd-b.v1.codiceTelefono", destinazione);
        }
      } catch (e) { /* la pubblicazione è riuscita lo stesso */ }
    }
    /* Passo 79 — cosa è appena arrivato al telefono, per il riquadro di
     * diagnostica: solo memoria, nessuna seconda scrittura. */
    try { ricordaPubblicazione(doc, adesso, o._esitiDestinazioni || []); } catch (e) { /* la card resta com'è */ }
  } catch (e) {
    return { ok: false, motivo: "pubblicazione non riuscita: " + testoErrore(e) };
  }
  return { ok: true, documento: doc, numeri: doc.numeri, contenuto, pubblicatoIl: adesso, percorso: COLLEZIONE + "/" + destinazione, destinazioniGoogle, esitiDestinazioni: o._esitiDestinazioni || [], diagnostica: doc.diagnostica, migrazione };
}

/* Quanti numeri sono arrivati davvero: serve alla riga sotto il tasto. */
export function riepilogoNumeri(numeri) {
  const n = numeri || {};
  const tutti = ["atleta", "recupero", "peso", "passi", "allenamento", "progresso", "ciclo", "macro", "alimentazione"];
  const pieni = tutti.filter((k) => !!n[k]);
  const vuoti = tutti.filter((k) => !n[k]);
  return { pieni: pieni, vuoti: vuoti };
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
  /* Passo 79c — due righe separate: la prima dice com'è messa la scheda (e si
   * riscrive da sola a ogni aggiornamento), la seconda dice **cosa è successo
   * all'ultima pubblicazione**. Prima erano la stessa riga, e l'aggiornamento
   * automatico cancellava il risultato un istante dopo: Alice vedeva sempre
   * «Pronto: scheda A…» e mai «Pubblicata…». */
  const esitoRiga = doc.querySelector("#st-prescrivi-esito");
  const dati = () => (o.dati ? o.dati() : win.BD_SETTIMANA) || null;
  const codice = () => {
    try { return String(win.localStorage.getItem("bd-b.v1.codiceTelefono") || ""); } catch (e) { return ""; }
  };

  function scriviEsito(testo, esito) {
    if (!esitoRiga) return;
    esitoRiga.textContent = testo || "";
    esitoRiga.hidden = !testo;
    esitoRiga.setAttribute("data-esito", esito || "ok");
  }

  function scriviNota(testo, esito) {
    if (!nota) return;
    nota.textContent = testo;
    nota.setAttribute("data-esito", esito || "ok");
  }

  function aggiorna() {
    const d = dati();
    const pronto = datiPronti(d, codice(), o.uid || (o.sdk || win.firebase)?.app?.("B")?.auth?.().currentUser?.uid);
    if (!pronto.ok) {
      tasto.setAttribute("disabled", "");
      tasto.textContent = TASTO_PRONTO;
      scriviNota("Tasto spento: " + pronto.motivo + ".", "avviso");
      return pronto;
    }
    tasto.removeAttribute("disabled");
    tasto.textContent = pubblicato || (auto && auto.stato && auto.stato().esito === "ok") ? "Ripubblica ora" : TASTO_PRONTO;
    /* Passo 65b — senza scheda si pubblicano i soli numeri: la nota non deve
       leggere d.scheda o d.esercizi come se ci fossero sempre. */
    if (pronto.senzaScheda) {
      scriviNota("Pronto: nessuna scheda attiva, pubblico solo i numeri (check-in, peso, sedute).", "avviso");
    } else {
      scriviNota("Dati pronti: scheda " + d.scheda + " · settimana " + d.settimana + " · " + d.esercizi.length + " esercizi.", "ok");
    }
    return pronto;
  }

  /* Passo 76 — il pubblicatore automatico; il tasto resta per forzare. */
  let auto = null;
  let pubblicato = false;

  tasto.addEventListener("click", async () => {
    const d = dati();
    const pronto = aggiorna();
    if (!pronto.ok) return;
    tasto.setAttribute("disabled", "");
    tasto.textContent = "Pubblico…";
    scriviEsito("Pubblico sul telefono…", "attesa");
    let esito;
    try {
      esito = await conTimeout(pubblicaSettimana({
      sdk: o.sdk || win.firebase,
      codice: codice(),
      dati: d,
      uid: o.uid,
      db: o.db,
      atleta: o.atleta,
      sedute: (d && d.sedute) || o.sedute,
      pesate: o.pesate,
      passi: o.passi,
      ciclo: o.ciclo,
      macro: o.macro,
      alimentazione: o.alimentazione,
      finestra: win,
      build: win.BD_B && win.BD_B.build
      }), o.timeoutMs, "pubblicazione troppo lenta");
    } catch (e) {
      esito = { ok: false, motivo: testoErrore(e) };
    }
    try {
    if (esito.ok) {
      const r = riepilogoNumeri(esito.numeri);
      const testata = pronto.senzaScheda
        ? "Pubblicati i numeri (nessuna scheda attiva)"
        : "Pubblicata: scheda " + d.scheda + " · settimana " + d.settimana + " · " + d.esercizi.length + " esercizi";
      /* Passo 79b — dopo aver scritto, si RILEGGE il documento: la riga deve
       * dire cosa c'è davvero nel cloud, non cosa avrebbe dovuto esserci. */
      let riletto = "";
      try {
        const db2 = o.db || (o.sdk || win.firebase).app("B").firestore();
        const snap = await conTimeout(db2.collection(COLLEZIONE).doc(esito.migrazione && esito.migrazione.codiceLungo ? esito.migrazione.codiceLungo : (codice().length >= 20 ? codice() : (o.uid || (o.sdk || win.firebase)?.app?.("B")?.auth?.().currentUser?.uid || codice()))).get(), o.timeoutMs, "rilettura cloud troppo lenta");
        const datiCloud = snap && snap.data ? snap.data() : null;
        if (datiCloud) {
          const chiavi = Object.keys(datiCloud).filter((k) => k !== "aggiornato").sort();
          const codiciSchede = datiCloud.schede && typeof datiCloud.schede === "object"
            ? Object.keys(datiCloud.schede).sort().join(", ")
            : "nessuna";
          /* L'esito deve permettere la verifica vera: su quale documento
           * (lungo o vecchio corto, senza scrivere il codice), con quale
           * programma/scheda/settimana e con quale data. Senza queste tre
           * cose «Pubblicata» non distingue una scrittura sul documento
           * giusto da una sul documento sbagliato. */
          const dest = esito.migrazione && esito.migrazione.codiceLungo ? esito.migrazione.codiceLungo : (codice().length >= 20 ? codice() : (o.uid || (o.sdk || win.firebase)?.app?.("B")?.auth?.().currentUser?.uid || codice()));
          const qualeDoc = String(dest || "").length >= 20 ? "documento col codice lungo" : "vecchio documento col codice corto";
          const agg = datiCloud.aggiornato;
          const istante = agg && typeof agg.toDate === "function" ? agg.toDate()
            : agg && typeof agg.seconds === "number" ? new Date(agg.seconds * 1000)
            : agg ? new Date(agg) : null;
          const quando = istante && !isNaN(istante.getTime())
            ? istante.toLocaleDateString("it-IT") + " alle " + istante.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })
            : "data non registrata";
          const prog = datiCloud.programma && datiCloud.programma.nome ? datiCloud.programma.nome : "programma non registrato";
          riletto = " Nel cloud (" + qualeDoc + ", " + quando + "): programma «" + prog + "» · scheda " +
            (datiCloud.scheda || "—") + " · settimana " + (datiCloud.settimana || "—") +
            " · campi " + chiavi.join(", ") + " · schede: " + codiciSchede + ".";
        } else {
          riletto = " Nel cloud non c'è il documento.";
        }
      } catch (e) {
        riletto = " Rilettura non riuscita: " + testoErrore(e) + ".";
      }
      scriviEsito(testata + ". Numeri arrivati: " + (r.pieni.length ? r.pieni.join(", ") : "nessuno") +
        (r.vuoti.length ? " · vuoti: " + r.vuoti.join(", ") : "") + "." + riletto +
        (esito.migrazione && esito.migrazione.daVecchioCodice
          ? " Migrazione fatta: ora il PC usa il codice lungo. Verifica sul telefono, poi il vecchio documento si può cancellare dalla console."
          : (esito.migrazione && esito.migrazione.avviso ? " Nota: " + esito.migrazione.avviso + "." : "")), "ok");
      if (auto && typeof auto.segnata === "function") auto.segnata(esito.contenuto || esito.numeri, [codice(), o.uid || (o.sdk || win.firebase)?.app?.("B")?.auth?.().currentUser?.uid].filter(Boolean));
      pubblicato = true;
      tasto.textContent = "Ripubblica ora";
    } else {
      scriviEsito("Non pubblicata: " + esito.motivo, "errore");
      tasto.textContent = TASTO_PRONTO;
    }
    } finally {
      aggiorna();
      tasto.removeAttribute("disabled");
      if (pubblicato) tasto.textContent = "Ripubblica ora";
    }
  });

  /* La pagina Programma aggiorna BD_SETTIMANA a ogni lettura: la card si
   * riallinea da sola, senza che nessuno debba ricaricare. */
  /* Passo 76 — da qui in poi la pagina pubblica da sola: sessione, eventi e
   * debounce stanno in desktop/pubblica-auto.js; la scrittura è la stessa. */
  try {
    auto = montaAuto({
      documento: doc,
      finestra: win,
      sdk: o.sdk || win.firebase,
      pubblica: (opzioni) => pubblicaSettimana(Object.assign({}, opzioni, { sdk: o.sdk || win.firebase, finestra: win, db: o.db, build: win.BD_B && win.BD_B.build })),
      pronto: (d, c, uid) => {
        if (!d || !d.programma || !Array.isArray(d.sedute)) return { ok: false, motivo: "aspetto programma e sedute dal cloud" };
        return datiPronti(d, c, uid || o.uid);
      },
      dati: dati,
      codice: codice,
      tasto: tasto,
      onStato: (s) => {
        if (s && s.esito === "ok" && esitoRiga && /^Non pubblicata:/.test(esitoRiga.textContent || "")) {
          scriviEsito("Pubblicazione automatica verificata: il vecchio errore manuale non vale più.", "ok");
          pubblicato = true;
        }
      }
    });
  } catch (e) { auto = null; }

  win.addEventListener("bd-settimana", aggiorna);
  const attesa = setInterval(() => {
    if (((win.BD_SETTIMANA || {}).esercizi || []).length) { clearInterval(attesa); aggiorna(); }
  }, 400);
  setTimeout(() => clearInterval(attesa), 20000);
  aggiorna();
  /* Passo 79 — il riquadro «Diagnostica schede» dentro questa card. */
  try { montaDiagnostica({ documento: doc, finestra: win }); } catch (e) { /* la card resta com'è */ }
  return { aggiorna, auto };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_PRESCRIVI = { monta, pubblicaSettimana, datiPronti, riepilogoNumeri };
  if (document.querySelector("#st-prescrivi")) monta({});
}
