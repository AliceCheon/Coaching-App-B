import { cambiaColoreRiga } from "./modifiche-b.js";
/* Barbell Diva B — il ponte fra la tabella e la zona B (passo 9).
 *
 * Qui vivono le due cose che la vista non puo' fare da sola:
 *  - la mappa id scheda -> documento di B (l'id e' quello che legge Programma
 *    attivo; la lettera del box non si usa, perche' in B si ripete fra scheda
 *    attiva e scheda archiviata: se un id cade su due documenti non si
 *    sceglie, si rifiuta);
 *  - la coda delle scritture: una modifica alla volta per scheda.
 *
 * Tutte le scritture passano da comune/scritture-b.js: qui non c'e' un solo
 * verbo di scrittura Firestore.
 */

import {
  leggiSchedaB,
  salvaSchedaConVersione,
  scriviVoceRegistro,
  leggiZonaB,
  leggiProgrammaB,
  salvaProgrammaConVersione,
  salvaProgressioneConVersione,
  eliminaProgressioneB,
  salvaPreferenzeConVersione,
  salvaScheletroConVersione
} from "./scritture-b.js";
import {
  cambiaSerieRipetizioni,
  cambiaRecTempo,
  cambiaNotaEsercizio,
  idVoceRegistro,
  annullaModifica,
  ultimaAnnullabile,
  versioneDi,
  codiceScheda,
  misuraPeso,
  creaCoda,
  applicaProgressione,
  applicaProgressioneScheda,
  cancellaEsercizio,
  sostituisciEsercizio,
  cambiaSuperserie,
  aggiungiEsercizio,
  spostaEsercizio,
  aggiungiTecnica,
  scriviTecnica,
  rimuoviTecnica,
  cambiaPianoScheda,
  cambiaTestataProgramma,
  cambiaNotaScheda,
  togliSchedaDalProgramma,
  eliminaProgrammaDocumento,
  serieDellaScheda

, copiaEsercizi as applicaCopiaEsercizi, rimettiElencoEsercizi } from "./modifiche-b.js";
import { contaScheda, svuotaScheda, ripristinaScheda, svuotaProgramma } from "./igiene-scheda.js";
import { salvaScheletroDaScheda, scheletroDaProgramma } from "./scheletri.js";
import { applicaScheda, messaggioApplicato, messaggioNonApplicato, messaggioEliminato, messaggioNonEliminato } from "./scheletri.js";
import { leggiScheletroB, eliminaScheletroB } from "./scritture-b.js";
import { pianificaAttivazione, pianificaBozza, pianificaRipristino, TIPO_VOCE_ATTIVA, TIPO_VOCE_BOZZA } from "./attiva-programma.js";
import { pianificaScaricoTutte, TIPO_VOCE_SCARICO_TUTTE } from "./scarico-tutte.js";
import {
  elencoLibreria,
  cambiaLibreria,
  pianoAnnulla,
  pianoMigrazione,
  programmaSenzaCustom,
  fraseMigrazione,
  preferenzeLibreria as preferenzeDaiDocumenti,
  pianoPreferenze,
  documentoPreferenze,
  frasePreferenze,
  TIPO_VOCE,
  TIPO_VOCE_MIGRAZIONE,
  TIPO_VOCE_PREFERENZE
} from "./progressioni-libreria-b.js";

/* codice scheda -> id del documento in B. Se lo stesso codice compare su due
 * documenti non si sceglie a caso: quel codice resta fuori dalla mappa e la
 * modifica si rifiuta con un messaggio. */
export function mappaCodici(documenti) {
  const perCodice = Object.create(null);
  const doppi = Object.create(null);
  (Array.isArray(documenti) ? documenti : []).forEach((d) => {
    if (!d || !d.id) return;
    const codici = [codiceScheda(d.dati)];
    if (d.dati && d.dati.sheetId) codici.push(String(d.dati.sheetId));
    codici.forEach((c) => {
      const k = String(c || "").trim();
      if (!k) return;
      if (perCodice[k] && perCodice[k] !== d.id) { doppi[k] = true; return; }
      perCodice[k] = d.id;
    });
  });
  Object.keys(doppi).forEach((k) => { delete perCodice[k]; });
  return perCodice;
}

/* L'id della scheda -> l'id del documento nella zona B.
 * L'id della scheda e' lo stesso che legge Programma attivo: il campo `id`
 * della scheda ricostruita, che viene da `dati.sheetId` oppure da `sheet.id`.
 * Restano fuori le schede archiviate e i documenti degli esercizi sciolti.
 * La lettera non e' una chiave: in B la stessa lettera compare sia sulla
 * scheda attiva sia su quella archiviata, ed e' il caso che faceva dire
 * «scheda non riconosciuta in B» (8/11/2026).
 * Ritorna { perId, doppi }: se un id cade su due documenti non si sceglie a
 * caso, si segna fra i doppi e la modifica si rifiuta.
 */
export function mappaSchede(documenti) {
  const perId = Object.create(null);
  const doppi = Object.create(null);
  /* 29/11/2026 — quando un id cade su due documenti la modifica si rifiutava e
   * basta: la scheda A di Alice era proprio in questo stato, e lì le note e le
   * modifiche non si salvavano più. Ora i candidati si tengono, così la
   * scrittura può scegliere quello del programma aperto invece di fermarsi. */
  const candidati = Object.create(null);
  (Array.isArray(documenti) ? documenti : []).forEach((d) => {
    if (!d || !d.id) return;
    const dati = d.dati || {};
    const idDocumento = String(d.id);
    if (dati.kind === "archived") return;
    if (idDocumento.indexOf("program-v2-archived-") === 0) return;
    const foglio = dati.sheet;
    if (!foglio || typeof foglio !== "object") return;
    const programma = String(dati.programId || "");
    [dati.sheetId, foglio.id].forEach((grezza) => {
      const k = String(grezza == null ? "" : grezza).trim();
      if (!k) return;
      const elenco = candidati[k] || (candidati[k] = []);
      if (!elenco.some((c) => c.doc === idDocumento)) elenco.push({ doc: idDocumento, programma: programma });
      if (perId[k] && perId[k] !== idDocumento) { doppi[k] = true; return; }
      perId[k] = idDocumento;
    });
  });
  Object.keys(doppi).forEach((k) => { delete perId[k]; });
  return { perId: perId, doppi: doppi, candidati: candidati };
}

export function creaEditorSchede(opzioni) {
  const o = opzioni || {};
  const db = o.db;
  const uid = o.uid;
  const coda = creaCoda();
  const SCADENZA_MS = Number(o.scadenzaVoceMs) || 8000;
  const versioni = Object.create(null);
  const documenti = Array.isArray(o.documenti) ? o.documenti : [];
  /* B.21 — la fotografia di APERTURA: la prende app-v31 alla prima lettura
   * della sessione e non la rinfresca più. Qui si legge soltanto. */
  const apertura = o.fotografiaApertura && typeof o.fotografiaApertura === "object" ? o.fotografiaApertura : Object.create(null);
  const mappe = mappaSchede(documenti);
  const perIdScheda = mappe.perId;
  const doppiScheda = mappe.doppi;
  const candidatiScheda = mappe.candidati || Object.create(null);
  /* Il programma aperto: serve a scegliere fra due documenti con lo stesso id. */
  /* Il programma aperto arriva con DUE nomi: l'id del documento
   * ("program-v2-meta-prg-x") e l'id dentro il meta ("prg-x"). Le schede
   * portano quello del meta in `dati.programId`: se si cerca solo l'altro, il
   * confronto non trova mai nessuno e si finisce a scegliere la versione più
   * alta — cioè la copia vecchia (29/11/2026). */
  const idProgrammaAperto = String(o.idProgramma || "").trim();
  const idProgrammaDoc = String(o.idProgrammaDoc || "").trim();
  /* Se uno scrittura ha dovuto scegliere fra due documenti lo dice, invece di
   * farlo di nascosto. Lo legge `sincronizza` e lo mostra la riga di stato. */
  let avvisoDoppia = "";
  documenti.forEach((d) => { if (d && d.id) versioni[d.id] = versioneDi(d.dati); });
  let ultima = o.ultimaVoce || null;
  let contatore = 0;
  const adesso = typeof o.orologio === "function"
    ? o.orologio
    : () => new Date().toISOString();

  function quando() {
    contatore += 1;
    const t = adesso(contatore);
    const base = t ? String(t) : new Date().toISOString();
    /* Due modifiche nello stesso istante non si sfacciano piu' la voce nel
     * registro: l'id porta anche il numero d'ordine. */
    return base + "-" + String(contatore).padStart(4, "0");
  }

  /* La scrittura che non torna: Firestore fermo (rete giu', token scaduto)
   * non risponde e la promessa non si risolve piu'. Qui la attendo al massimo
   * 8 secondi: se non torna e' fallita, e lo dico invece di restare zitti. */
  function conScadenza(promessa, cosa) {
    let scaduto = null;
    const orologio = new Promise((_, nega) => {
      scaduto = setTimeout(() => nega(new Error(cosa + ": nessuna risposta in " + SCADENZA_MS + " ms")), SCADENZA_MS);
    });
    return Promise.race([promessa, orologio]).then(
      (v) => { clearTimeout(scaduto); return v; },
      (e) => { clearTimeout(scaduto); throw e; }
    );
  }

  /* La voce del registro si scrive e si riprova una volta: se proprio non
   * passa, il salvataggio resta valido ma l'avviso torna a chi disegna. */
  async function scriviVoceSicura(voce) {
    try {
      await conScadenza(scriviVoceRegistro(db, uid, voce.idVoce, voce), "la voce di registro");
      return null;
    } catch (primo) {
      try {
        await conScadenza(scriviVoceRegistro(db, uid, voce.idVoce, voce), "la voce di registro");
        return null;
      } catch (secondo) {
        return secondo && secondo.message ? secondo.message : "la voce di registro non e' scritta";
      }
    }
  }

  /* id della scheda -> id del documento. Il legame e' per id, non per lettera. */
  function documentoScheda(idScheda) {
    const k = String(idScheda == null ? "" : idScheda).trim();
    if (!k) return "";
    if (perIdScheda[k]) return perIdScheda[k];
    if (!doppiScheda[k]) return "";
    /* Doppio: la scheda esiste in due documenti di B. Si sceglie quello del
     * programma aperto; se non basta, quello scritto più di recente. */
    const elenco = Array.isArray(candidatiScheda[k]) ? candidatiScheda[k].slice() : [];
    if (!elenco.length) return "";
    let scelti = elenco;
    const nomiDelProgramma = [idProgrammaAperto, idProgrammaDoc].filter(Boolean);
    if (nomiDelProgramma.length) {
      const suoi = elenco.filter((c) => nomiDelProgramma.indexOf(c.programma) !== -1);
      if (suoi.length) scelti = suoi;
    }
    let scelto = scelti[0];
    if (scelti.length > 1) {
      scelti.sort((a, b) => (Number(versioni[b.doc]) || 0) - (Number(versioni[a.doc]) || 0));
      scelto = scelti[0];
    }
    avvisoDoppia = "la scheda " + k + " \u00e8 in due documenti di B: ho scritto su " + scelto.doc;
    return scelto.doc;
  }

  /* L'avviso dell'ultima scelta, per la riga di stato. Si svuota leggendolo. */
  function avvisoSchedaDoppia() {
    const a = avvisoDoppia;
    avvisoDoppia = "";
    return a;
  }

  /* Il rifiuto dice sempre QUALE id si e' cercato: senza, non si capisce
   * niente e si finisce a indovinare. */
  function schedaNonTrovata(idScheda) {
    const k = String(idScheda == null ? "" : idScheda).trim();
    if (!k) return "la tabella non ha passato nessun id di scheda: non ho scritto niente";
    if (doppiScheda[k]) {
      return "scheda non riconosciuta in B: l'id " + k + " compare su piu' documenti e non scelgo a caso: non ho scritto niente";
    }
    return "scheda non riconosciuta in B: cercavo l'id " + k + " fra " + documenti.length
      + " documenti di schede e non c'e': non ho scritto niente";
  }

  /* Una modifica: si rilegge la scheda, si controlla la versione, si scrive, si
   * lascia la voce nel registro. Tutto dentro la coda della scheda. */
  function modifica(richiesta) {
    const r = richiesta || {};
    const idScheda = documentoScheda(r.idScheda);
    if (!idScheda) {
      return Promise.resolve({ ok: false, motivo: schedaNonTrovata(r.idScheda) });
    }
    return coda.esegui(idScheda, async () => {
      const letto = await leggiSchedaB(db, uid, idScheda);
      if (!letto || !letto.esiste) {
        return { ok: false, motivo: "la scheda non e' ancora in B: fai prima la copia" };
      }
      /* B.21 commit 2 — lo scheletro non tocca la scheda: legge la struttura e
       * scrive nella sua raccolta. Per questo sta PRIMA dei controlli della
       * scheda (versione, peso): messo dopo, un rifiuto del peso spegneva il
       * salvataggio e Alice vedeva solo la finestrella che si chiudeva. */
      if (String(r.campo == null ? "" : r.campo) === "salva-scheletro") {
        const sk = await salvaScheletroDaScheda(letto.dati, r, { db: db, uid: uid, quando: quando() });
        if (!sk.ok) return { ok: false, motivo: sk.messaggio };
        return { ok: true, testo: sk.messaggio, scheletro: sk.id, nome: sk.nome };
      }
      const attesa = versioni[idScheda] == null ? versioneDi(letto.dati) : versioni[idScheda];
      const peso = misuraPeso(o.fotografia, [{ dati: letto.dati }]);
      if (!peso.sotto) return { ok: false, motivo: peso.avviso };

      /* serie e ripetizioni stanno sulla settimana, recupero e TUT
       * sull'esercizio: la tabella dice il campo, qui si sceglie la strada. */
      const campo = String(r.campo == null ? "" : r.campo);
      /* extra-3 — Applica: la scheda cambia in blocco, senza carichi. */
      if (campo === "applica-scheletro") {
        const idSk = String(r.idScheletro == null ? "" : r.idScheletro).trim();
        if (!idSk) return { ok: false, motivo: messaggioNonApplicato("manca lo scheletro da applicare: non ho scritto niente") };
        const sk = await leggiScheletroB(db, uid, idSk);
        if (!sk || !sk.esiste) return { ok: false, motivo: messaggioNonApplicato("lo scheletro " + idSk + " non e' in B: non ho scritto niente") };
        const quandoOra = quando();
        const piano = applicaScheda(letto.dati, sk.dati, { quando: quandoOra });
        const datiNuovi = Object.assign({}, letto.dati, { sheet: piano.sheet, versione: versioneDi(letto.dati) + 1 });
        try {
          await conScadenza(salvaSchedaConVersione(db, uid, idScheda, datiNuovi, versioneDi(letto.dati)), "la scrittura della scheda");
        } catch (e) {
          return { ok: false, motivo: messaggioNonApplicato(e && e.message) };
        }
        versioni[idScheda] = versioneDi(datiNuovi);
        const foglioPrima = (letto.dati && letto.dati.sheet) || {};
        const elencoPrima = (Array.isArray(foglioPrima.exercises) ? foglioPrima.exercises : []).filter((x) => x && !x.deletedAt);
        const codiceScheda = String(foglioPrima.code || "");
        const testo = messaggioApplicato(sk.dati.nome, codiceScheda);
        const voce = {
          idVoce: idVoceRegistro(quandoOra), quando: quandoOra, tipo: "applica-scheletro",
          origine: "pagina-scheletri", annullaDi: "", scheda: String(r.idScheda == null ? "" : r.idScheda),
          codice: codiceScheda, esercizio: "", idEsercizio: "", settimana: null, campo: "applica-scheletro",
          prima: elencoPrima, dopo: null, dopoTesto: testo
        };
        const avvisoVoce = await scriviVoceSicura(voce);
        ultima = voce;
        return { ok: true, testo: testo, voce: voce, dati: datiNuovi, sostituite: piano.sostituite, aggiunte: piano.aggiunte, avvisoRegistro: avvisoVoce };
      }
      /* extra-3 — Elimina: toglie lo scheletro dalla raccolta, non dalla scheda. */
      if (campo === "elimina-scheletro") {
        const idSk = String(r.idScheletro == null ? "" : r.idScheletro).trim();
        if (!idSk) return { ok: false, motivo: messaggioNonEliminato("manca lo scheletro da eliminare") };
        const sk = await leggiScheletroB(db, uid, idSk);
        if (!sk || !sk.esiste) return { ok: false, motivo: messaggioNonEliminato("lo scheletro " + idSk + " non e' in B") };
        const nomeSk = (sk.dati && sk.dati.nome) || "";
        try {
          await conScadenza(eliminaScheletroB(db, uid, idSk), "l'eliminazione dello scheletro");
        } catch (e) {
          return { ok: false, motivo: messaggioNonEliminato(e && e.message) };
        }
        return { ok: true, testo: messaggioEliminato(nomeSk) };
      }
      let esito = null;
      if (campo === "serie" || campo === "ripetizioni") {
        esito = cambiaSerieRipetizioni(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "recupero" || campo === "tempo") {
        esito = cambiaRecTempo(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "nota-esercizio") {
        /* Passo 26 — la colonna «Descr. / Setup»: il testo va sull'esercizio,
         * non sulla scheda. Stessa coda, stessa versione, stesso Annulla. */
        esito = cambiaNotaEsercizio(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "progressione") {
        esito = applicaProgressione(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "progressione-scheda") {
        esito = applicaProgressioneScheda(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "aggiunta-riga") {
        esito = aggiungiEsercizio(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "sposta-riga") {
        /* Passo 92 — il trascinamento e le frecce: cambia solo la POSIZIONE
         * della riga nella giornata, con la stessa coda, la stessa versione e
         * la stessa voce di registro delle altre modifiche (un Annulla). */
        esito = spostaEsercizio(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "colore-riga") {
        esito = cambiaColoreRiga(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "aggiunta-tecnica") {
        esito = aggiungiTecnica(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "rimozione-tecnica") {
        esito = rimuoviTecnica(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "tecnica-cambia" || campo === "tecnica-parametri" || campo === "tecnica-settimana" || campo === "tecnica-nota") {
        const richiestaTecnica = Object.assign({}, r, { sottocampo: campo === "tecnica-cambia" ? "cambia" : (campo === "tecnica-parametri" ? "parametri" : (campo === "tecnica-settimana" ? "settimana" : "nota")) });
        esito = scriviTecnica(letto.dati, richiestaTecnica, { quando: quando(), uid: uid });
      } else if (campo === "riga") {
        esito = cancellaEsercizio(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "sostituzione-riga") {
        esito = sostituisciEsercizio(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "scarico" || campo === "test") {
        /* PASSO 4a: il piano della scheda (settimana di scarico e
         * percentuale, settimana di test). La percentuale e' un'annotazione. */
        esito = cambiaPianoScheda(letto.dati, r, { quando: quando(), uid: uid });

      } else if (campo === "superserie") {
        esito = cambiaSuperserie(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "svuota-scheda") {
        esito = svuotaScheda(letto.dati, r, { quando: quando(), uid: uid });
      } else if (campo === "ripristina-scheda") {
        const foto = apertura[idScheda] && Array.isArray(apertura[idScheda].elenco) ? apertura[idScheda].elenco : null;
        esito = ripristinaScheda(letto.dati, Object.assign({}, r, { fotografia: foto }), { quando: quando(), uid: uid });
      } else {
        return { ok: false, motivo: "campo non riconosciuto: non ho scritto niente" };
      }
      if (!esito.ok) return esito;

      if (versioneDi(letto.dati) !== attesa) {
        return {
          ok: false,
          motivo: "la scheda e' cambiata nel frattempo (versione " + versioneDi(letto.dati) +
            " invece di " + attesa + "): non ho scritto niente"
        };
      }
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, idScheda, esito.dati, attesa), "la scrittura della scheda");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      versioni[idScheda] = versioneDi(esito.dati);
      ultima = esito.voce;
      return {
        ok: true,
        voce: esito.voce,
        versione: versioni[idScheda],
        peso: { radice: peso.radice, scheda: peso.scheda },
        avvisoRegistro: avvisoVoce
      };
    });
  }

  /* L'annulla del v31: rilegge l'ultima voce del registro, rimette il valore di
   * prima e aggiunge una voce nuova. Non cancella niente. */
  function annulla() {
    return coda.esegui("registro", async () => {
      const registro = await conScadenza(leggiZonaB(db, uid, "registro"), "la lettura del registro");
      const voce = ultimaAnnullabile(registro);
      if (!voce) {
        ultima = null;
        return { ok: false, motivo: "non c'e' nessuna modifica da annullare" };
      }
      /* B.21 PASSO 2a — l'attivazione di un programma si annulla come una
       * modifica di scheda: la voce porta i valori di prima di ogni documento. */
      if ([TIPO_VOCE_ATTIVA, TIPO_VOCE_BOZZA].indexOf(String(voce.tipo || "")) !== -1) return annullaAttivazione(voce);
      /* B.21 — una voce che tocca più schede (svuota il programma): si
       * rimettono tutte, e il registro prende una voce sola anche qui. */
      /* 4d \u2014 lo scarico applicato a tutte le schede: una voce sola, e
       * l'Annulla rimette ogni scheda con la sua voce figlia. */
      if (String(voce.tipo || "") === TIPO_VOCE_SCARICO_TUTTE) return annullaScaricoTutte(voce);
      if (Array.isArray(voce.schede) && voce.schede.length) return annullaPiuSchede(voce);
      /* PASSO 4a — la testata del programma si annulla sul documento del
       * programma, non su una scheda. */
      /* PASSO 4b — la copia (o lo spostamento) tocca due documenti: si
       * rimettono tutti e due con una voce sola. */
      if (String(voce.tipo || "") === "copia-esercizi" || String(voce.tipo || "") === "sposta-esercizi") {
        return annullaCopia(voce);
      }
      /* Passo 43 — lo scheletro salvato dal programma si toglie dalla sua
       * raccolta: le schede e il programma non si toccano. */
      if (String(voce.tipo || "") === "scheletro-programma") return annullaScheletroProgramma(voce);
      /* Passo 20 — la scheda tolta dal programma non e' piu' nella mappa delle
       * schede attive: si rimette leggendo il SUO documento per id, quello che
       * la voce porta. Se manca l'id, si dice invece di cercare a caso. */
      if (String(voce.tipo || "") === "togli-scheda") {
        const idDoc = String(voce.documento || "").trim();
        if (!idDoc) return { ok: false, motivo: "la voce del registro non dice quale documento rimettere" };
        const lettoS = await conScadenza(leggiSchedaB(db, uid, idDoc), "la lettura della scheda tolta");
        if (!lettoS || !lettoS.esiste) return { ok: false, motivo: "la scheda non e' piu' in B" };
        const esitoS = annullaModifica(lettoS.dati, voce, { quando: quando(), uid: uid });
        if (!esitoS.ok) return { ok: false, motivo: esitoS.motivo };
        try {
          await conScadenza(salvaSchedaConVersione(db, uid, idDoc, esitoS.dati, versioneDi(lettoS.dati)), "la scrittura della scheda");
        } catch (e) {
          return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
        }
        const avvisoS = await scriviVoceSicura(esitoS.voce);
        versioni[idDoc] = versioneDi(esitoS.dati);
        ultima = ultimaAnnullabile(registro.concat([{ id: esitoS.voce.idVoce, dati: esitoS.voce }]));
        return { ok: true, voce: esitoS.voce, avvisoRegistro: avvisoS };
      }

      /* Passo 21 — le progressioni custom stanno nello stesso documento del
       * programma: si annullano come la testata. */
      if (String(voce.tipo || "") === "testata-programma" || String(voce.tipo || "") === "progressioni-custom") {
        const idDoc = String(voce.programma || "");
        if (!idDoc) return { ok: false, motivo: "la voce del registro non dice quale programma rimettere" };
        const lettoP = await conScadenza(leggiProgrammaB(db, uid, idDoc), "la lettura del programma");
        if (!lettoP || !lettoP.esiste) return { ok: false, motivo: "il programma non e' piu' in B" };
        const esitoP = annullaModifica(lettoP.dati, voce, { quando: quando(), uid: uid });
        if (!esitoP.ok) return { ok: false, motivo: esitoP.motivo };
        try {
          await conScadenza(salvaProgrammaConVersione(db, uid, idDoc, esitoP.dati, Number(lettoP.dati.versione) || 0), "la scrittura del programma");
        } catch (e) {
          return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
        }
        const avvisoP = await scriviVoceSicura(esitoP.voce);
        ultima = ultimaAnnullabile(registro.concat([{ id: esitoP.voce.idVoce, dati: esitoP.voce }]));
        return { ok: true, voce: esitoP.voce, avvisoRegistro: avvisoP };
      }

      /* Passo 31 — le progressioni custom ora vivono nella loro raccolta:
       * l'Annulla riscrive li' l'elenco di prima. */
      if (String(voce.tipo || "") === TIPO_VOCE) return annullaLibreria(voce);

      /* 29/11/2026 — le formule nascoste della libreria: l'Annulla rimette
       * l'elenco di prima delle nascoste. */
      if (String(voce.tipo || "") === TIPO_VOCE_PREFERENZE) return annullaPreferenze(voce);

      const idScheda = documentoScheda(voce.scheda);
      if (!idScheda) {
        return { ok: false, motivo: "la voce del registro non porta a una scheda di B · " + schedaNonTrovata(voce.scheda) };
      }
      const letto = await leggiSchedaB(db, uid, idScheda);
      if (!letto || !letto.esiste) return { ok: false, motivo: "la scheda non e' piu' in B" };

      const esito = annullaModifica(letto.dati, voce, { quando: quando(), uid: uid });
      if (!esito.ok) return { ok: false, motivo: esito.motivo };
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, idScheda, esito.dati, versioneDi(letto.dati)), "la scrittura della scheda");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      versioni[idScheda] = versioneDi(esito.dati);
      ultima = ultimaAnnullabile(registro.concat([{ id: esito.voce.idVoce, dati: esito.voce }]));
      return { ok: true, voce: esito.voce, avvisoRegistro: avvisoVoce };
    });
  }

  /* PASSO 4a — la testata del programma: data di inizio e fase. Non e' una
   * scheda: si legge e si scrive il documento del programma, con la stessa
   * regola di versione e la stessa voce di registro delle schede. */
  function testataProgramma(richiesta) {
    const r = richiesta || {};
    const idProgramma = String(r.idProgramma == null ? "" : r.idProgramma).trim();
    if (!idProgramma) return Promise.resolve({ ok: false, motivo: "la pagina non ha passato il programma: non ho scritto niente" });
    return coda.esegui("programma", async () => {
      const letto = await conScadenza(leggiProgrammaB(db, uid, idProgramma), "la lettura del programma");
      if (!letto || !letto.esiste) return { ok: false, motivo: "il programma non e' ancora in B: fai prima la copia" };
      const esito = cambiaTestataProgramma(letto.dati, r, { quando: quando(), uid: uid });
      if (!esito.ok) return esito;
      try {
        await conScadenza(salvaProgrammaConVersione(db, uid, idProgramma, esito.dati, Number(letto.dati.versione) || 0), "la scrittura del programma");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      ultima = esito.voce;
      return { ok: true, voce: esito.voce, avvisoRegistro: avvisoVoce };
    });
  }

  /* Passo 31 — le progressioni custom vivono nella raccolta `progressioni`
   * (una sola per utente): cosi' la stessa tabella si vede da ogni programma.
   * Il motore e' quello di sempre, con le sue difese; qui cambia solo DOVE
   * finisce il risultato: un documento della raccolta, non il campo dentro il
   * programma. Versione +1, marchio, voce di registro e Annulla come prima. */
  function progressioniLibreria(richiesta) {
    const r = richiesta || {};
    return coda.esegui("programma", async () => {
      const documenti = await conScadenza(leggiZonaB(db, uid, "progressioni"), "la lettura delle progressioni");
      const elenco = elencoLibreria(documenti);
      const esito = cambiaLibreria(elenco, r, { quando: quando(), uid: uid });
      if (!esito.ok) return esito;
      try {
        if (esito.azione === "elimina") {
          await conScadenza(eliminaProgressioneB(db, uid, esito.id), "l'eliminazione della progressione");
        } else {
          await conScadenza(salvaProgressioneConVersione(db, uid, esito.id, esito.documento, esito.versioneAttesa), "la scrittura della progressione");
        }
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      ultima = esito.voce;
      return {
        ok: true,
        voce: esito.voce,
        custom: esito.custom,
        elenco: esito.elenco,
        testo: esito.testo,
        avvisoRegistro: avvisoVoce
      };
    });
  }

  /* 29/11/2026 — le FORMULE del v31 che Alice non usa si tolgono di mezzo.
   * Non si cancellano: sono ricette dell'app, uguali per tutti. Il documento
   * `preferenze-libreria` (dentro la raccolta delle progressioni) porta
   * l'elenco delle formule nascoste: una scrittura sola, con la versione
   * attesa e la voce di registro, come le custom. */
  function preferenzeLibreria(richiesta) {
    const r = richiesta || {};
    return coda.esegui("programma", async () => {
      const documenti = await conScadenza(leggiZonaB(db, uid, "progressioni"), "la lettura delle preferenze della libreria");
      const attuali = preferenzeDaiDocumenti(documenti);
      const piano = pianoPreferenze(attuali, r, { quando: quando() });
      if (!piano.ok) return piano;
      try {
        await conScadenza(salvaPreferenzeConVersione(db, uid, piano.documento, piano.versioneAttesa), "la scrittura delle preferenze");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const adesso = quando();
      const quante = piano.azione === "ripristina" ? piano.prima.length : piano.dopo.length - piano.prima.length;
      const voceRegistro = {
        idVoce: idVoceRegistro(adesso),
        quando: adesso,
        tipo: TIPO_VOCE_PREFERENZE,
        origine: "modifica-fatta-in-B",
        programma: "",
        scheda: "",
        codice: "",
        esercizio: "",
        idEsercizio: "",
        settimana: null,
        campo: "progressioni-preferenze",
        azione: piano.azione,
        prima: piano.prima,
        dopo: piano.dopo,
        dopoTesto: frasePreferenze(piano.azione, quante),
        versionePrima: piano.versioneAttesa,
        versioneDopo: piano.versioneAttesa + 1
      };
      const avvisoVoce = await scriviVoceSicura(voceRegistro);
      ultima = voceRegistro;
      return {
        ok: true,
        azione: piano.azione,
        nascoste: piano.dopo,
        prima: piano.prima,
        quante: quante,
        testo: voceRegistro.dopoTesto,
        voce: voceRegistro,
        avvisoRegistro: avvisoVoce
      };
    });
  }

  /* L'Annulla di una scrittura sulle preferenze: torna l'elenco di prima
   * (l'Annulla della modifica che ha nascosto o riportato le formule). */
  function annullaPreferenze(voce) {
    const v = voce || {};
    return coda.esegui("programma", async () => {
      const documenti = await conScadenza(leggiZonaB(db, uid, "progressioni"), "la lettura delle preferenze della libreria");
      const attuali = preferenzeDaiDocumenti(documenti);
      const volute = (Array.isArray(v.prima) ? v.prima : []).map((x) => String(x == null ? "" : x).trim()).filter(Boolean);
      const adesso = quando();
      if (volute.join("|") === attuali.nascoste.join("|")) {
        return { ok: false, motivo: "le formule erano gia' come prima: non ho scritto niente" };
      }
      try {
        await conScadenza(salvaPreferenzeConVersione(db, uid,
          documentoPreferenze(volute, { quando: adesso }), attuali.versione), "la scrittura delle preferenze");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const voceNuova = {
        idVoce: idVoceRegistro(adesso),
        quando: adesso,
        tipo: "annulla-modifica",
        origine: "annullamento-in-B",
        annullaDi: String(v.idVoce || ""),
        programma: "",
        scheda: "",
        codice: "",
        esercizio: "",
        idEsercizio: "",
        settimana: null,
        campo: "progressioni-preferenze",
        prima: Array.isArray(v.dopo) ? v.dopo : [],
        dopo: Array.isArray(v.prima) ? v.prima : [],
        dopoTesto: "formule nascoste rimesse com'erano",
        versionePrima: attuali.versione,
        versioneDopo: attuali.versione + 1
      };
      const avviso = await scriviVoceSicura(voceNuova);
      const registro = await conScadenza(leggiZonaB(db, uid, "registro"), "la lettura del registro");
      ultima = ultimaAnnullabile((Array.isArray(registro) ? registro : []).concat([{ id: voceNuova.idVoce, dati: voceNuova }]));
      return {
        ok: true,
        voce: voceNuova,
        nascoste: volute,
        testo: "formule nascoste rimesse com'erano",
        avvisoRegistro: avviso
      };
    });
  }

  /* Passo 31 — la migrazione una volta sola: le custom che stavano dentro i
   * programmi si copiano nella raccolta (id stabile + stesso nome e stesse
   * settimane = niente doppioni), poi il campo vecchio si toglie dal
   * programma. Se una copia non passa, quel programma tiene le sue custom:
   * niente sparisce. */
  function migraProgressioniCustom(programmi) {
    const elencoProgrammi = Array.isArray(programmi) ? programmi : [];
    return coda.esegui("programma", async () => {
      const documenti = await conScadenza(leggiZonaB(db, uid, "progressioni"), "la lettura delle progressioni");
      const libreria = elencoLibreria(documenti);
      const piano = pianoMigrazione(elencoProgrammi, libreria, { quando: quando(), uid: uid });
      let copiate = 0;
      let pulite = 0;
      let rimaste = 0;
      /* Un programma alla volta: prima le copie, poi si toglie il campo. */
      const perProgramma = Object.create(null);
      piano.copie.forEach((c) => {
        const k = c.daProgramma || "";
        if (!perProgramma[k]) perProgramma[k] = [];
        perProgramma[k].push(c);
      });
      const chiavi = Object.keys(perProgramma);
      /* Anche i programmi le cui custom erano gia' tutte in raccolta: si
       * toglie il campo vecchio, cosi' non torna fuori se la custom viene
       * modificata nella libreria. */
      (piano.daPulire || []).forEach((id) => { if (chiavi.indexOf(id) === -1) chiavi.push(id); });
      for (let i = 0; i < chiavi.length; i += 1) {
        const idProgramma = chiavi[i];
        const copie = perProgramma[idProgramma] || [];
        let tutte = true;
        for (let j = 0; j < copie.length; j += 1) {
          try {
            await conScadenza(salvaProgressioneConVersione(db, uid, copie[j].id, copie[j].documento, 0), "la copia della progressione");
            copiate += 1;
          } catch (e) {
            tutte = false;
          }
        }
        if (!tutte || !idProgramma) { rimaste += copie.length; continue; }
        try {
          const letto = await conScadenza(leggiProgrammaB(db, uid, idProgramma), "la lettura del programma da ripulire");
          if (letto && letto.esiste) {
            const nuovo = programmaSenzaCustom(letto.dati, { quando: quando(), uid: uid });
            await conScadenza(salvaProgrammaConVersione(db, uid, idProgramma, nuovo, Number(letto.dati.versione) || 0), "la scrittura del programma ripulito");
            pulite += 1;
          }
        } catch (e) {
          /* la copia e' in libreria: il campo vecchio resta, ma non si mostra
           * due volte (l'unione dei doppioni lo salta) */
          rimaste += copie.length;
        }
      }
      if (copiate > 0 || pulite > 0) {
        const adesso = quando();
        const voce = {
          idVoce: idVoceRegistro(adesso),
          quando: adesso,
          tipo: TIPO_VOCE_MIGRAZIONE,
          origine: "migrazione-in-B",
          programma: "",
          scheda: "",
          codice: "",
          esercizio: "",
          idEsercizio: "",
          settimana: null,
          campo: "progressioni-libreria",
          azione: "migra",
          trovate: piano.trovate,
          copiate: copiate,
          giaPresenti: piano.giaPresenti,
          dopoTesto: fraseMigrazione(piano.trovate, copiate, piano.giaPresenti),
          versionePrima: null,
          versioneDopo: null
        };
        await scriviVoceSicura(voce);
      }
      return {
        ok: true,
        trovate: piano.trovate,
        copiate: copiate,
        pulite: pulite,
        giaPresenti: piano.giaPresenti,
        rimaste: rimaste,
        testo: fraseMigrazione(piano.trovate, copiate, piano.giaPresenti)
      };
    });
  }

  /* L'Annulla di una scrittura sulla libreria: l'elenco di prima torna nella
   * raccolta (chi c'era si riscrive, chi non c'era si toglie), con una voce
   * nuova che cita quella annullata. */
  function annullaLibreria(voce) {
    const v = voce || {};
    return coda.esegui("programma", async () => {
      const documenti = await conScadenza(leggiZonaB(db, uid, "progressioni"), "la lettura delle progressioni");
      const attuale = elencoLibreria(documenti);
      const piano = pianoAnnulla(v.prima, attuale, { quando: quando(), uid: uid });
      if (piano.vuoto) return { ok: false, motivo: "le progressioni erano gia' come prima: non ho scritto niente" };
      try {
        for (let i = 0; i < piano.elimina.length; i += 1) {
          await conScadenza(eliminaProgressioneB(db, uid, piano.elimina[i]), "la rimozione della progressione");
        }
        const scrivi = piano.crea.concat(piano.aggiorna);
        for (let i = 0; i < scrivi.length; i += 1) {
          await conScadenza(salvaProgressioneConVersione(db, uid, scrivi[i].id, scrivi[i].documento, scrivi[i].versioneAttesa), "la scrittura della progressione");
        }
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const adesso = quando();
      const voceNuova = {
        idVoce: idVoceRegistro(adesso),
        quando: adesso,
        tipo: "annulla-modifica",
        origine: "annullamento-in-B",
        annullaDi: String(v.idVoce || ""),
        programma: "",
        scheda: "",
        codice: "",
        esercizio: "",
        idEsercizio: "",
        settimana: null,
        campo: "progressioni-libreria",
        prima: Array.isArray(v.dopo) ? v.dopo : [],
        dopo: Array.isArray(v.prima) ? v.prima : [],
        dopoTesto: "progressioni rimesse com'erano",
        versionePrima: null,
        versioneDopo: null
      };
      const avviso = await scriviVoceSicura(voceNuova);
      const registro = await conScadenza(leggiZonaB(db, uid, "registro"), "la lettura del registro");
      ultima = ultimaAnnullabile((Array.isArray(registro) ? registro : []).concat([{ id: voceNuova.idVoce, dati: voceNuova }]));
      return { ok: true, voce: voceNuova, avvisoRegistro: avviso };
    });
  }

  /* Il ripristino mirato (passo 23): riporta i valori di prima della voce
   * DETTA, non dell'ultima. La voce nuova porta annullaDi, la storia resta
   * intera e niente si cancella. */
  function annullaVoce(idVoceCercato) {
    return coda.esegui("registro", async () => {
      const registro = await conScadenza(leggiZonaB(db, uid, "registro"), "la lettura del registro");
      const cercata = String(idVoceCercato == null ? "" : idVoceCercato);
      const voce = (Array.isArray(registro) ? registro : [])
        .filter((d) => d && d.dati && String((d.dati && d.dati.idVoce) || d.id || "") === cercata)
        .map((d) => Object.assign({}, d.dati, { idVoce: String(d.dati.idVoce || d.id || "") }))[0] || null;
      if (!voce) return { ok: false, motivo: "nel registro non c'e' la voce " + cercata + ": non ho scritto niente" };
      const giaRifatta = (Array.isArray(registro) ? registro : [])
        .some((d) => d && d.dati && String(d.dati.annullaDi || "") === cercata);
      if (giaRifatta) return { ok: false, motivo: "la voce " + cercata + " e' gia' stata annullata: non ho scritto niente" };
      const idScheda = documentoScheda(voce.scheda);
      if (!idScheda) return { ok: false, motivo: "la voce del registro non porta a una scheda di B · " + schedaNonTrovata(voce.scheda) };
      const letto = await leggiSchedaB(db, uid, idScheda);
      if (!letto || !letto.esiste) return { ok: false, motivo: "la scheda non e' piu' in B" };
      const esito = annullaModifica(letto.dati, voce, { quando: quando(), uid: uid });
      if (!esito.ok) return { ok: false, motivo: esito.motivo };
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, idScheda, esito.dati, versioneDi(letto.dati)), "la scrittura della scheda");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      versioni[idScheda] = versioneDi(esito.dati);
      ultima = ultimaAnnullabile(registro.concat([{ id: esito.voce.idVoce, dati: esito.voce }]));
      return { ok: true, voce: esito.voce, avvisoRegistro: avvisoVoce };
    });
  }


  /* ---------- PASSO 43 (30/11/2026) — «⭐ Salva in Libreria» --------------
   * Alice: «i tasti copia da un altro programma e salva in libreria non
   * scrivono, non fanno niente». Erano segnaposto.
   *
   * Il programma aperto diventa uno SCHELETRO nella raccolta `scheletri` che
   * esiste gia' (le regole Firestore di Alice la coprono): la stessa macchina
   * di «Salva come scheletro» di una scheda, con la stessa lista chiusa dei
   * campi (niente carichi, niente Logbook). Le schede restano scritte nella
   * struttura, cosi' la pagina Scheletri le mostra.
   *
   * Una voce di registro (tipo `scheletro-programma`) e l'Annulla che toglie
   * lo scheletro appena salvato.
   */
  function salvaProgrammaInLibreria(richiesta) {
    const r = richiesta && typeof richiesta === "object" ? richiesta : {};
    const schede = Array.isArray(r.schede) ? r.schede : [];
    const nome = String(r.nome == null ? "" : r.nome).trim();
    const documento = scheletroDaProgramma(schede, { nome: nome, quando: adesso() });
    if (!documento.esercizi.length) {
      return Promise.resolve({ ok: false, motivo: "questo programma non ha schede leggibili: non c'e' niente da salvare in Scheletri" });
    }
    return coda.esegui("scheletri", async () => {
      const id = "skp-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
      try {
        await conScadenza(salvaScheletroConVersione(db, uid, id, documento), "la scrittura dello scheletro");
      } catch (e) {
        return { ok: false, motivo: (e && e.message) || "la scrittura dello scheletro non e' passata" };
      }
      const idVoce = quando();
      const voce = {
        idVoce: idVoce,
        quando: idVoce,
        tipo: "scheletro-programma",
        origine: "libreria-programma",
        scheda: "",
        codice: "",
        esercizio: "",
        idEsercizio: "",
        settimana: null,
        campo: "salva-in-libreria",
        prima: null,
        dopo: { scheletro: id, nome: documento.nome, schede: documento.schede.length, esercizi: documento.esercizi.length },
        dopoTesto: "programma salvato in Scheletri come \u00ab" + documento.nome + "\u00bb",
        scheletro: id,
        nome: documento.nome
      };
      const avvisoVoce = await scriviVoceSicura(voce);
      ultima = voce;
      return {
        ok: true,
        voce: voce,
        scheletro: id,
        nome: documento.nome,
        esercizi: documento.esercizi.length,
        schede: documento.schede.length,
        testo: "salvato in Scheletri come \u00ab" + documento.nome + "\u00bb",
        avvisoRegistro: avvisoVoce
      };
    });
  }

  /* L'Annulla dello scheletro: lo toglie dalla raccolta. Non tocca schede ne'
  programma. */
  async function annullaScheletroProgramma(voce) {
    const id = String((voce && voce.scheletro) || "").trim();
    if (!id) return { ok: false, motivo: "la voce del registro non dice quale scheletro togliere: non ho fatto niente" };
    const letto = await leggiScheletroB(db, uid, id);
    if (!letto || !letto.esiste) return { ok: false, motivo: "lo scheletro non e' piu' in Scheletri: niente da togliere" };
    try {
      await conScadenza(eliminaScheletroB(db, uid, id), "la rimozione dello scheletro");
    } catch (e) {
      return { ok: false, motivo: (e && e.message) || "la rimozione dello scheletro non e' passata" };
    }
    const quandoOra = quando();
    const voceNuova = {
      idVoce: quandoOra,
      quando: quandoOra,
      tipo: "annulla-modifica",
      origine: "annullamento-in-B",
      annullaDi: String((voce && voce.idVoce) || ""),
      scheda: "",
      codice: "",
      esercizio: "",
      idEsercizio: "",
      settimana: null,
      campo: "salva-in-libreria",
      prima: null,
      dopo: null,
      dopoTesto: "scheletro \u00ab" + String((voce && voce.nome) || "") + "\u00bb tolto da Scheletri"
    };
    const avvisoVoce = await scriviVoceSicura(voceNuova);
    ultima = voceNuova;
    return {
      ok: true,
      voce: voceNuova,
      testo: "scheletro \u00ab" + String((voce && voce.nome) || "") + "\u00bb tolto da Scheletri",
      avvisoRegistro: avvisoVoce
    };
  }

  /* PASSO 43 — «Copia da un altro programma»: la stessa macchina della copia
   * fra due schede, con due regole in piu' chieste da Alice:
   *  - si copia SEMPRE (mai spostare: l'altro programma non si tocca);
   *  - le righe si ACCODANO in fondo: nessuna riga esistente si tocca, e un
   *    nome gia' presente si aggiunge ugualmente invece di sostituire. */
  function copiaDaAltroProgramma(richiesta) {
    const r = richiesta && typeof richiesta === "object" ? richiesta : {};
    return copiaEsercizi(Object.assign({}, r, { modo: "copia", doppioni: "aggiungi" }));
  }

  /* PASSO 4b — copia (o sposta) esercizi fra due schede dello stesso
   * programma. Tocca due documenti: prima la destinazione, poi la partenza
   * (solo per lo sposta). Una sola voce di registro per tutta l'operazione,
   * e un solo Annulla che rimette tutti e due i lati. */
  function copiaEsercizi(richiesta) {
    const r = richiesta || {};
    const idPart = String(r.idSchedaPartenza == null ? "" : r.idSchedaPartenza).trim();
    const idDest = String(r.idSchedaDestinazione == null ? "" : r.idSchedaDestinazione).trim();
    if (!idPart || !idDest) return Promise.resolve({ ok: false, motivo: "la pagina non ha passato le due schede: non ho scritto niente" });
    if (idPart === idDest) return Promise.resolve({ ok: false, motivo: "la scheda di partenza e quella di destinazione sono la stessa: scegline un'altra" });
    /* Passo 43 — la copia da un altro programma porta il DOCUMENTO della
     * scheda: con due programmi che hanno entrambi una «sh-A», l'id della
     * scheda non basta a capire quale documento leggere. Se il documento
     * indicato c'e' fra quelli letti, vince lui; altrimenti la mappa. */
    const docChiesto = (nome) => {
      const k = String(r[nome] == null ? "" : r[nome]).trim();
      return k && documenti.some((x) => x && String(x.id || "") === k) ? k : "";
    };
    const docPart = docChiesto("documentoPartenza") || documentoScheda(idPart);
    const docDest = docChiesto("documentoDestinazione") || documentoScheda(idDest);
    if (!docPart) return Promise.resolve({ ok: false, motivo: "scheda di partenza non trovata in B · " + schedaNonTrovata(idPart) });
    if (!docDest) return Promise.resolve({ ok: false, motivo: "scheda di destinazione non trovata in B · " + schedaNonTrovata(idDest) });
    return coda.esegui("programma", async () => {
      const lettoP = await conScadenza(leggiSchedaB(db, uid, docPart), "la lettura della scheda di partenza");
      if (!lettoP || !lettoP.esiste) return { ok: false, motivo: "la scheda di partenza non e' ancora in B: fai prima la copia" };
      const lettoD = await conScadenza(leggiSchedaB(db, uid, docDest), "la lettura della scheda di destinazione");
      if (!lettoD || !lettoD.esiste) return { ok: false, motivo: "la scheda di destinazione non e' ancora in B: fai prima la copia" };
      const esito = applicaCopiaEsercizi(lettoP.dati, lettoD.dati, Object.assign({}, r, {
        idSchedaPartenza: idPart,
        idSchedaDestinazione: idDest,
        documentoPartenza: docPart,
        documentoDestinazione: docDest
      }), { quando: quando(), uid: uid });
      if (!esito.ok) return esito;

      /* Prima la destinazione: se questa non passa, in partenza non e' stato
       * tolto niente e la copia non esiste. */
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, docDest, esito.datiDestinazione, versioneDi(lettoD.dati)), "la scrittura della scheda di destinazione");
      } catch (e) {
        return { ok: false, motivo: (e && e.message ? e.message : "scrittura non riuscita") + " · non ho toccato la scheda di partenza" };
      }
      versioni[docDest] = versioneDi(esito.datiDestinazione);

      /* Poi la partenza, solo per lo sposta. Se questa non passa la copia
       * resta buona, e lo dico con parole che non si possono leggere male. */
      if (esito.datiPartenza !== lettoP.dati) {
        try {
          await conScadenza(salvaSchedaConVersione(db, uid, docPart, esito.datiPartenza, versioneDi(lettoP.dati)), "la scrittura della scheda di partenza");
        } catch (e) {
          await scriviVoceSicura(esito.voce);
          ultima = esito.voce;
          return { ok: false, copiaResta: true, testo: esito.testo, motivo: "esercizi copiati ma non tolti dalla scheda di partenza" };
        }
        versioni[docPart] = versioneDi(esito.datiPartenza);
      }

      const avvisoVoce = await scriviVoceSicura(esito.voce);
      ultima = esito.voce;
      return {
        ok: true,
        testo: esito.testo,
        conto: esito.conto,
        voce: esito.voce,
        gruppiTagliati: esito.gruppiTagliati,
        avvisoRegistro: avvisoVoce
      };
    });
  }

  /* L'Annulla che tocca due documenti: rimette l'elenco di prima dove la
   * voce lo porta. Se una delle due meta' non passa lo dice, e la voce nuova
   * racconta quante ne sono state rimesse. */
  async function annullaCopia(voce) {
    const quandoOra = quando();
    const documentiVoce = voce && voce.prima && Array.isArray(voce.prima.documenti) ? voce.prima.documenti : [];
    if (!documentiVoce.length) return { ok: false, motivo: "la voce del registro non porta le schede da rimettere: non ho scritto niente" };
    const rimessi = [];
    const falliti = [];
    for (let i = 0; i < documentiVoce.length; i += 1) {
      const d = documentiVoce[i];
      const idDoc = String((d && d.documento) || "");
      const letto = await leggiSchedaB(db, uid, idDoc);
      if (!letto || !letto.esiste) { falliti.push(idDoc); continue; }
      const esito = rimettiElencoEsercizi(letto.dati, d.esercizi, quandoOra, uid, "esercizi rimessi com'erano");
      if (!esito.ok) { falliti.push(idDoc); continue; }
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, idDoc, esito.dati, versioneDi(letto.dati)), "la scrittura della scheda");
      } catch (e) {
        falliti.push(idDoc);
        continue;
      }
      versioni[idDoc] = versioneDi(esito.dati);
      rimessi.push(idDoc);
    }
    if (!rimessi.length) return { ok: false, motivo: "non sono riuscito a rimettere nessuna delle schede toccate: non ho scritto la voce del registro" };
    const testoEsito = falliti.length
      ? "esercizi rimessi in " + rimessi.length + " schede su " + documentiVoce.length + ": " + falliti.length + " non si sono potute rimettere"
      : "esercizi rimessi com'erano";
    const voceNuova = {
      idVoce: idVoceRegistro(quandoOra),
      quando: quandoOra,
      tipo: "annulla-modifica",
      origine: "annullamento-in-B",
      annullaDi: String(voce.idVoce || ""),
      scheda: "",
      codice: "",
      esercizio: "",
      idEsercizio: "",
      settimana: null,
      campo: "copia-esercizi",
      prima: null,
      dopo: null,
      dopoTesto: testoEsito
    };
    const voceBuona = voceNuova;
    const avvisoVoce = await scriviVoceSicura(voceBuona);
    ultima = voceBuona;
    return { ok: true, voce: voceBuona, quante: rimessi.length, falliti: falliti, testo: testoEsito, avvisoRegistro: avvisoVoce };
  }

  /* Il conto che si legge nella conferma. Senza id: tutto il programma. */
  function conta(idScheda) {
    const k = String(idScheda == null ? "" : idScheda).trim();
    if (k) {
      const idDoc = documentoScheda(k);
      const d = documenti.filter((x) => x && String(x.id || "") === idDoc)[0] || null;
      const conto = contaScheda(d ? d.dati : null, apertura[idDoc] || null);
      /* Passo 20 — anche le serie scritte, per la conferma del cestino. */
      conto.serie = serieDellaScheda(d ? d.dati : null);
      return conto;
    }
    const tot = { codice: "", schede: 0, esercizi: 0, tecniche: 0, righe: 0, modifiche: 0 };
    documenti.forEach((x) => {
      const c = contaScheda(x && x.dati, apertura[String((x && x.id) || "")] || null);
      if (!c.righe) return;
      tot.schede += 1;
      tot.esercizi += c.esercizi;
      tot.tecniche += c.tecniche;
      tot.righe += c.righe;
      tot.modifiche += c.modifiche;
    });
    return tot;
  }

  /* «Svuota tutto il programma»: una voce sola per tutte le schede. Se una
   * scrittura si ferma a metà lo dice e non scrive la voce: le schede già
   * svuotate restano senza annulla, e questo si dichiara invece di tacere. */
  function svuotaProgrammaIntero() {
    return coda.esegui("registro", async () => {
      const quandoOra = quando();
      const letti = [];
      for (let i = 0; i < documenti.length; i += 1) {
        const id = String((documenti[i] && documenti[i].id) || "");
        if (!id) continue;
        const letto = await leggiSchedaB(db, uid, id);
        if (letto && letto.esiste) letti.push({ id: id, dati: letto.dati });
      }
      const esito = svuotaProgramma(letti, {}, { quando: quandoOra, uid: uid });
      if (!esito.ok) return esito;
      const scritte = [];
      for (let i = 0; i < esito.schede.length; i += 1) {
        const t = esito.schede[i];
        try {
          await conScadenza(salvaSchedaConVersione(db, uid, t.documento, t.dati, t.versionePrima), "la scrittura della scheda");
        } catch (e) {
          return { ok: false, motivo: (e && e.message ? e.message : "scrittura non riuscita") + " · fermato dopo " + scritte.length + " schede su " + esito.schede.length + ": la voce di registro non e' scritta" };
        }
        versioni[t.documento] = versioneDi(t.dati);
        scritte.push(t.documento);
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      ultima = esito.voce;
      return { ok: true, voce: esito.voce, quanto: esito.quanto, avvisoRegistro: avvisoVoce };
    });
  }

  /* L'annulla di una voce che tocca più schede. */
  async function annullaPiuSchede(voce) {
    const quandoOra = quando();
    const scritte = [];
    for (let i = 0; i < voce.schede.length; i += 1) {
      const s = voce.schede[i];
      const letto = await leggiSchedaB(db, uid, s.documento);
      if (!letto || !letto.esiste) continue;
      const esito = annullaModifica(letto.dati, { tipo: "svuota-programma", prima: s.prima, idVoce: voce.idVoce, scheda: s.scheda, campo: "scheda" }, { quando: quandoOra, uid: uid });
      if (!esito.ok) continue;
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, s.documento, esito.dati, versioneDi(letto.dati)), "la scrittura della scheda");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      versioni[s.documento] = versioneDi(esito.dati);
      scritte.push(s.documento);
    }
    if (!scritte.length) return { ok: false, motivo: "non c'e' nessuna scheda da rimettere com'era" };
    const voceNuova = {
      idVoce: idVoceRegistro(quandoOra),
      quando: quandoOra,
      tipo: "annulla-modifica",
      origine: "annullamento-in-B",
      annullaDi: String(voce.idVoce || ""),
      scheda: "",
      codice: "",
      esercizio: "",
      idEsercizio: "",
      settimana: null,
      campo: "programma",
      prima: null,
      dopo: null,
      dopoTesto: "programma rimesso com'era"
    };
    const avvisoVoce = await scriviVoceSicura(voceNuova);
    ultima = voceNuova;
    return { ok: true, voce: voceNuova, quante: scritte.length, avvisoRegistro: avvisoVoce };
  }

  /* B.21 PASSO 2a — «Attiva»: il programma scelto diventa attivo in B e
   * l'altro attivo smette di esserlo. Si scrive SOLO in bdB_atleti: il
   * telefono di oggi legge A, e la conferma in pagina lo dichiara. La
   * scrittura del prescelto e' l'ultima (vedi pianificaAttivazione): se
   * qualcosa si ferma prima, non restano due attivi. */
  function attivaProgramma(idProgramma) {
    return coda.esegui("programma", async () => {
      const letti = await conScadenza(leggiZonaB(db, uid, "programmi"), "la lettura dei programmi");
      const elenco = (Array.isArray(letti) ? letti : []).map((d) => Object.assign({}, d.dati || {}, { id: String(d.id), idInterno: String((d.dati && d.dati.programMeta && d.dati.programMeta.id) || (d.dati && d.dati.program && d.dati.program.id) || "") }));
      const piano = pianificaAttivazione(elenco, idProgramma, { quando: quando() });
      if (!piano.ok) return piano;
      if (piano.gia) return { ok: true, gia: true, testo: piano.testo, nome: piano.nome };
      const scritti = [];
      for (let i = 0; i < piano.daScrivere.length; i += 1) {
        const t = piano.daScrivere[i];
        const letto = await conScadenza(leggiProgrammaB(db, uid, t.id), "la lettura del programma");
        if (!letto || !letto.esiste) {
          return { ok: false, motivo: "il programma " + t.id + " non e' piu' in B: non ho scritto niente oltre a " + scritti.length + " programmi" };
        }
        try {
          await conScadenza(salvaProgrammaConVersione(db, uid, t.id, t.dati, Number(letto.dati.versione) || 0), "la scrittura del programma");
        } catch (e) {
          return { ok: false, motivo: (e && e.message ? e.message : "scrittura non riuscita") + " · fermato dopo " + scritti.length + " programmi: la voce di registro non e' scritta" };
        }
        scritti.push(t.id);
      }
      const avvisoVoce = await scriviVoceSicura(piano.voce);
      ultima = piano.voce;
      return { ok: true, gia: false, nome: piano.nome, altri: piano.altri, voce: piano.voce, avvisoRegistro: avvisoVoce, testo: piano.testo };
    });
  }

  /* B.21 PASSO 2c \u2014 \u00abMetti in bozza\u00bb: il programma attivo diventa una bozza
   * in B, e nessun altro programma viene toccato. Stessa forma di
   * `attivaProgramma`: una scrittura, una voce di registro, l'Annulla che
   * rimette status/active/updatedAt di prima (vedi annullaAttivazione).
   */
  function mettiInBozza(idProgramma) {
    return coda.esegui("programma", async () => {
      const letti = await conScadenza(leggiZonaB(db, uid, "programmi"), "la lettura dei programmi");
      const elenco = (Array.isArray(letti) ? letti : []).map((d) => Object.assign({}, d.dati || {}, { id: String(d.id), idInterno: String((d.dati && d.dati.programMeta && d.dati.programMeta.id) || (d.dati && d.dati.program && d.dati.program.id) || "") }));
      const piano = pianificaBozza(elenco, idProgramma, { quando: quando() });
      if (!piano.ok) return piano;
      if (piano.gia) return { ok: true, gia: true, testo: piano.testo, nome: piano.nome };
      const scritti = [];
      for (let i = 0; i < piano.daScrivere.length; i += 1) {
        const t = piano.daScrivere[i];
        const letto = await conScadenza(leggiProgrammaB(db, uid, t.id), "la lettura del programma");
        if (!letto || !letto.esiste) {
          return { ok: false, motivo: "il programma " + t.id + " non e' piu' in B: non ho scritto niente" };
        }
        try {
          await conScadenza(salvaProgrammaConVersione(db, uid, t.id, t.dati, Number(letto.dati.versione) || 0), "la scrittura del programma");
        } catch (e) {
          return { ok: false, motivo: (e && e.message ? e.message : "scrittura non riuscita") + " \u00b7 fermato dopo " + scritti.length + " programmi: la voce di registro non e' scritta" };
        }
        scritti.push(t.id);
      }
      const avvisoVoce = await scriviVoceSicura(piano.voce);
      ultima = piano.voce;
      return { ok: true, gia: false, nome: piano.nome, voce: piano.voce, avvisoRegistro: avvisoVoce, testo: piano.testo };
    });
  }

  /* L'annulla dell'attivazione: si rimettono i programmi come stavano, e la
   * storia prende una voce nuova (niente si cancella). */
  async function annullaAttivazione(voce) {
    const quandoOra = quando();
    const letti = await conScadenza(leggiZonaB(db, uid, "programmi"), "la lettura dei programmi");
    const elenco = (Array.isArray(letti) ? letti : []).map((d) => Object.assign({}, d.dati || {}, { id: String(d.id), idInterno: String((d.dati && d.dati.programMeta && d.dati.programMeta.id) || (d.dati && d.dati.program && d.dati.program.id) || "") }));
    const piano = pianificaRipristino(voce, elenco);
    if (!piano.ok) return { ok: false, motivo: "i programmi da rimettere non sono piu' in B: non ho scritto niente" };
    const scritti = [];
    for (let i = 0; i < piano.daScrivere.length; i += 1) {
      const t = piano.daScrivere[i];
      const letto = await conScadenza(leggiProgrammaB(db, uid, t.id), "la lettura del programma");
      if (!letto || !letto.esiste) continue;
      try {
        await conScadenza(salvaProgrammaConVersione(db, uid, t.id, t.dati, Number(letto.dati.versione) || 0), "la scrittura del programma");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      scritti.push(t.id);
    }
    if (!scritti.length) return { ok: false, motivo: "non c'e' nessun programma da rimettere com'era" };
    const voceNuova = {
      idVoce: idVoceRegistro(quandoOra),
      quando: quandoOra,
      tipo: "annulla-modifica",
      origine: "annullamento-in-B",
      annullaDi: String(voce.idVoce || ""),
      scheda: "",
      codice: "",
      esercizio: "",
      idEsercizio: "",
      settimana: null,
      campo: "programma",
      prima: null,
      dopo: null,
      dopoTesto: String(voce.tipo || "") === TIPO_VOCE_BOZZA ? "programma in bozza rimesso com'era" : "programma attivo rimesso com'era"
    };
    const avvisoVoce = await scriviVoceSicura(voceNuova);
    ultima = voceNuova;
    return { ok: true, voce: voceNuova, quante: scritti.length, avvisoRegistro: avvisoVoce };
  }

  /* ---------- 4d: sett./scarico a TUTTE le schede ---------------------- */

  /* Le schede vere di B, senza le archiviate. Nessuna scrittura. */
  function schedeDiB() {
    return conScadenza(leggiZonaB(db, uid, "schede"), "la lettura delle schede").then((letti) => (Array.isArray(letti) ? letti : [])
      .map((d) => ({ id: String(d.id), dati: (d && d.dati) || {} }))
      .filter((s) => s.dati.kind !== "archived" && s.id.indexOf("program-v2-archived-") !== 0));
  }

  /* Solo lettura: i numeri che la conferma mostra prima di scrivere. */
  function proponiScaricoTutte(richiesta) {
    return schedeDiB().then((schede) => pianificaScaricoTutte(schede, richiesta || {}, { quando: quando() }));
  }

  /* La scrittura: una scheda alla volta, tutte sotto UNA voce di registro.
   * Ogni scheda passa dal suo cambiaPianoScheda (che sa gia' segnare la
   * settimana come deload) e dalla guardia di versione. Se una si ferma, le
   * precedenti restano scritte e la voce NON si scrive: lo si dice. */
  function applicaScaricoTutte(richiesta) {
    const r = richiesta || {};
    return coda.esegui("programma", async () => {
      const schede = await schedeDiB();
      const piano = pianificaScaricoTutte(schede, r, { quando: quando() });
      if (!piano.ok) return piano;
      if (piano.gia) return { ok: true, gia: true, testo: piano.testo, quante: 0, saltate: piano.saltate };
      const quandoOra = quando();
      const voci = [];
      const scritte = [];
      for (let i = 0; i < piano.daToccare.length; i += 1) {
        const t = piano.daToccare[i];
        const idDoc = documentoScheda(t.id) || t.id;
        const letto = await conScadenza(leggiSchedaB(db, uid, idDoc), "la lettura della scheda");
        if (!letto || !letto.esiste) {
          return { ok: false, motivo: "la scheda " + t.codice + " non e' in B \u00b7 fermato dopo " + scritte.length + " schede: la voce di registro non e' scritta" };
        }
        const esito = cambiaPianoScheda(letto.dati, {
          campo: "scarico", idScheda: idDoc, codice: t.codice,
          settimana: piano.settimana, volume: piano.volume
        }, { quando: quandoOra, uid: uid });
        if (!esito.ok) {
          return { ok: false, motivo: "scheda " + t.codice + ": " + esito.motivo + " \u00b7 fermato dopo " + scritte.length + " schede" };
        }
        try {
          await conScadenza(salvaSchedaConVersione(db, uid, idDoc, esito.dati, versioneDi(letto.dati)), "la scrittura della scheda");
        } catch (e) {
          return { ok: false, motivo: (e && e.message ? e.message : "scrittura non riuscita") + " \u00b7 fermato dopo " + scritte.length + " schede" };
        }
        versioni[idDoc] = versioneDi(esito.dati);
        if (esito.voce) voci.push(esito.voce);
        scritte.push(idDoc);
      }
      const voce = {
        idVoce: idVoceRegistro(quandoOra),
        quando: quandoOra,
        tipo: TIPO_VOCE_SCARICO_TUTTE,
        origine: "modifica-fatta-in-B",
        scheda: "",
        codice: "",
        esercizio: "",
        idEsercizio: "",
        settimana: piano.settimana,
        campo: "applica-scarico-tutte",
        volume: piano.volume,
        schede: scritte.slice(),
        voci: voci,
        dopoTesto: piano.testo
      };
      const avvisoVoce = await scriviVoceSicura(voce);
      ultima = voce;
      return {
        ok: true, gia: false, testo: piano.testo, quante: scritte.length,
        saltate: piano.saltate, voce: voce, avvisoRegistro: avvisoVoce
      };
    });
  }

  /* Un solo Annulla per tutte: ogni scheda torna com'era con la sua voce
   * figlia (annullaModifica sa gia' rimettere lo scarico di una scheda). */
  async function annullaScaricoTutte(voce) {
    const quandoOra = quando();
    const figlie = Array.isArray(voce && voce.voci) ? voce.voci : [];
    if (!figlie.length) return { ok: false, motivo: "la voce del registro non porta le schede da rimettere: non ho scritto niente" };
    const rimesse = [];
    const fallite = [];
    for (let i = 0; i < figlie.length; i += 1) {
      const figlia = figlie[i] || {};
      const idDoc = documentoScheda(String(figlia.scheda || "")) || String(figlia.scheda || "");
      if (!idDoc) { fallite.push(String(figlia.codice || "?")); continue; }
      const letto = await conScadenza(leggiSchedaB(db, uid, idDoc), "la lettura della scheda");
      if (!letto || !letto.esiste) { fallite.push(String(figlia.codice || idDoc)); continue; }
      const esito = annullaModifica(letto.dati, figlia, { quando: quandoOra, uid: uid });
      if (!esito || !esito.ok) { fallite.push(String(figlia.codice || idDoc)); continue; }
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, idDoc, esito.dati, versioneDi(letto.dati)), "la scrittura della scheda");
      } catch (e) {
        fallite.push(String(figlia.codice || idDoc));
        continue;
      }
      versioni[idDoc] = versioneDi(esito.dati);
      rimesse.push(idDoc);
    }
    if (!rimesse.length) return { ok: false, motivo: "non sono riuscito a rimettere nessuna scheda: non ho scritto la voce del registro" };
    const testoEsito = fallite.length
      ? "scarico rimesso in " + rimesse.length + " schede su " + figlie.length + ": " + fallite.length + " non si sono potute rimettere"
      : (rimesse.length === 1 ? "scarico rimesso com'era in 1 scheda" : "scarico rimesso com'era in " + rimesse.length + " schede");
    const voceNuova = {
      idVoce: idVoceRegistro(quandoOra),
      quando: quandoOra,
      tipo: "annulla-modifica",
      origine: "annullamento-in-B",
      annullaDi: String(voce.idVoce || ""),
      scheda: "",
      codice: "",
      esercizio: "",
      idEsercizio: "",
      settimana: null,
      campo: "applica-scarico-tutte",
      prima: null,
      dopo: null,
      dopoTesto: testoEsito
    };
    const avvisoVoce = await scriviVoceSicura(voceNuova);
    ultima = voceNuova;
    return { ok: true, voce: voceNuova, quante: rimesse.length, fallite: fallite, testo: testoEsito, avvisoRegistro: avvisoVoce };
  }

  /* ---------- La nota della scheda (passo 20) ------------------------------
   * La stessa strada di un campo della testata, ma sul documento della scheda:
   * si rilegge, si controlla la versione, si scrive con versione +1 e la voce
   * del registro (quindi l'Annulla). Il testo si scrive dentro `sheet`, dove
   * la lettura lo cerca: un livello piu' su «riusciva» e non si vedeva.
   */
  function notaScheda(richiesta) {
    const r = richiesta || {};
    const idChiesto = String(r.idScheda == null ? "" : r.idScheda).trim();
    if (!idChiesto) return Promise.resolve({ ok: false, motivo: "la pagina non ha passato la scheda: non ho scritto niente" });
    const idScheda = documentoScheda(idChiesto);
    if (!idScheda) return Promise.resolve({ ok: false, motivo: "scheda non riconosciuta in B · " + schedaNonTrovata(idChiesto) });
    return coda.esegui("scheda:" + idScheda, async () => {
      const letto = await conScadenza(leggiSchedaB(db, uid, idScheda), "la lettura della scheda");
      if (!letto || !letto.esiste) return { ok: false, motivo: "la scheda non e' ancora in B: fai prima la copia" };
      const attesa = versioni[idScheda] == null ? versioneDi(letto.dati) : versioni[idScheda];
      const esito = cambiaNotaScheda(letto.dati, r, { quando: quando(), uid: uid });
      if (!esito.ok) return esito;
      if (versioneDi(letto.dati) !== attesa) {
        return { ok: false, motivo: "la scheda e' cambiata nel frattempo (versione " + versioneDi(letto.dati) + " invece di " + attesa + "): non ho scritto niente" };
      }
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, idScheda, esito.dati, attesa), "la scrittura della scheda");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      versioni[idScheda] = versioneDi(esito.dati);
      ultima = esito.voce;
      return { ok: true, voce: esito.voce, versione: versioni[idScheda], avvisoRegistro: avvisoVoce };
    });
  }

  /* ---------- Togliere una scheda dal programma (passo 20) -----------------
   * La scheda esce dal programma, il documento resta: nessuna cancellazione.
   * Qui si conta anche quello che la conferma dice («quante schede restano»),
   * cosi' l'ultima scheda non si toglie nemmeno se il tasto fosse rimasto
   * acceso da una pagina vecchia.
   */
  function togliScheda(richiesta) {
    const r = richiesta || {};
    const idChiesto = String(r.idScheda == null ? "" : r.idScheda).trim();
    if (!idChiesto) return Promise.resolve({ ok: false, motivo: "la pagina non ha passato la scheda: non ho scritto niente" });
    const idScheda = documentoScheda(idChiesto);
    if (!idScheda) return Promise.resolve({ ok: false, motivo: "scheda non riconosciuta in B · " + schedaNonTrovata(idChiesto) });
    return coda.esegui("scheda:" + idScheda, async () => {
      const letto = await conScadenza(leggiSchedaB(db, uid, idScheda), "la lettura della scheda");
      if (!letto || !letto.esiste) return { ok: false, motivo: "la scheda non e' piu' in B: niente da togliere" };
      /* Quante schede attive restano in QUESTO programma, contate adesso sui
       * documenti letti (una foto vecchia non conta): se e' l'ultima, no. */
      const programma = String(r.idProgramma == null ? "" : r.idProgramma).trim();
      /* Quante schede ATTIVE ha il programma adesso, questa compresa. */
      const attive = documenti.filter((d) => {
        const dati = (d && d.dati) || {};
        if (!d || !d.id) return false;
        if (!dati.sheet || typeof dati.sheet !== "object") return false;
        if (dati.kind === "archived" || dati.archivedAt || dati.toltoDalProgramma) return false;
        return String(dati.programId || "") === programma;
      }).length;
      const attesa = versioni[idScheda] == null ? versioneDi(letto.dati) : versioni[idScheda];
      const esito = togliSchedaDalProgramma(letto.dati, Object.assign({}, r, {
        idDocumento: idScheda,
        schedeAttive: attive
      }), { quando: quando(), uid: uid });
      if (!esito.ok) return esito;
      if (versioneDi(letto.dati) !== attesa) {
        return { ok: false, motivo: "la scheda e' cambiata nel frattempo (versione " + versioneDi(letto.dati) + " invece di " + attesa + "): non ho scritto niente" };
      }
      try {
        await conScadenza(salvaSchedaConVersione(db, uid, idScheda, esito.dati, attesa), "la scrittura della scheda");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      versioni[idScheda] = versioneDi(esito.dati);
      ultima = esito.voce;
      return {
        ok: true,
        voce: esito.voce,
        versione: versioni[idScheda],
        testo: "scheda " + (esito.codice || "") + " tolta dal programma" + (esito.nome ? " · «" + esito.nome + "»" : ""),
        schedeAttive: attive,
        avvisoRegistro: avvisoVoce
      };
    });
  }

  /* ---------- Eliminare un programma (passo 25) ---------------------------
   * Il documento del programma NON si cancella: prende il marchio
   * `eliminato` (+ quando e chi), versione +1 e la voce di registro. Da quel
   * momento la lettura lo salta, quindi sparisce da Archivio, Cambia,
   * Confronto e Prospetto. Il programma in uso si rifiuta qui, sui dati letti
   * adesso (una riga rimasta aperta da una pagina vecchia non basta).
   */
  function eliminaProgramma(richiesta) {
    const r = richiesta || {};
    const idDocumento = String(r.idDocumento == null ? "" : r.idDocumento).trim();
    if (!idDocumento) return Promise.resolve({ ok: false, motivo: "la pagina non ha passato il documento del programma: non ho scritto niente" });
    return coda.esegui("programma", async () => {
      const letto = await conScadenza(leggiProgrammaB(db, uid, idDocumento), "la lettura del programma");
      if (!letto || !letto.esiste) return { ok: false, motivo: "il programma non e' in B: niente da eliminare" };
      /* Il documento deve essere DAVVERO quello del programma chiesto: se non
       * lo e', non si tocca niente invece di marcare un altro. */
      const dati = letto.dati || {};
      const meta = (dati.programMeta && typeof dati.programMeta === "object") ? dati.programMeta
        : (dati.program && typeof dati.program === "object" ? dati.program : dati);
      const idChiesto = String(r.idProgramma == null ? "" : r.idProgramma).trim();
      const idDel = String((meta && meta.id) || dati.programId || "").trim();
      if (idChiesto && idDel && idChiesto !== idDel) {
        return { ok: false, motivo: "il documento non e' quello del programma «" + idChiesto + "»: non ho scritto niente" };
      }
      const esito = eliminaProgrammaDocumento(dati, Object.assign({}, r, {
        idDocumento: idDocumento,
        attivo: r.attivo === true
      }), { quando: quando(), uid: uid });
      if (!esito.ok) return esito;
      try {
        await conScadenza(salvaProgrammaConVersione(db, uid, idDocumento, esito.dati, Number(dati.versione) || 0), "la scrittura del programma");
      } catch (e) {
        return { ok: false, motivo: e && e.message ? e.message : "scrittura non riuscita" };
      }
      const avvisoVoce = await scriviVoceSicura(esito.voce);
      ultima = esito.voce;
      return {
        ok: true,
        voce: esito.voce,
        testo: "programma" + (esito.nome ? " «" + esito.nome + "»" : "") + " eliminato: sparisce da tutte le viste, il documento resta in B",
        avvisoRegistro: avvisoVoce
      };
    });
  }

  return {
    attivo: true,
    conta: conta,
    svuotaProgramma: svuotaProgrammaIntero,
    attivaProgramma: attivaProgramma,
    mettiInBozza: mettiInBozza,
    eliminaProgramma: eliminaProgramma,
    get annullabile() { return Boolean(ultima); },
    get ultima() { return ultima; },
    modifica: modifica,
    testataProgramma: testataProgramma,
    progressioniLibreria: progressioniLibreria,
    preferenzeLibreria: preferenzeLibreria,
    migraProgressioniCustom: migraProgressioniCustom,
    notaScheda: notaScheda,
    /* L'avviso «questa scheda è in due documenti»: la riga di stato lo mostra. */
    avvisoSchedaDoppia: avvisoSchedaDoppia,
    /* L'avviso «questa scheda è in due documenti»: la riga di stato lo mostra. */

    togliScheda: togliScheda,
    copiaEsercizi: copiaEsercizi,
    copiaDaAltroProgramma: copiaDaAltroProgramma,
    salvaProgrammaInLibreria: salvaProgrammaInLibreria,
    proponiScaricoTutte: proponiScaricoTutte,
    applicaScaricoTutte: applicaScaricoTutte,
    annulla: annulla,
    annullaVoce: annullaVoce
  };
}
