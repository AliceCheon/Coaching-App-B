/* Barbell Diva B — passo 68: portare lo storico di Barbell Diva A dentro B.
 *
 * Il perimetro è chiuso e sta tutto qui:
 *   - si importano SOLO sedute, e solo come documenti con id `a-…`;
 *   - si scrive SOLO `bdB_atleti/{uid}/sedute` (la sottoraccolta che il
 *     Logbook legge: SOTTO_B.sedute, «sedute»), mai altro;
 *   - la scrittura vera la fa comune/scritture-b.js (copiaSeduta /
 *     eliminaSeduta): questo modulo non tocca il database e non contiene
 *     nessun verbo di scrittura. Tutto quello che serve al database arriva
 *     come funzione (`scrivi`, `elimina`), così le prove possono contare le
 *     chiamate senza rete e senza cloud.
 *
 * Le due forme del file di A:
 *   - nuova: la data sta in cima (`date` «30/11/2026», `dateInput` ISO);
 *   - vecchia (storico): la data sta dentro ogni esercizio (`date`
 *     «16/05/2026»), gli id sono numerici (900001) e le serie hanno `reps:null`.
 * Una seduta senza data o senza scheda non si importa: si conta e si dichiara.
 *
 * I doppioni interni al file si riconoscono con la chiave (data, scheda,
 * insieme dei nomi esercizi): a parità resta la prima, le altre si scartano.
 *
 * Guardia 02: negli oggetti di comune/ non si usano collezioni Map o Set,
 * solo oggetti semplici con Object.create(null).
 */

export const PREFISSO_IMPORT = "a-";
export const COLLEZIONE_SEDUTE = "sedute";
export const NOME_FILE_ESPORTAZIONE = "Sedute Barbell Diva B";

function testo(valore) {
  return valore == null ? "" : String(valore).trim();
}

function due(n) {
  return String(n).padStart(2, "0");
}

/* Un numero vero, oppure null. «65», 65 e 65.0 valgono 65; «» e «—» no. */
export function numero(valore) {
  if (valore == null || valore === "") return null;
  const n = Number(String(valore).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/* «30/11/2026», «2026-11-30», «2026-11-30T10:00:00Z» → «2026-11-30».
 * Qualunque altra cosa → "": una data che non si legge non si inventa. */
export function dataInISO(valore) {
  /* Le date lette dalla zona B possono arrivare come oggetto con `toDate` o
     `seconds`, come Date, o come numero di millisecondi: con `String(valore)`
     diventerebbero «[object Object]» e il confronto direbbe «0 già presenti»
     pur avendo le sedute in casa. */
  let primo = valore;
  if (primo && typeof primo === "object") {
    try {
      if (typeof primo.toDate === "function") primo = primo.toDate();
      else if (typeof primo.seconds === "number") primo = new Date(primo.seconds * 1000);
    } catch (e) { primo = valore; }
  }
  if (primo instanceof Date && !Number.isNaN(primo.getTime())) {
    const a = primo.getFullYear();
    const m = primo.getMonth() + 1;
    const g = primo.getDate();
    return a + "-" + due(m) + "-" + due(g);
  }
  if (typeof primo === "number" && isFinite(primo) && primo > 0) {
    const d = new Date(primo);
    if (!Number.isNaN(d.getTime())) return d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate());
  }
  const t = testo(primo);
  if (!t) return "";
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (m) {
    const anno = Number(m[1]);
    const mese = Number(m[2]);
    const giorno = Number(m[3]);
    if (mese < 1 || mese > 12 || giorno < 1 || giorno > 31) return "";
    return m[1] + "-" + due(mese) + "-" + due(giorno) + (anno ? "" : "");
  }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (m) {
    const giorno = Number(m[1]);
    const mese = Number(m[2]);
    if (mese < 1 || mese > 12 || giorno < 1 || giorno > 31) return "";
    return m[3] + "-" + due(mese) + "-" + due(giorno);
  }
  return "";
}

/* «2026-11-30» → «30/11/2026»: la forma che A scrive e che B legge già. */
export function dataItaliana(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(testo(iso));
  return m ? m[3] + "/" + m[2] + "/" + m[1] : "";
}

/* La data della seduta: quella in cima; se manca, quella del primo esercizio
 * che ne porta una (la forma vecchia dello storico). */
export function dataSedutaA(seduta) {
  const s = seduta && typeof seduta === "object" ? seduta : {};
  const inCima = dataInISO(s.date) || dataInISO(s.dateInput);
  if (inCima) return inCima;
  const esercizi = Array.isArray(s.exercises) ? s.exercises : [];
  for (const esercizio of esercizi) {
    const iso = dataInISO(esercizio && esercizio.date);
    if (iso) return iso;
  }
  return "";
}

/* La scheda: `sessionCode` («A», «B6»), poi `code`. Senza scheda non si sa in
 * che giorno del programma mettere la seduta: si scarta. */
export function schedaSedutaA(seduta) {
  const s = seduta && typeof seduta === "object" ? seduta : {};
  return testo(s.sessionCode || s.code).toUpperCase();
}

/* I nomi degli esercizi, in minuscolo e in ordine: la terza parte della chiave
 * dei doppioni. Due sedute con gli stessi esercizi nello stesso giorno e con
 * la stessa scheda sono la stessa seduta. */
export function nomiEsercizi(seduta) {
  const s = seduta && typeof seduta === "object" ? seduta : {};
  const esercizi = Array.isArray(s.exercises) ? s.exercises : [];
  return esercizi
    .map((e) => testo(e && e.name).toLowerCase())
    .filter(Boolean)
    .sort();
}

export function chiaveDoppione(seduta) {
  return dataSedutaA(seduta) + "#" + schedaSedutaA(seduta) + "#" + nomiEsercizi(seduta).join("|");
}

/* Perché una seduta non si può importare ("" = si può). */
export function motivoScarto(seduta) {
  const s = seduta && typeof seduta === "object" ? seduta : null;
  if (!s) return "non è una seduta";
  if (!dataSedutaA(s)) return "senza data (né in cima né negli esercizi)";
  if (!schedaSedutaA(s)) return "senza scheda (sessionCode)";
  return "";
}

/* L'id: `a-<AAAA-MM-GG>-<scheda>`. La scheda è ripulita da tutto ciò che non
 * è lettera o cifra: un id non deve mai contenere una barra. */
export function idSedutaA(seduta, suffisso) {
  const iso = dataSedutaA(seduta);
  const scheda = schedaSedutaA(seduta).replace(/[^A-Z0-9]/g, "");
  if (!iso || !scheda) return "";
  const coda = testo(suffisso) ? "-" + testo(suffisso).replace(/[^A-Za-z0-9]/g, "") : "";
  return PREFISSO_IMPORT + iso + "-" + scheda + coda;
}

/* Da una seduta di A a un documento di B. Ritorna null se non è importabile.
 *
 * La forma è quella che il Logbook legge (`comune/logbook.js`): date
 * «gg/mm/aaaa», sessionCode, phase, week, programId, status,
 * totalDurationSeconds, weight, exercises con kg / setValues / completedSets /
 * notes. `source` e `importedAt` dicono da dove arriva: una seduta importata
 * si riconosce sempre. */
export function normalizzaSedutaA(seduta, opz) {
  const o = opz || {};
  if (motivoScarto(seduta)) return null;
  const s = seduta;
  const esercizi = (Array.isArray(s.exercises) ? s.exercises : []).map((voce) => {
    const e = voce && typeof voce === "object" ? voce : {};
    const serie = (Array.isArray(e.completedSets) ? e.completedSets : []).map((x) => ({
      kg: numero(x && x.kg),
      reps: numero(x && x.reps)
    }));
    const valori = (Array.isArray(e.setValues) ? e.setValues : [])
      .map((v) => numero(v))
      .filter((v) => v != null);
    return {
      name: testo(e.name),
      kg: numero(e.kg),
      setValues: valori,
      completedSets: serie,
      notes: testo(e.notes)
    };
  });
  const quando = o.importedAt instanceof Date
    ? o.importedAt.toISOString()
    : (testo(o.importedAt) || new Date().toISOString());
  const durata = numero(s.total);
  return {
    id: idSedutaA(s, o.suffisso),
    date: dataItaliana(dataSedutaA(s)),
    sessionCode: schedaSedutaA(s),
    sessionName: testo(s.sessionName),
    phase: testo(s.phase),
    week: testo(s.week),
    programId: testo(s.programId),
    status: "completed",
    source: "A-import",
    totalDurationSeconds: durata != null && durata > 0 ? durata : null,
    weight: numero(s.weight),
    exercises: esercizi,
    importedAt: quando
  };
}

/* L'elenco normale: scarta il non importabile, toglie i doppioni interni
 * (tiene la prima), e rende unico l'id (se due sedute diverse cadono sullo
 * stesso giorno e la stessa scheda, la seconda diventa `-2`: nessun dato si
 * perde per una collisione di nome). */
export function normalizzaElenco(sedute, opz) {
  const elenco = Array.isArray(sedute) ? sedute : [];
  const pronte = [];
  const scarti = [];
  const visti = Object.create(null);
  const gruppi = Object.create(null);
  let scartiDoppioni = 0;

  elenco.forEach((seduta, indice) => {
    const motivo = motivoScarto(seduta);
    if (motivo) {
      scarti.push({ indice: indice, id: testo(seduta && seduta.id), motivo: motivo });
      return;
    }
    const chiave = chiaveDoppione(seduta);
    if (visti[chiave]) {
      scartiDoppioni += 1;
      gruppi[chiave] = (gruppi[chiave] || 1) + 1;
      return;
    }
    visti[chiave] = true;
    const documento = normalizzaSedutaA(seduta, opz);
    if (!documento) {
      scarti.push({ indice: indice, id: testo(seduta && seduta.id), motivo: "non normalizzabile" });
      return;
    }
    pronte.push({ documento: documento, indice: indice, chiave: chiave });
  });

  /* Passo 68b — i «gemelli legacy»: lo storico di A contiene la stessa seduta
   * due volte (una versione numerica con i totali, una «alice-…» senza), con i
   * nomi degli esercizi leggermente diversi: la chiave per nome non li vede e
   * finirebbero nel Logbook come doppioni. Qui si riconosce il gemello: stessa
   * data, stessa scheda, stesso numero di esercizi, e uno dei due senza durata
   * e senza peso — si tiene quello completo. Due sedute diverse lo stesso
   * giorno (7 esercizi contro 6) non si toccano. */
  const perGiorno = Object.create(null);
  const tenute = [];
  let gemelliLegacy = 0;
  pronte.forEach((voce) => {
    const d = voce.documento;
    const chiave = d.date + "|" + d.sessionCode;
    const gruppo = perGiorno[chiave] || (perGiorno[chiave] = []);
    gruppo.push(voce);
  });
  Object.keys(perGiorno).forEach((chiave) => {
    const gruppo = perGiorno[chiave];
    if (gruppo.length < 2) { tenute.push(gruppo[0]); return; }
    const perEsercizi = Object.create(null);
    gruppo.forEach((voce) => {
      const n = (voce.documento.exercises || []).length;
      const elenco = perEsercizi[n] || (perEsercizi[n] = []);
      elenco.push(voce);
    });
    Object.keys(perEsercizi).forEach((n) => {
      const elenco = perEsercizi[n];
      if (elenco.length < 2) { tenute.push(elenco[0]); return; }
      const pieno = elenco.filter((v) => v.documento.totalDurationSeconds != null || v.documento.weight != null);
      const vuoto = elenco.filter((v) => v.documento.totalDurationSeconds == null && v.documento.weight == null);
      if (pieno.length && vuoto.length) {
        tenute.push(pieno[0]);
        gemelliLegacy += elenco.length - 1;
        return;
      }
      elenco.forEach((v) => tenute.push(v));
    });
  });
  pronte.length = 0;
  tenute.sort((a, b) => a.indice - b.indice).forEach((v) => pronte.push(v));

  const usati = Object.create(null);
  let collisioni = 0;
  pronte.forEach((voce) => {
    const base = voce.documento.id;
    let numeroProva = 1;
    let id = base;
    while (usati[id]) {
      numeroProva += 1;
      id = base + "-" + numeroProva;
    }
    if (numeroProva > 1) collisioni += 1;
    usati[id] = true;
    voce.documento.id = id;
  });

  return {
    pronte: pronte,
    scarti: scarti,
    scartiDoppioni: scartiDoppioni,
    gemelliLegacy: gemelliLegacy,
    gruppiDoppi: Object.keys(gruppi).map((k) => ({ chiave: k, quanti: gruppi[k] })),
    collisioni: collisioni
  };
}

/* Le sedute dentro il file di A, comunque arrivi: il payload intero del backup,
 * `payload`, `training`, oppure già l'elenco nudo. */
export function sessioniDelFile(file) {
  if (Array.isArray(file)) return file;
  const f = file && typeof file === "object" ? file : null;
  if (!f) return [];
  const candidati = [
    f.payload && f.payload.training && f.payload.training.sessions,
    f.training && f.training.sessions,
    f.sessions
  ];
  for (const c of candidati) if (Array.isArray(c)) return c;
  return [];
}

/* La chiave con cui si riconosce una seduta già presente in B: data + scheda.
 * Vale sia per un documento ({date, sessionCode}) sia per una voce letta
 * ({id, dati}). */
export function chiavePresenza(voce) {
  let dati = voce && voce.dati && typeof voce.dati === "object" ? voce.dati : (voce || {});
  /* In zona B il documento è un involucro: la seduta vera sta dentro
     `dati.session` (revision, hash, e poi date/scheda). Leggendo solo la cima
     il confronto non trovava niente e diceva «0 già presenti» con 129 sedute
     in casa. */
  if (dati && dati.session && typeof dati.session === "object") dati = dati.session;
  /* Le sedute in B non hanno tutte la stessa forma: quelle nate in B portano
   * `date` + `sessionCode`, quelle della vecchia migrazione portano `d` + `sc`
   * (la forma del v31) e alcuni documenti solo `createdAt`. Se il confronto
   * guardasse solo `date`/`sessionCode` direbbe «0 già presenti» pur avendo in
   * casa le stesse sedute, e l'import le raddoppierebbe. */
  const iso = dataInISO(dati.date)
    || dataInISO(dati.dateInput)
    || dataInISO(dati.d)
    || dataInISO(dati.data)
    || dataInISO(dati.completedAt)
    || dataInISO(dati.createdAt);
  const scheda = testo(dati.sessionCode || dati.code || dati.sc || dati.scheda).toUpperCase();
  if (!iso || !scheda) return "";
  return iso + "|" + scheda;
}

/* La prova a vuoto: cosa succederebbe se si premesse «Importa», senza scrivere
 * niente. `seduteB` è quello che la pagina ha letto da `sessions`/`sedute`. */
export function provaAVuoto(file, seduteB, opz) {
  const grezze = sessioniDelFile(file);
  const elenco = normalizzaElenco(grezze, opz);
  const presenti = Object.create(null);
  (Array.isArray(seduteB) ? seduteB : []).forEach((voce) => {
    const chiave = chiavePresenza(voce);
    if (chiave) presenti[chiave] = true;
  });

  const daImportare = [];
  let giaPresenti = 0;
  elenco.pronte.forEach((voce) => {
    if (presenti[chiavePresenza(voce.documento)]) {
      giaPresenti += 1;
      return;
    }
    daImportare.push(voce.documento);
  });

  const date = daImportare.map((d) => dataInISO(d.date)).filter(Boolean).sort();
  return {
    ok: true,
    totaleFile: grezze.length,
    nonImportabili: elenco.scarti.length,
    motiviScarto: elenco.scarti,
    scartiDoppioni: elenco.scartiDoppioni,
    gruppiDoppi: elenco.gruppiDoppi,
    collisioniId: elenco.collisioni,
    giaPresenti: giaPresenti,
    importabili: daImportare.length,
    daImportare: daImportare,
    primaData: date.length ? dataItaliana(date[0]) : "",
    ultimaData: date.length ? dataItaliana(date[date.length - 1]) : ""
  };
}

/* Le sole sedute che questo passo ha scritto: id che comincia per «a-». */
export function idImportati(sedute) {
  return (Array.isArray(sedute) ? sedute : [])
    .map((voce) => (voce && typeof voce === "object" ? { id: testo(voce.id), dati: voce.dati || null } : { id: testo(voce), dati: null }))
    .filter((voce) => voce.id.startsWith(PREFISSO_IMPORT))
    .map((voce) => voce.id);
}

/* Il backup delle sedute che B ha adesso: quello che la pagina legge, e niente
 * di A. Nessuna scrittura, nessuna lettura nuova. */
export function pacchettoSedute(seduteB, adesso) {
  const voci = (Array.isArray(seduteB) ? seduteB : []).map((voce) => {
    const dati = voce && voce.dati && typeof voce.dati === "object" ? voce.dati : (voce || {});
    return { id: testo(voce && voce.id), dati: dati };
  });
  const quando = adesso instanceof Date && !Number.isNaN(adesso.getTime()) ? adesso : new Date();
  const duecifre = (n) => String(n).padStart(2, "0");
  const giorno = quando.getFullYear() + "-" + duecifre(quando.getMonth() + 1) + "-" + duecifre(quando.getDate());
  const nomeFile = NOME_FILE_ESPORTAZIONE + " \u2014 " + giorno + ".json";
  return {
    ok: true,
    nomeFile: nomeFile,
    totale: voci.length,
    contenuto: JSON.stringify({
      applicazione: NOME_FILE_ESPORTAZIONE,
      esportato: quando.toISOString(),
      totale: voci.length,
      nota: "Le sedute che B ha adesso, come le ha lette questa pagina. Non viene dal file di A.",
      sedute: voci
    }, null, 2)
  };
}

function testoErrore(e) {
  return (e && (e.message || e.code)) || "errore sconosciuto";
}

/* L'import vero, un documento alla volta, e si ferma al primo guasto.
 *
 * Senza `conferma` non si scrive NIENTE: è la regola della prova a vuoto.
 * Se un documento non ha l'id dell'import, non si scrive niente: meglio zero
 * che una seduta entrata col nome sbagliato. */
export async function importaSedute(opz) {
  const o = opz || {};
  const sedute = Array.isArray(o.daImportare) ? o.daImportare : [];
  if (!o.conferma) {
    return { ok: false, scritte: 0, totale: sedute.length, motivo: "manca la conferma: non ho scritto niente" };
  }
  if (!sedute.length) {
    return { ok: false, scritte: 0, totale: 0, motivo: "non c'è niente da importare" };
  }
  if (typeof o.scrivi !== "function") {
    return { ok: false, scritte: 0, totale: sedute.length, motivo: "manca la funzione di scrittura" };
  }
  const fuori = sedute.filter((d) => !testo(d && d.id).startsWith(PREFISSO_IMPORT));
  if (fuori.length) {
    return {
      ok: false,
      scritte: 0,
      totale: sedute.length,
      motivo: "ci sono " + fuori.length + " sedute senza l'id dell'import (a-…): non scrivo niente"
    };
  }
  let scritte = 0;
  for (const documento of sedute) {
    try {
      await o.scrivi(documento.id, documento);
    } catch (e) {
      return {
        ok: false,
        scritte: scritte,
        totale: sedute.length,
        fallita: documento.id,
        motivo: "si è fermato su " + documento.id + ": " + testoErrore(e)
      };
    }
    scritte += 1;
    if (typeof o.onProgresso === "function") {
      try { o.onProgresso(scritte, sedute.length, documento.id); } catch (e) { /* l'avviso non ferma l'import */ }
    }
  }
  return { ok: true, scritte: scritte, totale: sedute.length };
}

/* L'annulla: toglie SOLO i documenti con id `a-…`, conta prima e dopo.
 * Nessuna conferma, nessuna cancellazione: zero. */
export async function annullaImport(opz) {
  const o = opz || {};
  const elenco = idImportati(o.sedute);
  if (!o.conferma) {
    return { ok: false, trovate: elenco.length, eliminate: 0, motivo: "manca la conferma: non ho toccato niente" };
  }
  if (!elenco.length) {
    return { ok: false, trovate: 0, eliminate: 0, motivo: "non ci sono sedute con id a-…: non ho toccato niente" };
  }
  if (typeof o.elimina !== "function") {
    return { ok: false, trovate: elenco.length, eliminate: 0, motivo: "manca la funzione di cancellazione" };
  }
  let eliminate = 0;
  for (const id of elenco) {
    try {
      await o.elimina(id);
    } catch (e) {
      return {
        ok: false,
        trovate: elenco.length,
        eliminate: eliminate,
        fallita: id,
        motivo: "si è fermato su " + id + ": " + testoErrore(e)
      };
    }
    eliminate += 1;
    if (typeof o.onProgresso === "function") {
      try { o.onProgresso(eliminate, elenco.length, id); } catch (e) { /* niente */ }
    }
  }
  return { ok: true, trovate: elenco.length, eliminate: eliminate };
}
