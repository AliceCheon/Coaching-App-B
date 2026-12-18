/* Barbell Diva B — passo 68: la card «Storico da Barbell Diva A» in Impostazioni.
 *
 * Cosa fa e cosa NON fa:
 *   - legge il file di backup di A con FileReader, in pagina: nessun upload,
 *     niente esce dal dispositivo finché non premi un tasto;
 *   - la prova a vuoto la calcola comune/importa-storico-a.js, che è puro;
 *   - scrive SOLO le sedute con id `a-…`, una alla volta, passando da
 *     comune/scritture-b.js (copiaSeduta / eliminaSeduta). Questo modulo non
 *     contiene nessun verbo di scrittura Firestore: niente `.set`, niente
 *     `.delete`, niente `.add` (guardie 02 e 47);
 *   - non tocca l'accesso: aspetta il PRIMO onAuthStateChanged con
 *     desktop/lettura-sicura.js (passo 63) e non parte se l'account non è vero.
 *
 * Perimetro: `bdB_atleti/{uid}/sedute` e nient'altro. Nessuna scrittura su
 * programmi, schede, check-in, prescrizioniTelefono.
 */

import {
  provaAVuoto,
  importaSedute,
  annullaImport,
  pacchettoSedute,
  idImportati
} from "../comune/importa-storico-a.js";
import { copiaSeduta, eliminaSeduta, leggiZonaB } from "../comune/scritture-b.js";
import { SOTTO_B } from "../comune/modello-dati.js";
import { scaricaTesto } from "../comune/impostazioni-b.js";
import { attendiSessione, puoLeggere, descriviUtente, messaggioSessione, testoErrore } from "./lettura-sicura.js";

const NOME_APP = "B";

export function appDiB(sdk) {
  const apps = (sdk && sdk.apps) || [];
  return apps.filter((a) => a && a.name === NOME_APP)[0] || null;
}

/* La colla della card. `opz` serve alle prove: si può passare un documento
 * finto, un'app finta, un lettore di file finto. In pagina si chiama da sola. */
export function monta(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!doc || !win) return null;
  const campo = doc.querySelector("#st-a-file");
  if (!campo) return null;

  const app = () => (typeof o.app === "function" ? o.app() : o.app) || appDiB(o.sdk || win.firebase);
  const db = () => {
    if (o.db) return o.db;
    const a = app();
    if (!a || typeof a.firestore !== "function") return null;
    try { return a.firestore(); } catch (e) { return null; }
  };
  const utente = () => {
    const a = app();
    const auth = a && typeof a.auth === "function" ? a.auth() : null;
    return auth && auth.currentUser ? auth.currentUser : null;
  };

  const pezzo = (id) => doc.querySelector("#" + id);
  const account = pezzo("st-a-account");
  const nota = pezzo("st-a-nota");
  const provaBox = pezzo("st-a-prova");
  const nFile = pezzo("st-a-file-n");
  const nDup = pezzo("st-a-dup");
  const nPres = pezzo("st-a-pres");
  const nDaImp = pezzo("st-a-daimp");
  const nDate = pezzo("st-a-date");
  const contatore = pezzo("st-a-contatore");
  const notaImport = pezzo("st-a-nota-import");
  const tastoImporta = pezzo("st-a-importa");
  const tastoEsporta = pezzo("st-a-esporta");
  const tastoAnnulla = pezzo("st-a-annulla");

  const stato = { prova: null, file: null, seduteB: null, sessione: null, confermaImporta: false, confermaAnnulla: false };

  /* Dopo import/annulla le sedute in cloud sono cambiate: aggiorna la
   * memoria usata dalla pubblicazione e avvisa l'autopubblicatore, così il
   * progresso arriva al telefono senza ricaricare il PC né Ripubblica ora. */
  function segnalaSeduteCambiate(sedute) {
    try {
      if (win.BD_SETTIMANA && Array.isArray(sedute)) {
        win.BD_SETTIMANA.sedute = sedute.map((voce) => {
          const dati = voce && voce.dati && typeof voce.dati === "object" ? voce.dati : voce;
          return dati && dati.session && typeof dati.session === "object" ? dati.session : dati;
        }).filter(Boolean);
      }
      const Evento = win.CustomEvent || win.Event;
      if (Evento) win.dispatchEvent(new Evento("bd-sedute"));
      if (typeof win.BD_RICARICA === "function") {
        const esito = win.BD_RICARICA("import storico A");
        if (esito && typeof esito.then === "function") esito.then(() => { if (Evento) win.dispatchEvent(new Evento("bd-sedute")); }).catch(() => {});
      }
    } catch (e) { /* l'import è riuscito: la prossima apertura riallinea */ }
  }

  function scrivi(el, valore) {
    if (el) el.textContent = valore == null ? "" : String(valore);
  }
  function nota1(testo, esito) {
    if (!nota) return;
    nota.textContent = testo;
    nota.setAttribute("data-esito", esito || "ok");
  }
  function nota2(testo, esito) {
    if (!notaImport) return;
    notaImport.textContent = testo;
    notaImport.hidden = !testo;
    notaImport.setAttribute("data-esito", esito || "ok");
  }
  function spegni(el, spento) {
    if (!el) return;
    if (spento) el.setAttribute("disabled", "");
    else el.removeAttribute("disabled");
  }

  /* Le sedute che B ha adesso. Si legge solo con un account vero: la guardia
   * del passo 63 sta qui, non nella buona volontà della pagina. */
  async function seduteDiB() {
    const u = utente();
    if (!puoLeggere(u)) {
      return { ok: false, sedute: [], motivo: "la sessione non è un account vero: non leggo la zona B" };
    }
    const database = db();
    if (!database) return { ok: false, sedute: [], motivo: "cloud non raggiungibile: ricarica la pagina" };
    try {
      const sedute = await (typeof o.leggiSedute === "function"
        ? o.leggiSedute(database, u)
        : leggiZonaB(database, u.uid, SOTTO_B.sedute));
      return { ok: true, sedute: Array.isArray(sedute) ? sedute : [] };
    } catch (e) {
      return { ok: false, sedute: [], motivo: testoErrore(e) };
    }
  }

  /* Disegna la prova a vuoto. Non scrive niente: solo numeri veri. */
  function disegna(prova) {
    stato.prova = prova || null;
    if (!prova) {
      if (provaBox) provaBox.hidden = true;
      return;
    }
    if (provaBox) provaBox.hidden = false;
    scrivi(nFile, prova.totaleFile);
    scrivi(nDup, prova.scartiDoppioni);
    scrivi(nPres, prova.giaPresenti);
    scrivi(nDaImp, prova.importabili);
    scrivi(nDate, prova.primaData && prova.ultimaData ? prova.primaData + " → " + prova.ultimaData : "nessuna data leggibile");
    if (tastoImporta) {
      tastoImporta.textContent = prova.importabili
        ? "Importa " + prova.importabili + (prova.importabili === 1 ? " seduta" : " sedute")
        : "Importa";
      spegni(tastoImporta, prova.importabili === 0);
    }
    spegni(tastoAnnulla, false);
    spegni(tastoEsporta, false);
    const pezzi = [];
    if (prova.nonImportabili) pezzi.push(prova.nonImportabili + (prova.nonImportabili === 1 ? " seduta non importabile" : " sedute non importabili") + " (senza data o senza scheda)");
    if (prova.collisioniId) pezzi.push(prova.collisioniId + " id ripetuti nel file: la seconda è entrata come «-2»");
    nota1(
      "Prova a vuoto: " + prova.totaleFile + " sedute nel file, " + prova.scartiDoppioni + " doppioni interni, " +
      prova.giaPresenti + " già in B, " + prova.importabili + " da importare. Non ho scritto niente." +
      (pezzi.length ? " " + pezzi.join(" · ") + "." : ""),
      prova.importabili ? "ok" : "avviso"
    );
  }

  /* La sessione: si dichiara con quale account si scrive, e senza account vero
   * non si parte (passo 63). */
  function sessione(arrivato) {
    stato.sessione = arrivato && arrivato.stato ? arrivato.stato : "attesa";
    const messaggio = messaggioSessione(stato.sessione, arrivato && arrivato.utente);
    if (account) {
      account.textContent = stato.sessione === "utente"
        ? "Collegato come " + descriviUtente(arrivato.utente)
        : messaggio.testo;
      account.setAttribute("data-esito", messaggio.esito);
    }
    const pronto = stato.sessione === "utente";
    spegni(campo, !pronto);
    /* Il tasto dell'export resta SEMPRE acceso: se manca la sessione lo dice
       al clic invece di stare muto (Alice: «clicco e non succede niente»). */
    spegni(tastoEsporta, false);
    if (!pronto) {
      spegni(tastoImporta, true);
      spegni(tastoAnnulla, true);
      if (nota) nota1(messaggio.testo, messaggio.esito);
    }
    return pronto;
  }

  /* 1. Il file: si legge qui, con FileReader. Nessun upload. */
  campo.addEventListener("change", () => {
    const scelto = campo.files && campo.files[0];
    if (!scelto) return;
    if (stato.sessione !== "utente") {
      nota1("Aspetto la sessione: non leggo niente finché il PC non sa con quale account è collegato.", "avviso");
      return;
    }
    const Lettore = o.lettore || win.FileReader;
    if (!Lettore) { nota1("Questo browser non sa leggere i file: apri la pagina da un browser normale.", "errore"); return; }
    nota1("Leggo «" + String(scelto.name || "il file") + "»…", "attesa");
    const lettore = new Lettore();
    lettore.onerror = () => nota1("Non riesco a leggere il file: " + testoErrore(lettore.error) + ". Non ho scritto niente.", "errore");
    lettore.onload = async () => {
      let dati = null;
      try {
        dati = JSON.parse(String(lettore.result || ""));
      } catch (e) {
        nota1("Il file non è un JSON leggibile: " + testoErrore(e) + ". Non ho scritto niente.", "errore");
        return;
      }
      const letto = await seduteDiB();
      if (!letto.ok) {
        nota1("Non leggo le sedute di B: " + letto.motivo + ". Non ho scritto niente.", "errore");
        return;
      }
      stato.file = dati;
      stato.seduteB = letto.sedute;
      disegna(provaAVuoto(dati, letto.sedute, { importedAt: new Date().toISOString() }));
    };
    lettore.readAsText(scelto);
  });

  /* 2. Il backup delle sedute attuali di B (non di A). */
  if (tastoEsporta) {
    tastoEsporta.addEventListener("click", async () => {
      /* Ogni clic scrive qualcosa: prima l'attesa, poi l'esito. Un tasto che
         non dice niente non si distingue da un tasto rotto. */
      nota2("Leggo le sedute che B ha adesso…", "attesa");
      try {
        const adesso = utente();
        if (puoLeggere(adesso)) sessione({ stato: "utente", utente: adesso });
      } catch (e) { /* la sessione si riprova sotto, senza fermare il clic */ }
      let letto = null;
      try {
        letto = await Promise.race([
          seduteDiB(),
          new Promise((risolvi) => setTimeout(() => risolvi({ ok: false, sedute: [], motivo: "la lettura della zona B non risponde entro 15 secondi" }), 15000))
        ]);
      } catch (e) {
        letto = { ok: false, sedute: [], motivo: testoErrore(e) };
      }
      if (!letto || !letto.ok) { nota2("Non esporto niente: " + ((letto && letto.motivo) || "lettura non riuscita") + ".", "errore"); return; }
      const pacchetto = pacchettoSedute(letto.sedute, new Date());
      const scaricatore = typeof o.scarica === "function" ? o.scarica : scaricaTesto;
      let preso = false;
      try { preso = scaricatore(doc, pacchetto.nomeFile, pacchetto.contenuto); }
      catch (e) { nota2("Il file è pronto ma il browser non me lo lascia salvare: " + testoErrore(e) + ".", "errore"); return; }
      nota2(preso
        ? "Scaricate le sedute che B ha adesso: " + pacchetto.totale + ". È il backup di B, non il file di A."
        : "Il file è pronto («" + pacchetto.nomeFile + "») ma questo browser non me lo lascia salvare: riprova da un browser normale.", preso ? "ok" : "errore");
    });
  }

  /* 3. L'import: due passaggi, mai una scrittura al primo clic. */
  if (tastoImporta) {
    tastoImporta.addEventListener("click", async () => {
      const prova = stato.prova;
      if (!prova || !prova.importabili) { nota2("Prima scegli il file: la prova a vuoto dice quante sedute ci sono.", "avviso"); return; }
      if (!stato.confermaImporta) {
        stato.confermaImporta = true;
        tastoImporta.textContent = "Conferma: scrivi " + prova.importabili + " sedute a-…";
        nota2("Sto per scrivere " + prova.importabili + " sedute in B come documenti «a-…», solo nella raccolta delle sedute. Nient'altro si tocca. Confermi?", "avviso");
        return;
      }
      stato.confermaImporta = false;
      spegni(tastoImporta, true);
      const u = utente();
      const database = db();
      if (!puoLeggere(u) || !database) {
        nota2("Non ho scritto niente: la sessione non è un account vero o il cloud non risponde.", "errore");
        spegni(tastoImporta, false);
        return;
      }
      if (contatore) { contatore.hidden = false; contatore.textContent = "importate 0 di " + prova.importabili; }
      nota2("Scrivo…", "attesa");
      const esito = await importaSedute({
        daImportare: prova.daImportare,
        conferma: true,
        scrivi: (id, documento) => copiaSeduta(database, u.uid, id, documento),
        onProgresso: (n, totale) => { if (contatore) contatore.textContent = "importate " + n + " di " + totale; }
      });
      if (!esito.ok) {
        nota2("Mi sono fermato: " + esito.motivo + ". Scritte " + esito.scritte + " di " + esito.totale + "; le altre no.", "errore");
        spegni(tastoImporta, false);
        return;
      }
      nota2("Fatto: " + esito.scritte + " sedute scritte come «a-…». Rifaccio la prova a vuoto per vedere quante restano.", "ok");
      const riletto = await seduteDiB();
      if (riletto.ok) segnalaSeduteCambiate(riletto.sedute);
      if (riletto.ok) {
        stato.seduteB = riletto.sedute;
        if (stato.file) disegna(provaAVuoto(stato.file, riletto.sedute, { importedAt: new Date().toISOString() }));
      }
    });
  }

  /* 4. Annulla: toglie solo le sedute «a-…», contate prima e dopo. */
  if (tastoAnnulla) {
    tastoAnnulla.addEventListener("click", async () => {
      const letto = await seduteDiB();
      if (!letto.ok) { nota2("Non tocco niente: " + letto.motivo + ".", "errore"); return; }
      const mie = idImportati(letto.sedute);
      if (!mie.length) { stato.confermaAnnulla = false; nota2("Non ci sono sedute con id «a-…»: non ho toccato niente.", "avviso"); return; }
      if (!stato.confermaAnnulla) {
        stato.confermaAnnulla = true;
        tastoAnnulla.textContent = "Conferma: togli " + mie.length + " sedute a-…";
        nota2("Sto per togliere " + mie.length + " sedute che ho importato io (id «a-…»). Le sedute nate in B restano. Confermi?", "avviso");
        return;
      }
      stato.confermaAnnulla = false;
      const u = utente();
      const database = db();
      if (!puoLeggere(u) || !database) { nota2("Non ho tolto niente: la sessione non è un account vero.", "errore"); return; }
      spegni(tastoAnnulla, true);
      const esito = await annullaImport({
        sedute: letto.sedute,
        conferma: true,
        elimina: (id) => eliminaSeduta(database, u.uid, id),
        onProgresso: (n, totale) => { if (contatore) { contatore.hidden = false; contatore.textContent = "tolte " + n + " di " + totale; } }
      });
      const dopo = await seduteDiB();
      if (dopo.ok) segnalaSeduteCambiate(dopo.sedute);
      const restano = dopo.ok ? idImportati(dopo.sedute).length : null;
      if (esito.ok) {
        nota2("Tolte " + esito.eliminate + " di " + esito.trovate + " sedute «a-…». Ne restano " + (restano == null ? "non lette" : restano) + " di importate; le sedute nate in B sono intatte.", "ok");
        if (dopo.ok) stato.seduteB = dopo.sedute;
        if (stato.file && dopo.ok) disegna(provaAVuoto(stato.file, dopo.sedute, { importedAt: new Date().toISOString() }));
      } else {
        nota2("Mi sono fermato: " + esito.motivo + ". Tolte " + esito.eliminate + " di " + esito.trovate + ".", "errore");
      }
      spegni(tastoAnnulla, false);
    });
  }

  /* La sessione, con la guardia del passo 63. */
  const a = app();
  const auth = a && typeof a.auth === "function" ? a.auth() : null;
  if (typeof o.sessione === "function") {
    sessione(o.sessione());
  } else {
    attendiSessione(auth, {
      entro: 12000,
      dopo: (esito) => sessione(esito)
    }).then((esito) => sessione(esito)).catch(() => sessione({ stato: "errore" }));
  }

  return { stato: stato, disegna: disegna, sessione: sessione, seduteDiB: seduteDiB };
}

if (typeof document !== "undefined" && typeof window !== "undefined") {
  window.BD_IMPORTA_A = { monta, appDiB };
  if (document.querySelector("#st-a-file")) monta({});
}
