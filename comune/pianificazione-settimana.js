/* Barbell Diva B — LA settimana della Pianificazione (passo 103).
 *
 * La struttura è quella della foto 10: sette righe, lunedì in testa, ognuna con
 * il giorno e la data, la scheda prevista, la durata stimata e lo stato; in
 * fondo tre blocchi (FATTO / IN CORSO / A VENIRE) con i numeri, le percentuali
 * e la barra segmentata.
 *
 * Funzioni pure: entrano il programma attivo (data d'inizio, durata, giorni a
 * settimana, rotazione), le sue schede e le sedute già lette dal Logbook;
 * escono le sette righe. Niente rete, niente DOM, niente scritture.
 *
 * Regola di casa: nessuno stato inventato. Gli stati sono quelli dichiarati in
 * `REGOLA_STATO`, e se il programma non copre la settimana la riga lo dice
 * invece di disegnare una scheda che non esiste.
 */

import { seduteDatate } from "./overview.js";
import { tempoScheda, durataOraria } from "./tempo-scheda.js";

const GIORNO = 86400000;
const NON = "non registrata";

export const NOMI_GIORNO = Object.freeze(["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"]);
const MESI = Object.freeze(["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"]);

export const REGOLA_STATO = "Completata: nel Logbook c'è una seduta in quel giorno · In programma: oggi o dopo, con la scheda prevista · Da confermare: giorno passato senza seduta registrata.";

export const ETICHETTE_STATO = Object.freeze({
  completata: "Completata",
  "in-programma": "In programma",
  "da-confermare": "Da confermare",
  fuori: "—"
});

/* Le date arrivano come Date, «aaaa-mm-gg» o «gg/mm/aaaa»: tutto il resto è
 * null, mai una data indovinata. */
export function dataDaValore(valore) {
  if (valore instanceof Date && !Number.isNaN(valore.getTime())) {
    return new Date(Date.UTC(valore.getFullYear(), valore.getMonth(), valore.getDate()));
  }
  const t = String(valore == null ? "" : valore).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(t);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return null;
}

function soloGiorno(d) {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function numero(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

export function lunediDi(data) {
  const d = dataDaValore(data);
  if (!d) return null;
  const posto = (d.getUTCDay() + 6) % 7;
  return new Date(soloGiorno(d) - posto * GIORNO);
}

function dataBreve(d) {
  return String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0");
}

function dataLunga(d) {
  return d.getUTCDate() + " " + MESI[d.getUTCMonth()] + " " + d.getUTCFullYear();
}

function dataLungaBreve(d) {
  return d.getUTCDate() + " " + MESI[d.getUTCMonth()];
}

/* «14 – 20 dicembre 2026»; «28 dicembre 2026 – 3 gennaio 2027» a cavallo
 * d'anno, con i mesi scritti solo dove servono. */
function periodoTra(a, b) {
  if (a.getUTCFullYear() === b.getUTCFullYear()) {
    if (a.getUTCMonth() === b.getUTCMonth()) {
      return a.getUTCDate() + " – " + b.getUTCDate() + " " + MESI[b.getUTCMonth()] + " " + b.getUTCFullYear();
    }
    return a.getUTCDate() + " " + MESI[a.getUTCMonth()] + " – " + b.getUTCDate() + " " + MESI[b.getUTCMonth()] + " " + b.getUTCFullYear();
  }
  return dataLunga(a) + " – " + dataLunga(b);
}

/* La settimana del programma: lunedì→domenica, con le date vere.
 *
 * opzioni: { inizio, durata, oggi, settimana }
 *  - `settimana` è il risultato di comune/settimana-blocco.js (lo stesso che
 *    usano Dashboard e Overview): se c'è, il numero e l'etichetta vengono da
 *    lì, così le tre pagine non possono dire numeri diversi.
 *  - senza `settimana` il numero si calcola dalla data d'inizio, con la stessa
 *    regola del modulo unico.
 */
export function settimanaInCorso(opzioni) {
  const o = opzioni || {};
  const oggi = dataDaValore(o.oggi) || new Date();
  const inizio = dataDaValore(o.inizio);
  const durata = numero(o.durata);
  const blocco = o.settimana && typeof o.settimana === "object" ? o.settimana : null;

  let numeroSettimana = blocco && blocco.numero != null ? Number(blocco.numero) : null;
  let motivo = blocco && blocco.numero == null ? String(blocco.motivo || NON) : null;
  if (!blocco && inizio) {
    const giorni = Math.round((soloGiorno(oggi) - soloGiorno(inizio)) / GIORNO);
    if (giorni < 0) motivo = "il programma comincia il " + dataLunga(inizio);
    else if (durata && Math.floor(giorni / 7) + 1 > durata) {
      motivo = "il programma è di " + durata + " settimane ed è finito: oggi sarebbe la settimana " + (Math.floor(giorni / 7) + 1);
    } else numeroSettimana = Math.floor(giorni / 7) + 1;
  } else if (!blocco && !inizio) {
    motivo = "manca la data d'inizio del programma";
  }

  /* Il lunedì della settimana di programma. Se il programma comincia di
   * lunedì — la convenzione dell'app — è lo stesso giorno della data d'inizio
   * più (settimana − 1) × 7. Se comincia un altro giorno, la settimana parte
   * dal lunedì di calendario e le righe prima dell'inizio dicono di essere
   * fuori dal periodo. */
  let lunedi;
  if (inizio && numeroSettimana != null) {
    lunedi = lunediDi(new Date(soloGiorno(inizio) + (numeroSettimana - 1) * 7 * GIORNO));
  } else {
    lunedi = lunediDi(oggi);
  }
  const domenica = new Date(soloGiorno(lunedi) + 6 * GIORNO);
  const fine = inizio && durata ? new Date(soloGiorno(inizio) + durata * 7 * GIORNO - GIORNO) : null;

  const etichetta = numeroSettimana != null
    ? "settimana " + numeroSettimana + (durata ? " di " + durata : "")
    : "settimana non registrata: " + (motivo || NON);

  const giorni = [];
  for (let i = 0; i < 7; i += 1) {
    const data = new Date(soloGiorno(lunedi) + i * GIORNO);
    giorni.push({
      data,
      chiave: String(soloGiorno(data)),
      nome: NOMI_GIORNO[i],
      breve: dataBreve(data),
      lunga: dataLungaBreve(data)
    });
  }

  const coperta = Boolean(inizio) && numeroSettimana != null && (!durata || numeroSettimana <= durata);
  return {
    numero: numeroSettimana,
    totale: durata,
    etichetta,
    motivo: motivo || null,
    lunedi,
    domenica,
    inizio,
    fine,
    coperta,
    periodo: periodoTra(lunedi, domenica),
    periodoEtichetta: "Settimana in corso",
    giorni
  };
}

/* Quale scheda tocca a ogni giorno della settimana.
 *
 * L'ordine dei giorni è quello che l'app usa già (comune/distretto-pannello.js):
 *  1. il numero scritto nella scheda (`day`/`giorno`), se c'è;
 *  2. altrimenti il posto della scheda nella rotazione del programma;
 *  3. altrimenti l'ordine delle schede.
 * Con la rotazione, se i giorni a settimana sono più delle schede, la rotazione
 * gira più volte (come in distretto-pannello.js). I giorni che restano sono
 * riposo: nessuna scheda inventata per riempirli.
 */
export function pianoSettimana(schede, rotazione, giorniSettimana) {
  const elenco = Array.isArray(schede) ? schede.filter((s) => s && typeof s === "object") : [];
  const rot = (Array.isArray(rotazione) ? rotazione : []).map((c) => String(c)).filter(Boolean);
  const mappa = new Array(7).fill(null);
  let fonte = null;

  /* Prima la rotazione (o l'ordine delle schede), come fa l'app; il giorno
   * scritto nella scheda, quando c'è, vince sulla sua posizione. */
  if (rot.length) {
    const n = numero(giorniSettimana) || rot.length;
    const quanti = Math.max(1, Math.min(7, n));
    for (let i = 0; i < quanti; i += 1) {
      const codice = rot[i % rot.length];
      mappa[i] = elenco.find((s) => String(s.codice) === codice) || { codice, nome: "", esercizi: [], senzaDati: true };
    }
    fonte = "la rotazione del programma"
      + (quanti > rot.length ? " (gira " + Math.ceil(quanti / rot.length) + " volte nella settimana)" : "");
  } else if (elenco.length) {
    const n = Math.max(1, Math.min(7, numero(giorniSettimana) || elenco.length));
    for (let i = 0; i < Math.min(n, elenco.length); i += 1) mappa[i] = elenco[i];
    fonte = "l'ordine delle schede";
  }

  let conGiorno = 0;
  elenco.forEach((s) => {
    const g = numero(s.giorno);
    if (g == null || g < 1 || g > 7) return;
    conGiorno += 1;
    if (!mappa[g - 1] || mappa[g - 1].senzaDati) mappa[g - 1] = s;
  });
  if (conGiorno) {
    fonte = fonte
      ? fonte + ", più il giorno scritto nella scheda dove c'è"
      : "il giorno scritto nella scheda";
  }
  return { giorni: mappa, fonte };
}

/* Lo stato di un giorno, secondo la regola dichiarata in REGOLA_STATO.
 * `sedute` è quante sedute del Logbook cadono in quel giorno. */
export function statoDelGiorno(giorno, oggi, sedute) {
  const data = dataDaValore(giorno);
  const rif = dataDaValore(oggi) || new Date();
  if (!data) return "fuori";
  if (Number(sedute) > 0) return "completata";
  if (soloGiorno(data) >= soloGiorno(rif)) return "in-programma";
  return "da-confermare";
}

/* Le percentuali intere che sommano 100 (metodo dei resti maggiori): con 1, 2 e
 * 4 su 7 danno 14%, 29% e 57%, come la foto — mai 99 o 101. */
export function percentualiSuCento(valori) {
  const numeri = (Array.isArray(valori) ? valori : []).map((v) => Math.max(0, Number(v) || 0));
  const totale = numeri.reduce((a, b) => a + b, 0);
  if (!totale) return numeri.map(() => 0);
  const grezze = numeri.map((v) => (v / totale) * 100);
  const basi = grezze.map((v) => Math.floor(v));
  let resto = 100 - basi.reduce((a, b) => a + b, 0);
  const ordine = grezze
    .map((v, i) => ({ i, resto: v - Math.floor(v) }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (let k = 0; k < ordine.length && resto > 0; k += 1) {
    basi[ordine[k].i] += 1;
    resto -= 1;
  }
  return basi;
}

const MOTIVO_FUORI = "il programma attivo non copre questa settimana";

/* Il riepilogo pronto per la schermata. */
export function riepilogoSettimana(opzioni) {
  const o = opzioni || {};
  const oggi = dataDaValore(o.oggi) || new Date();
  const sett = settimanaInCorso({ inizio: o.inizio, durata: o.durata, oggi, settimana: o.settimana });
  const piano = pianoSettimana(o.schede, o.rotazione, o.giorni);
  const perGiorno = Object.create(null);
  seduteDatate(o.sedute).forEach((x) => {
    const k = String(soloGiorno(x.data));
    if (!perGiorno[k]) perGiorno[k] = [];
    perGiorno[k].push(x.seduta);
  });

  const haPiano = Boolean(piano.fonte);
  const giorni = sett.giorni.map((g, i) => {
    const data = g.data;
    const dentro = Boolean(sett.inizio)
      && soloGiorno(data) >= soloGiorno(sett.inizio)
      && (!sett.fine || soloGiorno(data) <= soloGiorno(sett.fine))
      && sett.coperta;
    const assegnata = dentro ? piano.giorni[i] : null;
    /* Il riposo è un giorno senza scheda DENTRO un piano che ne ha: senza
     * schede leggibili non si chiama riposo, si dichiara il buco. */
    const riposo = Boolean(dentro && haPiano && !assegnata);
    const sedute = perGiorno[g.chiave] || [];
    const prevista = Boolean(assegnata) || riposo;
    const stato = prevista ? statoDelGiorno(data, oggi, sedute.length) : "fuori";
    const scheda = assegnata && !assegnata.senzaDati ? assegnata : null;
    const tempo = scheda ? tempoScheda(scheda) : null;
    const motivo = prevista
      ? null
      : (dentro ? "nessuna scheda prevista: il programma attivo non ha schede leggibili" : MOTIVO_FUORI);
    return {
      data: g.data,
      chiave: g.chiave,
      nome: g.nome,
      breve: g.breve,
      lunga: g.lunga,
      oggi: soloGiorno(data) === soloGiorno(oggi),
      scheda,
      codice: assegnata ? String(assegnata.codice || "") : "",
      schedaMancante: Boolean(assegnata && assegnata.senzaDati),
      riposo,
      prevista,
      stato,
      statoEtichetta: ETICHETTE_STATO[stato],
      sedute: sedute.length,
      sedutaCodice: sedute.length ? String((sedute[0] && (sedute[0].sessionCode || sedute[0].sheetCode || sedute[0].code)) || "") : "",
      durataSecondi: tempo ? tempo.totale : null,
      durataTesto: tempo ? durataOraria(tempo.totale) : null,
      motivo
    };
  });

  /* Prossima scheda: la prima prevista oggi o dopo con una scheda vera.
   * Se questa settimana non ne ha più, lo si dichiara invece di pescare
   * una scheda passata e chiamarla prossima. */
  const prossimaGiorno = giorni.find((g) => g.stato === "in-programma" && (g.scheda || g.schedaMancante)) || null;
  const prossima = prossimaGiorno ? {
    codice: prossimaGiorno.codice,
    nome: prossimaGiorno.scheda ? String(prossimaGiorno.scheda.nome || "") : "",
    giorno: prossimaGiorno.nome,
    data: prossimaGiorno.lunga,
    oggi: prossimaGiorno.oggi,
    durataTesto: prossimaGiorno.durataTesto,
    schedaMancante: prossimaGiorno.schedaMancante
  } : null;

  /* Panoramica di tutte le settimane dichiarate dal programma: periodo,
   * schede previste in rotazione e sedute registrate in quel periodo.
   * Senza data d'inizio o durata non si inventa un calendario. */
  const codiciPiano = piano.giorni.filter(Boolean).map((x) => String(x.codice || "")).filter(Boolean);
  const settimane = [];
  if (sett.inizio && sett.totale) {
    for (let w = 1; w <= sett.totale; w += 1) {
      const lun = lunediDi(new Date(soloGiorno(sett.inizio) + (w - 1) * 7 * GIORNO));
      const dom = new Date(soloGiorno(lun) + 6 * GIORNO);
      let seduteSettimana = 0;
      for (let i = 0; i < 7; i += 1) {
        const k = String(soloGiorno(lun) + i * GIORNO);
        seduteSettimana += (perGiorno[k] || []).length;
      }
      settimane.push({
        numero: w,
        periodo: periodoTra(lun, dom),
        stato: sett.numero == null ? "fuori" : (w < sett.numero ? "passata" : (w === sett.numero ? "in-corso" : "a-venire")),
        statoEtichetta: sett.numero == null ? "—" : (w < sett.numero ? "Passata" : (w === sett.numero ? "In corso" : "A venire")),
        codici: codiciPiano.slice(),
        sedute: seduteSettimana
      });
    }
  }

  const conto = { completata: 0, "in-programma": 0, "da-confermare": 0, fuori: 0 };
  giorni.forEach((g) => { conto[g.stato] = (conto[g.stato] || 0) + 1; });
  const conStato = giorni.length - conto.fuori;
  const percentuali = percentualiSuCento([conto.completata, conto["in-programma"], conto["da-confermare"]]);

  return {
    programma: String(o.programma || "").trim(),
    /* Passo 108 — quante sedute sono arrivate dal telefono: la pagina lo dice
     * invece di far credere che il Logbook sia vuoto per scelta. */
    daTelefono: Math.max(0, Math.round(Number(o.daTelefono) || 0)),
    prossima,
    settimane,
    settimana: sett,
    giorni,
    piano,
    conto,
    conStato,
    percentuali: {
      completata: percentuali[0],
      inProgramma: percentuali[1],
      daConfermare: percentuali[2]
    },
    regola: REGOLA_STATO,
    fonteScheda: piano.fonte,
    note: {
      settimana: sett.motivo,
      totale: !sett.coperta
        ? (sett.motivo || "nessun programma attivo letto")
        : null
    }
  };
}
