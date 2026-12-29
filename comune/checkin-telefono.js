/* Barbell Diva B — il check-in che arriva dal telefono (passo 60).
 *
 * Questo modulo LEGGE e PITTA, non scrive: la scrittura vive in mobile/sync.js,
 * l'unico file del telefono che tocca il cloud (tests/02 lo sa). Qui stanno le
 * funzioni pure che servono a tre lati:
 *   - il telefono, che mostra il suo codice lungo (lo uid intero);
 *   - il PC, che accetta anche il vecchio codice di 8 caratteri in transizione,
 *     prende il check-in più recente e riempie
 *     la card del recupero e la riga di Salute e recupero;
 *   - le prove, che chiamano le stesse funzioni senza browser vero.
 *
 * Nessun numero inventato: se il documento non c'è, o i valori non sono 1-5,
 * lo stato è «non registrato» e chi pitta lascia i trattini dove sono.
 */

import { validaFaseAlimentazione } from "./fase-alimentazione.js?v=b2.59-passo128-audit-dashboard-20261223";

export const CHIAVE_CODICE = "bd-b.v1.codiceTelefono";
export const COLLEZIONE = "checkins";
/* Scelta Alice 28/12/2026 (audit Salute, 7B): la mobilità è il sesto
 * segnale del check-in quotidiano, scala 1-5 come gli altri. I check-in
 * vecchi senza mobilità restano validi: il campo vuoto resta null, mai 0. */
export const CAMPI = Object.freeze(["energia", "sonno", "doms", "stress", "fame", "mobilita"]);
export const NOMI = Object.freeze({ energia: "Energia", sonno: "Sonno", doms: "DOMS", stress: "Stress", fame: "Fame", mobilita: "Mobilità" });

/* I primi 8 caratteri dello uid anonimo: era il codice da incollare sul PC.
 * Resta solo come ripiego di transizione (vecchio documento pubblicato e
 * vecchio codice già salvato sul PC), non si mostra più come codice nuovo. */
export function codiceCorto(uid) {
  const s = String(uid == null ? "" : uid).trim();
  return s.slice(0, 8);
}

/* Il codice nuovo: lo uid intero del telefono. È una chiave lunga, difficile
 * da indovinare: il documento pubblicato dal PC si chiama così. */
export function codiceLungo(uid) {
  return String(uid == null ? "" : uid).trim();
}

export function eCodiceVecchio(codice) {
  return String(codice == null ? "" : codice).trim().length === 8;
}

export function eCodiceLungo(codice) {
  return String(codice == null ? "" : codice).trim().length >= 20;
}

/* Dove vivono i check-in: nuova posizione separata per telefono e vecchia
 * posizione condivisa per giorno (solo storico e ripiego di transizione). */
export const SOTTO_CHECKIN = "giorni";
export function percorsoCheckinNuovo(uid, giorno) {
  return COLLEZIONE + "/" + codiceLungo(uid) + "/" + SOTTO_CHECKIN + "/" + String(giorno || "");
}
export function percorsoCheckinVecchio(giorno) {
  return COLLEZIONE + "/" + String(giorno || "");
}

/* Unione storico vecchio+nuovo senza perdere giorni: a parità di giorno vince
 * il documento nuovo (separato per telefono); i vecchi si tengono solo se
 * portano lo uid giusto, quando lo uid è noto. Ordine: dal più recente. */
export function identitaTelefono(utente, codice) {
  const fuori = [];
  const aggiungi = (v) => { const x = codiceLungo(v); if (x.length >= 8 && fuori.indexOf(x) < 0) fuori.push(x); };
  aggiungi(utente && utente.uid);
  aggiungi(codice);
  return fuori;
}

export function unisciDocumentiCheckin(nuovi, vecchi, uid) {
  const identita = Array.isArray(uid) ? uid.map(codiceLungo).filter(Boolean) : [codiceLungo(uid)].filter(Boolean);
  const perGiorno = {};
  const giornoDi = (d) => String((d && d.dato && (d.dato.data || d.dato.giorno)) || (d && d.id) || "");
  const istante = (d) => { const t = istanteDi(d && d.dato && d.dato.aggiornato); return t ? t.getTime() : 0; };
  const unisci = (d) => {
    if (!d || !d.dato) return;
    const g = giornoDi(d);
    if (!g) return;
    const prima = perGiorno[g];
    if (!prima) { perGiorno[g] = d; return; }
    /* Stesso giorno sotto due identità (vecchio anonimo + Google): unione
       campo per campo, il documento più recente vince solo sui campi che
       porta davvero. Niente viene cancellato e i dettagli dell'altro lato
       (ciclo, peso, integratori, limitazioni) non spariscono. */
    const ordinati = istante(d) >= istante(prima) ? [prima, d] : [d, prima];
    const dato = {};
    ordinati.forEach((x) => {
      Object.keys(x.dato || {}).forEach((k) => {
        if (k === "dettagli" || k.indexOf("dettagli.") === 0) return;
        if (x.dato[k] !== undefined && x.dato[k] !== null) dato[k] = x.dato[k];
      });
      /* Audit Dashboard 23/12 (questionario che non arrivava): i dettagli
         esistono in due forme, mappa annidata e chiave puntata
         (`dettagli.questionario`). Unendole solo come mappa, un questionario
         nuovo in forma puntata restava sotto quello vecchio annidato e il PC
         mostrava il vecchio (o niente). Qui si normalizza con dettagliGrezzi
         e, campo per campo, vince il documento più recente. */
      const det = dettagliGrezzi(x.dato);
      if (Object.keys(det).length) dato.dettagli = Object.assign({}, dato.dettagli || {}, det);
    });
    perGiorno[g] = { id: g, dato };
  };
  (vecchi || []).forEach((d) => {
    if (!d || !d.dato) return;
    if (identita.length && identita.indexOf(String(d.dato.uid || "")) < 0) return;
    unisci(d);
  });
  (nuovi || []).forEach(unisci);
  return Object.values(perGiorno).sort((a, b) => giornoDi(b).localeCompare(giornoDi(a)));
}

/* Dal codice allo uid vero, confrontando i primi 8 caratteri degli uid presenti.
 * Otto caratteri bastano quasi sempre; se due telefoni condividono il prefisso
 * il codice è ambiguo e lo si dice, invece di sceglierne uno a caso. Con più di
 * 8 caratteri si pretende lo uid intero. */
export function uidDaCodice(elenco, codice) {
  const c = String(codice == null ? "" : codice).trim().toLowerCase();
  const uid = (elenco || []).map((u) => String(u == null ? "" : u).trim()).filter(Boolean);
  if (!c) return { uid: null, motivo: "nessun codice incollato" };
  if (c.length < 8) return { uid: null, motivo: "il codice ha meno di 8 caratteri" };
  if (c.length > 8) {
    const esatto = uid.filter((u) => u.toLowerCase() === c)[0];
    if (esatto) return { uid: esatto, motivo: null };
    /* Codice lungo: è già lo uid intero, vale anche se il telefono non ha
     * ancora check-in vecchi da cui risolverlo. Si restituisce com'è stato
     * incollato (maiuscole comprese: lo uid è sensibile alle maiuscole). */
    if (c.length >= 20) return { uid: String(codice).trim(), motivo: null };
    return { uid: null, motivo: "nessun telefono con questo identificativo" };
  }
  const trovati = uid.filter((u) => u.toLowerCase().indexOf(c) === 0);
  if (trovati.length === 1) return { uid: trovati[0], motivo: null };
  if (!trovati.length) return { uid: null, motivo: "nessun check-in dal telefono con questo codice" };
  return { uid: null, motivo: "il codice è troppo corto per " + trovati.length + " telefoni: incolla lo uid intero", ambiguo: true };
}

/* Il campo `aggiornato` arriva dal server: Timestamp di Firestore, secondi
 * grezzi, stringa ISO o Date. Qui diventa un Date, o null se non si legge. */
export function istanteDi(v) {
  if (v == null || v === "") return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v.toDate === "function") {
    try {
      const d = v.toDate();
      return d instanceof Date && !isNaN(d.getTime()) ? d : null;
    } catch (e) {
      return null;
    }
  }
  if (typeof v === "object") {
    if (typeof v.seconds === "number") return new Date(v.seconds * 1000);
    if (typeof v._seconds === "number") return new Date(v._seconds * 1000);
  }
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/* Passo 97b — dove stanno DAVVERO i dettagli nel documento.
 *
 * `salvaDettagli` li scrive con la chiave puntata (`dettagli.peso`,
 * `dettagli.ciclo`): in Firestore `set({merge:true})` lascia il punto NEL NOME
 * del campo, non crea una mappa annidata. Verificato sui documenti veri della
 * raccolta `checkins` il 2026-12-13 (campi `dettagli.peso`, `dettagli.ciclo`…
 * accanto a `data`, `uid`, `aggiornato`).
 *
 * Qui si leggono ENTRAMBE le forme — il punto nel nome e la mappa annidata — e
 * si restituisce un oggetto solo con le chiavi vere (`sonno`, `ciclo`, …).
 * Senza questo i dettagli scritti dal telefono restavano invisibili al PC
 * (peso, circonferenze, pliche, questionario, sonno, ciclo). */
export function dettagliGrezzi(dato) {
  const fuori = {};
  if (!dato || typeof dato !== "object") return fuori;
  const dentro = dato.dettagli && typeof dato.dettagli === "object" && !Array.isArray(dato.dettagli) ? dato.dettagli : null;
  if (dentro) {
    Object.keys(dentro).forEach((k) => {
      if (dentro[k] !== undefined && dentro[k] !== null) fuori[k] = dentro[k];
    });
  }
  Object.keys(dato).forEach((k) => {
    if (k.indexOf("dettagli.") !== 0) return;
    const sotto = k.slice("dettagli.".length);
    if (!sotto || fuori[sotto] !== undefined) return;
    if (dato[k] !== undefined && dato[k] !== null) fuori[sotto] = dato[k];
  });
  return fuori;
}

/* Passo 80 — i dettagli del check-in (sonno, questionario, limitazioni,
 * pesata, pliche, circonferenze, ciclo). Nessuna interpretazione: si porta su
 * quello che c'è, con `dettagliGrezzi` che trova le due forme di scrittura. */
export function leggiDettagli(dato) {
  const d = dettagliGrezzi(dato);
  const chiavi = Object.keys(d);
  if (!chiavi.length) return { esiste: false };
  const sonno = Number(d.sonno);
  const ore = Number(d.oreSonno);
  const lim = d.limitazioni && typeof d.limitazioni === "object" ? d.limitazioni : null;
  const q = d.questionario && typeof d.questionario === "object" ? d.questionario : null;
  /* Passo 91 — la pesata del telefono: `dettagli.peso = {data, kg, nota}`.
   * Il PC la legge da qui; un kg illeggibile resta null, non zero. */
  const pes = d.peso && typeof d.peso === "object" ? d.peso : null;
  const kgPeso = pes ? Number(pes.kg) : NaN;
  const dataPeso = pes ? String(pes.data || "") : "";
  const oggetto = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  return {
    esiste: true,
    sonno: Number.isInteger(sonno) && sonno >= 1 && sonno <= 5 ? sonno : null,
    oreSonno: Number.isFinite(ore) && ore > 0 && ore <= 24 ? ore : null,
    peso: pes && Number.isFinite(kgPeso) && kgPeso >= 30 && kgPeso <= 250
      ? { kg: Math.round(kgPeso * 10) / 10, nota: String(pes.nota || ""), data: /^\d{4}-\d{2}-\d{2}$/.test(dataPeso) ? dataPeso : null }
      : null,
    limitazioniPresenti: !!lim,
    limitazioni: lim
      ? {
          distretti: Array.isArray(lim.distretti) ? lim.distretti.map(String) : [],
          voci: Array.isArray(lim.voci) ? lim.voci.map(String) : [],
          nota: String(lim.nota || "")
        }
      : { distretti: [], voci: [], nota: "" },
    questionario: q,
    /* Passo 97 — il ciclo registrato dal telefono: `{inizio, durata}`.
     * Le regole per ricavarne giorno e fase stanno in comune/ciclo.js. */
    ciclo: oggetto(d.ciclo),
    circonferenze: oggetto(d.circonferenze),
    pliche: oggetto(d.pliche),
    nutrizione: oggetto(d.nutrizione),
    /* v2.21 — le schermate collegate: stessi dettagli del giorno, nessuna
     * raccolta nuova. Passi/sonno/battito (a mano o Garmin Health Connect),
     * alimentazione e macro, integratori (elenco e spunte), profilo e
     * anamnesi dal telefono. Valori illeggibili restano null, mai 0. */
    passi: Number.isInteger(Number(d.passi)) && Number(d.passi) >= 0 && Number(d.passi) <= 200000 && d.passi != null ? Number(d.passi) : null,
    battitoRiposo: Number.isFinite(Number(d.battitoRiposo)) && Number(d.battitoRiposo) >= 25 && Number(d.battitoRiposo) <= 220 && d.battitoRiposo != null ? Math.round(Number(d.battitoRiposo)) : null,
    salute: oggetto(d.salute),
    composizione: oggetto(d.composizione),
    garminAllenamento: oggetto(d.garminAllenamento),
    alimentazione: oggetto(d.alimentazione),
    faseAlimentazione: validaFaseAlimentazione(d.faseAlimentazione),
    resetBulkCut: validaResetBulkCut(d.resetBulkCut),
    integratoriElenco: oggetto(d.integratoriElenco),
    integratoriSpunte: oggetto(d.integratoriSpunte),
    profilo: oggetto(d.profilo),
    anamnesiTelefono: oggetto(d.anamnesiTelefono)
  };
}

/* v2.21 — da tutti i documenti del telefono, l'ultimo valore vero di ogni
 * schermata collegata. Un giorno = una voce (il documento del giorno si
 * aggiorna con merge, mai doppioni); a parità di campo vince il giorno più
 * recente che lo porta. Serve al PC per mostrare i dati e per ripubblicarli
 * al telefono dentro `numeri` (prima passi/peso/macro salvati dal telefono
 * sparivano alla ripubblicazione perché nessuno li rimetteva nei numeri). */
export function schermateDaDocumenti(elenco) {
  const giorni = (elenco || [])
    .map((d) => {
      const dato = (d && d.dato) || d || {};
      const giorno = String(dato.data || dato.giorno || (d && d.id) || "");
      return /^\d{4}-\d{2}-\d{2}$/.test(giorno) ? { giorno, dato, det: leggiDettagli(dato) } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.giorno.localeCompare(b.giorno));
  const ultimo = (estrai) => {
    let trovato = null;
    giorni.forEach((g) => { const v = estrai(g); if (v != null) trovato = v; });
    return trovato;
  };
  const passi = giorni.filter((g) => g.det.passi != null).map((g) => ({ data: g.giorno, passi: g.det.passi }));
  const pesate = giorni.filter((g) => g.det.peso).map((g) => ({ data: g.det.peso.data || g.giorno, kg: g.det.peso.kg, nota: g.det.peso.nota || "" }));
  const alimentazione = ultimo((g) => g.det.alimentazione ? Object.assign({ data: g.det.alimentazione.data || g.giorno }, g.det.alimentazione) : null);
  const integratoriElenco = ultimo((g) => g.det.integratoriElenco && Array.isArray(g.det.integratoriElenco.voci)
    ? { data: g.det.integratoriElenco.data || g.giorno, voci: g.det.integratoriElenco.voci } : null);
  const integratoriSpunte = ultimo((g) => g.det.integratoriSpunte && Array.isArray(g.det.integratoriSpunte.voci)
    ? { data: g.det.integratoriSpunte.data || g.giorno, voci: g.det.integratoriSpunte.voci } : null);
  /* Passo 113 — tutte le spunte, non solo l'ultima: l'aderenza della foto 08
   * è una casella per giorno, e con una sola giornata non si disegna. */
  const integratoriSpunteTutte = giorni
    .filter((g) => g.det.integratoriSpunte && Array.isArray(g.det.integratoriSpunte.voci))
    .map((g) => ({ data: g.det.integratoriSpunte.data || g.giorno, voci: g.det.integratoriSpunte.voci }));
  /* Passo 108 — il «dopo mangiato» (nutrizione): le sei voci 1-10 e la nota,
   * uno per giorno. Fino a qui il PC le leggeva nel dettaglio ma nessuno le
   * portava in pagina: la card di Alimentazione restava su «Nessuna risposta
   * ancora» anche con le risposte salvate dal telefono. */
  const nutrizioni = giorni
    .filter((g) => g.det.nutrizione && typeof g.det.nutrizione === "object")
    .map((g) => Object.assign({ data: g.det.nutrizione.data || g.giorno }, g.det.nutrizione))
    .sort((a, b) => String(a.data).localeCompare(String(b.data)));
  return {
    passi,
    pesate,
    sonno: ultimo((g) => (g.det.oreSonno != null || g.det.sonno != null)
      ? { data: g.giorno, oreSonno: g.det.oreSonno, qualita: g.det.sonno } : null),
    battitoRiposo: ultimo((g) => g.det.battitoRiposo != null ? { data: g.giorno, bpm: g.det.battitoRiposo } : null),
    salute: ultimo((g) => g.det.salute ? Object.assign({ data: g.giorno }, g.det.salute) : null),
    garminAllenamento: ultimo((g) => g.det.garminAllenamento ? Object.assign({ data: g.giorno }, g.det.garminAllenamento) : null),
    composizione: ultimo((g) => g.det.composizione ? Object.assign({ data: g.det.composizione.data || g.giorno }, g.det.composizione) : null),
    alimentazione,
    faseAlimentazione: ultimo((g) => g.det.faseAlimentazione
      ? Object.assign({}, g.det.faseAlimentazione, { data: g.det.faseAlimentazione.data || g.giorno }) : null),
    resetBulkCut: ultimo((g) => g.det.resetBulkCut
      ? Object.assign({}, g.det.resetBulkCut, { data: g.det.resetBulkCut.data || g.giorno }) : null),
    macro: alimentazione && alimentazione.target && typeof alimentazione.target === "object" ? alimentazione.target : null,
    integratori: integratoriElenco ? integratoriElenco.voci : null,
    integratoriElenco,
    integratoriSpunte,
    integratoriSpunteTutte,
    nutrizione: nutrizioni.length ? nutrizioni[nutrizioni.length - 1] : null,
    nutrizioni: nutrizioni,
    profilo: ultimo((g) => g.det.profilo ? Object.assign({ data: g.det.profilo.data || g.giorno }, g.det.profilo) : null),
    anamnesiTelefono: ultimo((g) => g.det.anamnesiTelefono ? Object.assign({ data: g.det.anamnesiTelefono.data || g.giorno }, g.det.anamnesiTelefono) : null),
    /* v2.26: vince l'ultima lista dichiarata, anche vuota (cancellata col
     * cestino): una lista vuota esplicita non fa risorgere quella vecchia. */
    limitazioni: ultimo((g) => g.det.limitazioniPresenti
      ? Object.assign({ data: g.giorno }, g.det.limitazioni) : null),
    questionario: ultimo((g) => g.det.questionario ? Object.assign({ data: g.det.questionario.data || g.giorno }, g.det.questionario) : null),
    ciclo: ultimo((g) => g.det.ciclo ? Object.assign({}, g.det.ciclo) : null)
  };
}

/* Un documento della collezione checkins diventa uno stato leggibile. Un valore
 * fuori dalla scala 1-5 non è «quasi giusto»: resta null e non si conta. */
export function leggiCheckin(dato) {
  if (!dato || typeof dato !== "object") return { esiste: false, motivo: "nessun check-in", valori: {}, registrate: 0, dettagli: { esiste: false } };
  const valori = {};
  let registrate = 0;
  CAMPI.forEach((k) => {
    const n = Number(dato[k]);
    if (Number.isInteger(n) && n >= 1 && n <= 5) {
      valori[k] = n;
      registrate += 1;
    } else {
      valori[k] = null;
    }
  });
  if (!registrate) return { esiste: false, motivo: "il documento non ha valori 1-5", valori, registrate: 0 };
  return {
    esiste: true,
    giorno: String(dato.data || dato.giorno || ""),
    uid: String(dato.uid || ""),
    valori,
    registrate,
    dettagli: leggiDettagli(dato),
    quando: istanteDi(dato.aggiornato)
  };
}

/* Il check-in più recente: prima l'ora di scrittura, poi la data del giorno. */
export function ultimoCheckin(documenti) {
  const elenco = (documenti || [])
    .map((d) => {
      const dato = d && d.dato ? d.dato : d;
      const ck = leggiCheckin(dato);
      if (!ck.esiste) return null;
      if (!ck.giorno && d && d.id) ck.giorno = String(d.id);
      return ck;
    })
    .filter(Boolean);
  if (!elenco.length) return null;
  elenco.sort((a, b) => {
    const ta = a.quando ? a.quando.getTime() : -Infinity;
    const tb = b.quando ? b.quando.getTime() : -Infinity;
    if (ta !== tb) return tb - ta;
    return String(b.giorno).localeCompare(String(a.giorno));
  });
  return elenco[0];
}

/* Passo 70 — la storia dei check-in per la Diva del PC: fino a 14, dal più
 * recente, con i sei valori 1-5. Stessa regola di sempre: un valore fuori
 * scala resta null, un giorno doppio entra una volta. */
export const STORICO_MAX = 14;

export function storicoCheckin(documenti, limite) {
  const max = Number(limite) > 0 ? Math.round(Number(limite)) : STORICO_MAX;
  const visti = Object.create(null);
  const elenco = [];
  (documenti || []).forEach((d) => {
    const dato = d && d.dato ? d.dato : d;
    const ck = leggiCheckin(dato);
    if (!ck.esiste) return;
    let giorno = ck.giorno || (d && d.id) || "";
    if (!giorno && ck.quando) giorno = ck.quando.toISOString().slice(0, 10);
    if (!giorno || visti[giorno]) return;
    visti[giorno] = true;
    elenco.push({
      giorno: giorno,
      energia: ck.valori.energia,
      sonno: ck.valori.sonno,
      doms: ck.valori.doms,
      stress: ck.valori.stress,
      fame: ck.valori.fame,
      mobilita: ck.valori.mobilita
    });
  });
  elenco.sort((a, b) => String(b.giorno).localeCompare(String(a.giorno)));
  return elenco.slice(0, max);
}

/* Quello che serve alle due card del PC: readiness è l'energia, sonno è il
 * sonno. Nessuna media pesata: due numeri dichiarati, non uno calcolato. */
export function riepilogo(ck) {
  if (!ck || !ck.esiste) return null;
  return {
    readiness: ck.valori.energia,
    sonno: ck.valori.sonno,
    valori: Object.assign({}, ck.valori),
    giorno: ck.giorno,
    quando: ck.quando
  };
}

const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
function due(n) {
  return (n < 10 ? "0" : "") + n;
}
export function oraBreve(d) {
  return due(d.getHours()) + ":" + due(d.getMinutes());
}

/* «oggi 14:32», «ieri 09:10», «27 nov 18:20». Sempre ora locale del PC. */
export function etichettaQuando(istante, adesso) {
  const d = istante instanceof Date && !isNaN(istante.getTime()) ? istante : null;
  if (!d) return "ora non registrata";
  const ora = adesso instanceof Date ? adesso : new Date();
  const stessoGiorno = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (stessoGiorno(d, ora)) return "oggi " + oraBreve(d);
  const ieri = new Date(ora.getFullYear(), ora.getMonth(), ora.getDate() - 1);
  if (stessoGiorno(d, ieri)) return "ieri " + oraBreve(d);
  return d.getDate() + " " + MESI[d.getMonth()] + " " + oraBreve(d);
}

/* --- pittura della Dashboard: card del recupero ------------------------- */
/* readiness = energia del check-in; sonno = sonno. I trattini restano tali se
 * il check-in non è arrivato: questa funzione si chiama solo con un check-in
 * vero, e chi non ce l'ha non la chiama. */
export function pittaRecupero(doc, ck, adesso) {
  if (!doc || !ck || !ck.esiste) return { pittato: false, motivo: "nessun check-in" };
  const v = ck.valori;
  const energia = v.energia;
  const quando = etichettaQuando(ck.quando, adesso);

  const num = doc.querySelector(".ck-gauge-num");
  if (num) num.textContent = String(energia);
  const anello = doc.querySelector(".ck-anello-valore");
  if (anello) {
    const giro = 2 * Math.PI * 34;
    anello.setAttribute("stroke-dasharray", ((giro * energia) / 5).toFixed(1) + " " + giro.toFixed(1));
    anello.classList.toggle("ok", energia >= 4);
  }
  const titolo = doc.querySelector(".ck-ready-testa h3");
  if (titolo && titolo.firstChild) titolo.firstChild.textContent = "Readiness (energia) ";
  const b = doc.querySelector(".ck-ready-testa h3 b");
  if (b) b.textContent = energia + "/5";
  const pill = doc.querySelector(".ck-ready .ck-ok");
  if (pill) {
    pill.innerHTML = "<i></i>CHECK-IN DAL TELEFONO · <em>" + quando + "</em>";
  }
  const frase = doc.querySelector(".ck-ready .ck-frase");
  if (frase) {
    frase.textContent = "Dal telefono, " + quando + ": Readiness " + energia + "/5 (l'energia del check-in) · sonno " + v.sonno +
      "/5. Gli altri segnali sono in Salute e recupero.";
  }
  /* La tile «Sonno» dello Stato di sintesi: le ore scritte sul telefono vivono
   * in `dettagli.oreSonno` e prima nessuno le dipingeva — la tile restava a
   * trattino con «nessuna durata registrata» anche con 7,5 ore nel check-in.
   * Un'ora illeggibile non diventa zero: resta il trattino e il suo motivo. */
  const ore = Number(ck.dettagli && ck.dettagli.oreSonno);
  const oreBuone = Number.isFinite(ore) && ore > 0 && ore <= 24;
  const tileV = doc.querySelector("#ck-sonno-v");
  const tileN = doc.querySelector("#ck-sonno-n");
  if (tileV) tileV.textContent = oreBuone ? String(ore).replace(".", ",") : "—";
  if (tileN) tileN.textContent = oreBuone ? "h · dal check-in del telefono" : "nessuna durata registrata";
  Array.prototype.forEach.call(doc.querySelectorAll(".ck-ready .ck-chip"), (ch) => {
    const em = ch.querySelector("em");
    const val = ch.querySelector("b");
    if (!em || !val) return;
    const chiave = String(em.textContent || "").trim().toLowerCase();
    if (v[chiave] != null) val.textContent = v[chiave] + "/5";
  });
  const nota = doc.querySelector(".ck-ready-nota");
  if (nota) nota.innerHTML = "<p><b>Da dove viene.</b> L'energia del check-in, sulla scala 1-5 (1-2 basso, 3 medio, 4-5 buono). Cinque segnali sono nelle chip qui sopra, la mobilità è in Salute e recupero.</p>";
  return { pittato: true, readiness: energia, sonno: v.sonno, quando };
}

/* --- pittura di Salute e recupero: la riga e le sei barre --------------- */
/* In pagina alcuni segnali hanno un'altra chiave (energy/sleep/hunger):
 * senza questa mappa si dipingevano solo DOMS e STRESS. */
export const CHIAVE_PAGINA = Object.freeze({ energia: "energy", sonno: "sleep", doms: "doms", stress: "stress", fame: "hunger", mobilita: "mobilita" });

export function pittaSalute(doc, ck, adesso) {
  if (!doc || !ck || !ck.esiste) return { pittato: false, motivo: "nessun check-in" };
  const quando = etichettaQuando(ck.quando, adesso);
  /* Audit Salute 28/12: il titolo dice la data vera del check-in, non
   * «di oggi» per un check-in vecchio. La data sta già in testata: la
   * riga sotto le barre dice solo quanti segnali ci sono. */
  const ora = adesso instanceof Date && !isNaN(adesso.getTime()) ? adesso : new Date();
  const giornoCk = /^\d{4}-\d{2}-\d{2}$/.test(String(ck.giorno || "")) ? String(ck.giorno)
    : (ck.quando instanceof Date && !isNaN(ck.quando.getTime())
      ? ck.quando.getFullYear() + "-" + due(ck.quando.getMonth() + 1) + "-" + due(ck.quando.getDate()) : "");
  const oggiIso = ora.getFullYear() + "-" + due(ora.getMonth() + 1) + "-" + due(ora.getDate());
  const titolo = doc.querySelector("[data-sr-ck-tit]");
  if (titolo) {
    if (giornoCk && giornoCk === oggiIso) titolo.textContent = "Check-in di oggi";
    else if (giornoCk) {
      const p = giornoCk.split("-");
      titolo.textContent = "Check-in del " + Number(p[2]) + " " + MESI[Number(p[1]) - 1];
    } else titolo.textContent = "Ultimo check-in";
  }
  const riga = doc.querySelector("[data-sr-telefono]");
  if (riga) riga.textContent = ck.registrate + " segnali su " + CAMPI.length + ".";
  const chi = doc.querySelector("[data-sr-ck]");
  if (chi) chi.textContent = "check-in dal telefono · " + quando;
  CAMPI.forEach((k) => {
    const val = ck.valori[k];
    const chiave = CHIAVE_PAGINA[k] || k;
    const m = doc.querySelector('[data-sr-m="' + chiave + '"]');
    if (m) {
      const bb = m.querySelector("b");
      const barra = m.querySelector(".sr-bar i");
      if (bb) bb.textContent = val == null ? "—" : String(val);
      if (barra) barra.setAttribute("style", "width:" + (val == null ? 0 : val * 20) + "%");
    }
  });
  return { pittato: true, quando };
}

/* Fase 1 (privacy e accesso) — il codice di abbinamento è una chiave.
 * Prima di salvarlo o usarlo per pubblicare, il PC ne controlla la forma:
 * il codice lungo nuovo (uid intero, 20+ caratteri) oppure, solo in
 * transizione, il vecchio codice di 8 caratteri. Solo lettere, numeri,
 * trattino e underscore, niente spazi dentro. Un codice a metà (9-19
 * caratteri) non si salva: pubblicherebbe in un documento che il telefono
 * non legge. Torna { ok, codice, tipo, motivo }. */
export function validaCodiceTelefono(valore) {
  const c = String(valore == null ? "" : valore).trim();
  if (!c) return { ok: false, codice: "", motivo: "manca il codice del telefono: sul telefono apri Altro › Dati sul PC, premi «Mostra codice» e incollalo qui" };
  if (/\s/.test(c)) return { ok: false, codice: c, motivo: "il codice contiene spazi: ricopialo intero, senza spazi in mezzo" };
  if (!/^[A-Za-z0-9_-]+$/.test(c)) return { ok: false, codice: c, motivo: "il codice contiene caratteri non validi: sono ammessi solo lettere, numeri, trattino e underscore" };
  if (c.length < 8) return { ok: false, codice: c, motivo: "il codice è troppo corto: sul telefono apri Altro › Dati sul PC, premi «Mostra codice» e copia il codice lungo intero" };
  if (c.length > 8 && c.length < 20) return { ok: false, codice: c, motivo: "il codice è incompleto: copialo intero dal telefono, senza tagliarlo" };
  if (c.length > 64) return { ok: false, codice: c, motivo: "il codice è troppo lungo: incolla il codice lungo mostrato dal telefono, intero e senza altro testo" };
  return { ok: true, codice: c, tipo: c.length === 8 ? "vecchio" : "lungo", motivo: null };
}

/* v2.27 — Reset / Bulk / Cut del PC: formula, attività e fase del
 * CALCOLATORE si salvano nel documento del giorno e si rileggono.
 * Non impongono target né fase al telefono: la fase dichiarata e le
 * kcal/macro scritte da Alice da Journal restano sue (decisione 19/12). */
export const FORMULE_RESET = Object.freeze(["harris", "mifflin", "katch"]);
export const ATTIVITA_RESET = Object.freeze([1.2, 1.375, 1.55, 1.725, 1.9]);
export const FASI_RESET = Object.freeze(["cut", "mant", "bulk", "refeed", "mini-cut"]);
export function validaResetBulkCut(grezzo) {
  const d = grezzo && typeof grezzo === "object" && !Array.isArray(grezzo) ? grezzo : null;
  if (!d) return null;
  const formula = FORMULE_RESET.indexOf(d.formula) >= 0 ? d.formula : null;
  const attivita = ATTIVITA_RESET.indexOf(Number(d.attivita)) >= 0 ? Number(d.attivita) : null;
  const fase = FASI_RESET.indexOf(d.faseCalcolatore || d.fase) >= 0 ? (d.faseCalcolatore || d.fase) : null;
  if (!formula && attivita == null && !fase) return null;
  const numero = (v) => Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : null;
  return {
    formula,
    attivita,
    faseCalcolatore: fase,
    bmr: numero(d.bmr),
    tdee: numero(d.tdee),
    targetKcal: numero(d.targetKcal),
    data: /^\d{4}-\d{2}-\d{2}$/.test(String(d.data || "")) ? String(d.data) : null,
    aggiornato: d.aggiornato ? String(d.aggiornato) : null,
    fonte: d.fonte ? String(d.fonte) : "PC"
  };
}
