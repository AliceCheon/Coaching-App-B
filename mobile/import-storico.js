/* Barbell Diva B — lo storico dei mesi scorsi entra nell'app (passo 126).
 *
 * Alice: «le circonferenze e i pesi che ho registrato nel corso dei mesi
 * arrivino dentro l'apk, così poi arrivano al pc». I suoi numeri stanno nel
 * file «CLICK DIET 2.5 io.xlsm», foglio «Dati», con una colonna per data
 * (13 mar, 5 mag, 12 giu, 11 lug, 27 ott, 2 dic 2026). Qui diventano gli stessi
 * documenti che l'app scrive quando i numeri li batti a mano:
 *
 *   checkins/{uid}/giorni/{AAAA-MM-GG}
 *     dettagli.peso          { data, kg, nota }        kg
 *     dettagli.circonferenze { collo: 33, … }          cm  (chiavi `data-cm`)
 *     dettagli.pliche        { tricipite: [8,5] }      mm  (chiavi `data-pl`)
 *
 * Come entra: un file CSV con una riga per data (la colonna `data` è
 * obbligatoria), letto dalla card «Storico dei mesi scorsi» in
 * Corpo › Circonferenze, oppure lo storico incluso nell'app
 * (`storico-incluso.js`: le date di Alice). La scrittura è quella di
 * mobile/sync.js (`salvaDettagli`), la stessa dei tasti: il documento è
 * identico a uno scritto a mano, quindi il PC lo legge senza altro lavoro.
 *
 * Regole di casa, tutte qui dentro:
 *  - niente numeri inventati: una cella vuota resta fuori, un numero che non
 *    si legge non diventa 0 e si dichiara (riga, colonna, valore);
 *  - una riga senza data valida si scarta e si dice;
 *  - un giorno che nel cloud ha già valori diversi non si sovrascrive: si
 *    dice quali campi sono rimasti i suoi (`sovrascrivi: true` li forza);
 *  - l'import è ripetibile: rifarlo non crea doppioni, al massimo riempie i
 *    campi che mancavano.
 *
 * Nessuna scrittura diretta al cloud in questo file: si passa da BD_SYNC.
 */

import { SOTTO_CHECKIN, dettagliGrezzi } from "../comune/checkin-telefono.js";
import { STORICO_INCLUSO, ORIGINE } from "./storico-incluso.js?v=b2.59-passo128-audit-dashboard-20261223";

export const CHIAVE = "bd.import.storico.v1";
/* Passo 126 — la nota che si legge nello storico del peso: dice da dove
 * vengono le pesate, così non si confondono con quelle pesate sul telefono. */
export const NOTA_PESO = "importata dall'Excel";

/* Le quindici chiavi della schermata Corpo › Misure (`data-cm`), con le
 * grafie che può avere un'intestazione. «Bicipite rilassato» è il braccio
 * rilassato: nel suo Excel si chiama così. */
export const CIRCONFERENZE = [
  ["spalle", ["spalle"]],
  ["torace", ["torace"]],
  ["braccio_rilassato", ["braccio_rilassato", "bicipite_rilassato", "braccio_ril", "bicipite_ril"]],
  ["braccio_contratto", ["braccio_contratto", "bicipite_contratto", "braccio_con", "bicipite_con"]],
  ["avambraccio", ["avambraccio"]],
  ["vita", ["vita"]],
  ["fianchi", ["fianchi"]],
  ["radice_coscia_dx", ["radice_coscia_dx", "radice_dx", "radice_coscia_destra"]],
  ["radice_coscia_sx", ["radice_coscia_sx", "radice_sx", "radice_coscia_sinistra"]],
  ["caviglia", ["caviglia"]],
  ["polpaccio", ["polpaccio", "polpacci"]],
  ["polpaccio_dx", ["polpaccio_dx", "polpaccio_dr", "polpaccio_destra", "polpaccio_destro"]],
  ["polpaccio_sx", ["polpaccio_sx", "polpaccio_sn", "polpaccio_sinistra", "polpaccio_sinistro"]]
];

/* Le sette pliche del suo plicometro (`data-pl`), in millimetri. Nel suo Excel
 * sono già la media delle tre prese, quindi ognuna entra come una presa sola. */
export const PLICHE = [
  ["pettorale", ["pettorale", "petto", "pettorali"]],
  ["ascellare", ["ascellare", "ascella", "medio_ascellare"]],
  ["tricipite", ["tricipite", "tricipitale", "tricipiti"]],
  ["sottoscapolare", ["sottoscapolare", "subscapolare", "sotto_scapolare"]],
  ["soprailiaca", ["soprailiaca", "sopra_iliaca", "soprailiaca_ant", "soprailiaca_anteriore"]],
  ["addome", ["addome", "addominale", "addominali"]],
  ["coscia", ["coscia"]]
];

const INTESTAZIONI_DATA = ["data", "giorno", "date", "data_misura"];
const INTESTAZIONI_PESO = ["peso", "peso_kg", "kg", "pesata", "peso_kg_"];

const MIN_KG = 25;
const MAX_KG = 350;
const MIN_CM = 1;
const MAX_CM = 300;
const MIN_MM = 1;
const MAX_MM = 100;

/* «Bicipite rilassato » → «bicipite_rilassato»: minuscole, senza accenti,
 * spazi e punti diventano underscore. */
export function norm(v) {
  const s = String(v == null ? "" : v);
  return typeof s.normalize === "function" ? s.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : s;
}
function chiave(h) {
  return norm(h).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/* Quale colonna è: data, peso, una circonferenza, una plica, o niente.
 * «coscia» da sola è la circonferenza; la plica si chiama `plica_coscia`,
 * altrimenti sarebbero lo stesso nome per due misure diverse. */
export function colonna(intestazione) {
  const n = chiave(intestazione);
  if (!n) return null;
  if (INTESTAZIONI_DATA.indexOf(n) >= 0) return { tipo: "data" };
  if (INTESTAZIONI_PESO.indexOf(n) >= 0) return { tipo: "peso" };
  const senza = n.replace(/^(?:pliche|plica|pl)_/, "");
  const prefisso = senza !== n;
  /* v2.93 — misure tolte dalla schermata (collo, polso, glutei, coscia):
   * nei file vecchi restano colonne con questi nomi. Non sono pliche (la
   * plica si chiama plica_coscia) e non sono piu' circonferenze: si saltano. */
  if (!prefisso && ["collo", "polso", "glutei", "coscia"].indexOf(n) >= 0) return null;
  const plica = PLICHE.filter((r) => r[1].indexOf(senza) >= 0)[0];
  const circ = CIRCONFERENZE.filter((r) => r[1].indexOf(n) >= 0)[0];
  if (plica && (prefisso || !circ)) return { tipo: "pliche", chiave: plica[0] };
  if (circ) return { tipo: "circonferenze", chiave: circ[0] };
  if (plica) return { tipo: "pliche", chiave: plica[0] };
  return null;
}

/* Il separatore si guarda sulla prima riga: «;» (all'italiana, così la virgola
 * può fare da decimale), la virgola, o la tabulazione. */
export function separatore(testo) {
  const prima = String(testo || "").split(/\r?\n/).filter((r) => r.trim())[0] || "";
  const conta = (ch) => prima.split(ch).length - 1;
  const punti = conta(";");
  const virgole = conta(",");
  const tab = conta("\t");
  if (tab > punti && tab > virgole) return "\t";
  if (punti && punti >= virgole) return ";";
  return ",";
}

/* Le righe del CSV, con le virgolette come le vuole lo standard (""" dentro
 * le virgolette). Non si interpreta niente: si taglia e basta. */
export function righeCsv(testo, sep) {
  const s = String(testo || "").replace(/^\uFEFF/, "");
  const fuori = [];
  let riga = [];
  let cella = "";
  let dentro = false;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (dentro) {
      if (c === '"') {
        if (s[i + 1] === '"') { cella += '"'; i += 1; } else dentro = false;
      } else cella += c;
      continue;
    }
    if (c === '"') { dentro = true; continue; }
    if (c === sep) { riga.push(cella); cella = ""; continue; }
    if (c === "\n") { riga.push(cella); fuori.push(riga); riga = []; cella = ""; continue; }
    if (c === "\r") continue;
    cella += c;
  }
  riga.push(cella);
  fuori.push(riga);
  return fuori.filter((r) => r.some((v) => String(v).trim() !== ""));
}

/* «68,4» → 68.4 · «» → null (vuoto, non zero) · «abc» → NaN (c'è scritto
 * qualcosa che non è un numero). Chi chiama distingue i due casi. */
export function numero(v) {
  const s = String(v == null ? "" : v).trim().replace(/\s/g, "").replace("%", "").replace(",", ".");
  if (!s) return null;
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return NaN;
  return Number(s);
}

function leggibile(v, min, max) {
  const n = numero(v);
  if (n == null) return { vuoto: true };
  if (Number.isNaN(n) || n < min || n > max) return { errore: true };
  return { valore: Math.round(n * 10) / 10 };
}

/* «2026-03-13» · «13/03/2026» · «13-03-2026» · «13.3.2026» → «2026-03-13».
 * Una data che non esiste (31/02) non si raddrizza: torna null. */
export function dataIso(v) {
  const s = String(v == null ? "" : v).trim();
  if (!s) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(s);
  const it = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(s);
  let a, m, g;
  if (iso) { a = Number(iso[1]); m = Number(iso[2]); g = Number(iso[3]); }
  else if (it) { g = Number(it[1]); m = Number(it[2]); a = Number(it[3]); }
  else return null;
  if (a < 1900 || a > 2100 || m < 1 || m > 12 || g < 1 || g > 31) return null;
  const d = new Date(Date.UTC(a, m - 1, g));
  if (d.getUTCFullYear() !== a || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== g) return null;
  const due = (n) => (n < 10 ? "0" : "") + n;
  return a + "-" + due(m) + "-" + due(g);
}

/* Il CSV intero → i documenti del giorno, con tutto quello che non si è
 * potuto leggere dichiarato. Ordine per data, dal più vecchio. */
export function leggiCsv(testo) {
  const sep = separatore(testo);
  const righe = righeCsv(testo, sep);
  if (!righe.length) return { ok: false, errore: "Il file è vuoto: la prima riga deve avere le intestazioni." };
  const intestazioni = righe[0].map((h) => String(h || "").trim());
  const colonne = intestazioni.map((h) => colonna(h));
  const iData = colonne.map((c, i) => (c && c.tipo === "data" ? i : -1)).filter((i) => i >= 0)[0];
  if (iData == null || iData < 0) {
    return { ok: false, errore: "Manca la colonna «data»: la prima riga del file deve avere le intestazioni (data;peso;collo;…)." };
  }
  const ignorate = intestazioni.filter((h, i) => h && !colonne[i]);

  const giorni = {};
  const ordine = [];
  const scartate = [];
  const celle = [];
  let righeLette = 0;

  for (let r = 1; r < righe.length; r += 1) {
    const riga = righe[r];
    const numeroRiga = r + 1;
    righeLette += 1;
    const giorno = dataIso(riga[iData]);
    if (!giorno) {
      scartate.push({ riga: numeroRiga, motivo: "data non leggibile", valore: String(riga[iData] || "").trim() });
      continue;
    }
    const circonferenze = {};
    const pliche = {};
    let peso = null;
    colonne.forEach((c, i) => {
      if (!c || c.tipo === "data") return;
      const grezzo = String(riga[i] == null ? "" : riga[i]).trim();
      if (grezzo === "") return;
      const min = c.tipo === "peso" ? MIN_KG : c.tipo === "pliche" ? MIN_MM : MIN_CM;
      const max = c.tipo === "peso" ? MAX_KG : c.tipo === "pliche" ? MAX_MM : MAX_CM;
      const letto = leggibile(grezzo, min, max);
      if (letto.errore) {
        celle.push({
          riga: numeroRiga,
          colonna: intestazioni[i],
          valore: grezzo,
          motivo: c.tipo === "peso" ? "non è un peso in kg (25-350)" : c.tipo === "pliche" ? "non è una plica in mm (1-100)" : "non è una circonferenza in cm (1-300)"
        });
        return;
      }
      if (letto.vuoto) return;
      if (c.tipo === "peso") peso = letto.valore;
      else if (c.tipo === "pliche") pliche[c.chiave] = [letto.valore];
      else circonferenze[c.chiave] = letto.valore;
    });
    const dettagli = {};
    if (peso != null) dettagli.peso = { data: giorno, kg: peso, nota: NOTA_PESO };
    if (Object.keys(circonferenze).length) dettagli.circonferenze = circonferenze;
    if (Object.keys(pliche).length) dettagli.pliche = pliche;
    if (!Object.keys(dettagli).length) {
      scartate.push({ riga: numeroRiga, motivo: "nessun valore leggibile", valore: giorno });
      continue;
    }
    /* Due righe con la stessa data: si uniscono, i campi scritti per primi
     * restano (una seconda riga riempie solo quello che mancava). */
    if (giorni[giorno]) {
      const prima = giorni[giorno].dettagli;
      if (!prima.peso && dettagli.peso) prima.peso = dettagli.peso;
      if (dettagli.circonferenze) prima.circonferenze = Object.assign({}, dettagli.circonferenze, prima.circonferenze || {});
      if (dettagli.pliche) prima.pliche = Object.assign({}, dettagli.pliche, prima.pliche || {});
      continue;
    }
    giorni[giorno] = { giorno, dettagli };
    ordine.push(giorno);
  }

  const elenco = ordine.sort().map((g) => giorni[g]);
  if (!elenco.length) {
    return { ok: false, errore: "Nessuna riga con una data valida e almeno un valore.", scartate, celle, ignorate, righeLette };
  }
  const contaCirc = elenco.filter((g) => g.dettagli.circonferenze).length;
  const contaPli = elenco.filter((g) => g.dettagli.pliche).length;
  const contaPeso = elenco.filter((g) => g.dettagli.peso).length;
  return {
    ok: true,
    giorni: elenco,
    scartate,
    celle,
    ignorate,
    righeLette,
    dal: elenco[0].giorno,
    al: elenco[elenco.length - 1].giorno,
    conta: { giorni: elenco.length, peso: contaPeso, circonferenze: contaCirc, pliche: contaPli }
  };
}

/* --- il giorno che c'è già: leggere, unire, non calpestare ---------------- */
function kgDi(v) {
  const n = numero(v);
  return n == null || Number.isNaN(n) || n < MIN_KG || n > MAX_KG ? null : Math.round(n * 10) / 10;
}
function cmDi(v) {
  const n = numero(v);
  return n == null || Number.isNaN(n) || n < MIN_CM || n > MAX_CM ? null : Math.round(n * 10) / 10;
}
function mmDi(v) {
  const n = numero(v);
  return n == null || Number.isNaN(n) || n < MIN_MM || n > MAX_MM ? null : Math.round(n * 10) / 10;
}

/* I dettagli grezzi di un documento del giorno → i tre gruppi con le chiavi
 * del telefono, solo i numeri che si leggono. */
export function gruppiDettagli(detto) {
  /* Il documento del giorno si può passare intero o già ripulito: le due
   * forme di scrittura (`dettagli.peso` e `dettagli: {peso}`) le conosce
   * `dettagliGrezzi`, e così i valori già nel cloud non si perdono. */
  const grezzo = detto && typeof detto === "object" ? detto : {};
  const d = Object.assign({}, grezzo, dettagliGrezzi(grezzo));
  const peso = d.peso && typeof d.peso === "object" ? kgDi(d.peso.kg) : null;
  const circonferenze = {};
  if (d.circonferenze && typeof d.circonferenze === "object") {
    CIRCONFERENZE.forEach((c) => {
      const v = cmDi(d.circonferenze[c[0]]);
      if (v != null) circonferenze[c[0]] = v;
    });
  }
  const pliche = {};
  if (d.pliche && typeof d.pliche === "object") {
    PLICHE.forEach((c) => {
      const grezzo = d.pliche[c[0]];
      const lista = (Array.isArray(grezzo) ? grezzo : grezzo == null ? [] : [grezzo]).map(mmDi).filter((x) => x != null);
      if (lista.length) pliche[c[0]] = lista;
    });
  }
  return { peso, circonferenze, pliche };
}

const ugualiNum = (a, b) => Math.abs(Number(a) - Number(b)) < 0.05;
const ugualiLista = (a, b) => a.length === b.length && a.every((v, i) => ugualiNum(v, b[i]));

/* Il nuovo giorno dentro quello che c'è già. Non si sovrascrive un valore che
 * c'è (si dichiara il conflitto), a meno di `sovrascrivi: true`. Il gruppo
 * che si scrive è SEMPRE intero (esistenti + nuovi): `dettagli.circonferenze`
 * si scrive come un blocco unico, e un blocco parziale si porterebbe via le
 * chiavi che non nomina. */
export function unisciDettagli(esistenti, nuovi, opz) {
  const o = opz || {};
  const e = gruppiDettagli(esistenti);
  const n = gruppiDettagli(nuovi);
  const daScrivere = {};
  const conflitti = [];
  const uguali = [];

  if (n.peso != null) {
    if (e.peso == null) daScrivere.peso = nuovi.peso;
    else if (ugualiNum(e.peso, n.peso)) uguali.push({ campo: "peso", valore: n.peso });
    else if (o.sovrascrivi) daScrivere.peso = nuovi.peso;
    else conflitti.push({ campo: "peso", cera: e.peso, nuovo: n.peso });
  }

  const circ = {};
  let circScritte = 0;
  Object.keys(n.circonferenze).forEach((k) => {
    circ[k] = e.circonferenze[k] != null ? e.circonferenze[k] : n.circonferenze[k];
    if (e.circonferenze[k] == null) { circScritte += 1; return; }
    if (ugualiNum(e.circonferenze[k], n.circonferenze[k])) { uguali.push({ campo: "circonferenze", chiave: k, valore: n.circonferenze[k] }); return; }
    if (o.sovrascrivi) { circ[k] = n.circonferenze[k]; circScritte += 1; return; }
    conflitti.push({ campo: "circonferenze", chiave: k, cera: e.circonferenze[k], nuovo: n.circonferenze[k] });
  });
  Object.keys(e.circonferenze).forEach((k) => { if (circ[k] == null) circ[k] = e.circonferenze[k]; });
  if (circScritte) daScrivere.circonferenze = circ;

  const pli = {};
  let pliScritte = 0;
  Object.keys(n.pliche).forEach((k) => {
    pli[k] = e.pliche[k] != null ? e.pliche[k] : n.pliche[k];
    if (e.pliche[k] == null) { pliScritte += 1; return; }
    if (ugualiLista(e.pliche[k], n.pliche[k])) { uguali.push({ campo: "pliche", chiave: k, valore: n.pliche[k] }); return; }
    if (o.sovrascrivi) { pli[k] = n.pliche[k]; pliScritte += 1; return; }
    conflitti.push({ campo: "pliche", chiave: k, cera: e.pliche[k], nuovo: n.pliche[k] });
  });
  Object.keys(e.pliche).forEach((k) => { if (pli[k] == null) pli[k] = e.pliche[k]; });
  if (pliScritte) daScrivere.pliche = pli;

  return { daScrivere, conflitti, uguali };
}

/* --- il ponte con l'app: leggere il giorno dal cloud e scriverlo ---------- */
function messaggio(e) {
  return (e && (e.message || e.code)) || "errore sconosciuto";
}

async function leggiGiorno(c, giorno) {
  try {
    const d = await c.db.collection("checkins").doc(c.uid).collection(SOTTO_CHECKIN).doc(giorno).get();
    if (d && d.exists) return dettagliGrezzi(d.data ? d.data() : {});
  } catch (e) { /* si prova la vecchia posizione, come lo storico */ }
  try {
    const d = await c.db.collection("checkins").doc(giorno).get();
    if (d && d.exists) {
      const dato = d.data ? d.data() : {};
      if (!dato.uid || String(dato.uid) === String(c.uid)) return dettagliGrezzi(dato);
    }
  } catch (e) { /* nessun giorno: si scrive da zero */ }
  return {};
}

/* Quanti valori singoli sono entrati: 1 per il peso, 1 per ogni
 * circonferenza, 1 per ogni plica. Un giorno non è «un campo»: è la somma di
 * quello che ha dentro, ed è il numero che dice quanto lavoro si è risparmiato. */
export function quantiValori(dettagli) {
  const d = dettagli || {};
  let n = 0;
  if (d.peso) n += 1;
  if (d.circonferenze) n += Object.keys(d.circonferenze).length;
  if (d.pliche) n += Object.keys(d.pliche).length;
  return n;
}

function riassunto(letto, esiti) {
  const scritti = esiti.filter((e) => e.scritto);
  const campi = scritti.reduce((n, e) => n + (e.valori || 0), 0);
  const conflitti = [];
  esiti.forEach((e) => (e.conflitti || []).forEach((c) => conflitti.push({ giorno: e.giorno, campo: c.campo, chiave: c.chiave || "", cera: c.cera, nuovo: c.nuovo })));
  return {
    ok: true,
    dal: letto.dal,
    al: letto.al,
    date: letto.giorni.length,
    scritte: scritti.length,
    invariate: esiti.filter((e) => !e.scritto && !e.errore).length,
    campi,
    conflitti,
    errori: esiti.filter((e) => e.errore).map((e) => ({ giorno: e.giorno, motivo: e.errore })),
    scartate: letto.scartate,
    celle: letto.celle,
    ignorate: letto.ignorate,
    conta: letto.conta,
    esiti
  };
}

/* Il riepilogo in una frase, per la card e per il messaggio finale. */
export function testoEsito(esito) {
  if (!esito) return "";
  if (!esito.ok) return "Non importato: " + (esito.motivo || "errore sconosciuto");
  const e = esito;
  const date = e.scritte
    ? e.scritte + (e.scritte === 1 ? " data importata" : " date importate")
    : "niente da scrivere: c'erano già";
  const periodo = e.dal && e.al ? " · dal " + e.dal.split("-").reverse().join("/") + " al " + e.al.split("-").reverse().join("/") : "";
  const parti = [date + periodo];
  if (e.scritte) parti.push(e.campi + (e.campi === 1 ? " valore" : " valori"));
  if (e.invariate) parti.push(e.invariate + (e.invariate === 1 ? " giorno uguale a com'era" : " giorni uguali a com'erano"));
  if (e.conflitti.length) parti.push(e.conflitti.length + (e.conflitti.length === 1 ? " valore lasciato il tuo" : " valori lasciati i tuoi"));
  if (e.errori.length) parti.push(e.errori.length + (e.errori.length === 1 ? " giorno non scritto" : " giorni non scritti"));
  if (e.scartate.length) parti.push(e.scartate.length + (e.scartate.length === 1 ? " riga scartata" : " righe scartate"));
  if (e.celle.length) parti.push(e.celle.length + (e.celle.length === 1 ? " numero illeggibile" : " numeri illeggibili"));
  return "✓ " + parti.join(" · ");
}

/* L'import vero. `testo` è il CSV; senza `db`/`uid` si collega con la sessione
 * di sync.js. La scrittura è `salvaDettagli`, una chiamata per giorno. */
export async function importa(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const letto = leggiCsv(String(o.testo == null ? "" : o.testo));
  if (!letto.ok) return { ok: false, motivo: letto.errore, scartate: letto.scartate || [], celle: letto.celle || [] };
  if (!o.db || !o.uid) {
    const B = win && win.BD_SYNC;
    if (!B || typeof B.collega !== "function" || typeof B.salvaDettagli !== "function") {
      return { ok: false, motivo: "Cloud non collegato: riapri la pagina e riprova.", scartate: letto.scartate, celle: letto.celle };
    }
    let c;
    try {
      c = await B.collega(o.sdk || (win && win.firebase), o.config || (win && win.BD_B));
    } catch (e) {
      return { ok: false, motivo: "Cloud non collegato: " + messaggio(e), scartate: letto.scartate, celle: letto.celle };
    }
    return scriviGiorni({ ...o, testo: o.testo, c, B, letto });
  }
  return scriviGiorni({ ...o, letto });
}

async function scriviGiorni(o) {
  const letto = o.letto;
  const c = o.c || { db: o.db, uid: o.uid };
  const B = o.B || (o.finestra || (typeof window !== "undefined" ? window : null) || {}).BD_SYNC;
  const esiti = [];
  for (const g of letto.giorni) {
    const esistente = await leggiGiorno(c, g.giorno);
    const unito = unisciDettagli(esistente, g.dettagli, { sovrascrivi: !!o.sovrascrivi });
    if (!Object.keys(unito.daScrivere).length) {
      esiti.push({ giorno: g.giorno, scritto: false, conflitti: unito.conflitti });
      continue;
    }
    try {
      await B.salvaDettagli({ sdk: o.sdk, db: c.db, uid: c.uid, giorno: g.giorno, dettagli: unito.daScrivere });
      esiti.push({ giorno: g.giorno, scritto: true, campi: Object.keys(unito.daScrivere), valori: quantiValori(unito.daScrivere), conflitti: unito.conflitti });
    } catch (e) {
      esiti.push({ giorno: g.giorno, scritto: false, conflitti: unito.conflitti, errore: messaggio(e) });
    }
  }
  return riassunto(letto, esiti);
}

/* Lo storico incluso nell'app (le date di Alice). Quando entra davvero, lo
 * segna: la card si legge «già importato il …» e l'import automatico non ci
 * riprova a ogni apertura. */
export function importaIncluso(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  return importa(Object.assign({}, o, { testo: STORICO_INCLUSO })).then((esito) => {
    if (esito && esito.ok) segnaFatto(win, esito);
    return esito;
  });
}

/* Cosa è entrato, scritto nella memoria del telefono. */
export function segnaFatto(win, esito) {
  if (!esito || !esito.ok) return;
  scriviStato(win, {
    fatto: true,
    quando: new Date().toISOString(),
    dal: esito.dal,
    al: esito.al,
    date: esito.scritte || esito.date,
    campi: esito.campi,
    conflitti: (esito.conflitti || []).length
  });
}

/* --- la memoria: cosa è già entrato, per non rifarlo ogni volta ---------- */
export function stato(win) {
  try {
    const g = win && win.localStorage ? win.localStorage.getItem(CHIAVE) : null;
    return g ? JSON.parse(g) : null;
  } catch (e) { return null; }
}
function scriviStato(win, valore) {
  try { if (win && win.localStorage) win.localStorage.setItem(CHIAVE, JSON.stringify(valore)); } catch (e) { /* senza memoria si rifà */ }
}

/* La riga della card: cosa è entrato, quando, o «mai importato». */
export function testoStato(win) {
  const s = stato(win);
  if (!s || !s.fatto) return "Mai importato da qui: le date dell'Excel non sono ancora entrate nell'app.";
  const quando = s.quando ? String(s.quando).slice(0, 10).split("-").reverse().join("/") : "";
  const dal = s.dal ? s.dal.split("-").reverse().join("/") : "";
  const al = s.al ? s.al.split("-").reverse().join("/") : "";
  return "Già importato" + (quando ? " il " + quando : "") + ": " + (s.date || 0) + " date" + (dal && al ? " (" + dal + " → " + al + ")" : "") + " · peso, circonferenze e pliche come sono nel file.";
}

export const ORIGINE_INCLUSA = ORIGINE;

/* L'import si fa da solo UNA volta, quando l'app si apre dopo questo
 * aggiornamento: Alice non deve cercare niente. Se il cloud non risponde si
 * riprova, ma non a ogni respiro (una volta ogni sei ore). */
export function auto(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  if (!win) return Promise.resolve({ ok: false, motivo: "nessuna pagina" });
  const s = stato(win);
  if (s && s.fatto) return Promise.resolve({ ok: true, saltato: "già importato", stato: s });
  const adesso = o.adesso ? Number(o.adesso()) : Date.now();
  if (s && s.tentativo && adesso - Number(s.tentativo) < 6 * 3600 * 1000) {
    return Promise.resolve({ ok: true, saltato: "riprovo più tardi", stato: s });
  }
  scriviStato(win, Object.assign({}, s || {}, { tentativo: adesso }));
  return importaIncluso(Object.assign({}, o, { finestra: win }))
    .catch((e) => ({ ok: false, motivo: messaggio(e) }));
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_IMPORT_STORICO = {
    importa,
    importaIncluso,
    auto,
    stato,
    testoStato,
    testoEsito,
    leggiCsv,
    unisciDettagli,
    gruppiDettagli,
    dataIso,
    numero,
    colonna,
    CHIAVE,
    CIRCONFERENZE,
    PLICHE,
    STORICO_INCLUSO,
    ORIGINE
  };
}
