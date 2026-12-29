/* Barbell Diva B — lo storico di peso, circonferenze e pliche del telefono
 * (passo 94, plicometria al passo 96).
 *
 * Alice: «vuole inserire le pesate e le circonferenze dei mesi scorsi, una per
 * una, e ritrovarle in ordine»; «un cestino su ogni riga, che cancella davvero
 * quel giorno»; poi «fai anche la plicometria così».
 *
 * Dove vivono i numeri (come la pesata del passo 91): nello STESSO documento
 * del giorno, `checkins/{AAAA-MM-GG}`, dentro `dettagli`:
 *
 *   dettagli.peso          = { data, kg, nota }        (scritto da peso.js)
 *   dettagli.circonferenze = { collo, spalle, … }      (scritto qui)
 *   dettagli.pliche        = { tricipite: [8,9,8], … } (scritto qui, in mm)
 *
 * Le chiavi sono quelle della schermata (`data-cm`), una per riga misurata.
 *
 * Lo storico NON è una lista finta: si legge dai documenti del giorno della
 * sessione anonima del telefono (`uid`), si unisce a quello già salvato su
 * questo telefono (localStorage, così una pesata appena scritta c'è subito) e,
 * solo per le pesate, a quello che il PC pubblica (che può contenere le pesate
 * della scheda: quelle righe non hanno il cestino, perché non vivono in un
 * documento del telefono).
 *
 * Il cestino toglie il campo dal documento (`dettagli.peso` o
 * `dettagli.circonferenze`) con la scrittura di sync.js: se la scrittura
 * fallisce la riga resta e il motivo si dice. Nessuna riga nascosta a schermo.
 *
 * Regola di sempre: un numero che non si legge non diventa 0, e un elenco
 * vuoto dice che è vuoto invece di inventare righe.
 */

import { dettagliGrezzi, unisciDocumentiCheckin, SOTTO_CHECKIN } from "../comune/checkin-telefono.js";
import { leggiFitdays, leggiFitdaysDaRighe, testoFitdays } from "../comune/fitdays-immagine.js";
import { leggiTestoImmagine } from "./testo-immagine.js";

const COLLEZIONE = "checkins";
const CHIAVE_CACHE = "bd.storico.v1";
const CHIAVE_TOMBE = "bd.storico.cancellati.v1";
const GIORNI_TOMBA = 7;
const LIMITE_DOCUMENTI = 500;
const MIN_CM = 1;
const MAX_CM = 300;

const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

/* Le stesse chiavi della schermata Corpo › Misure (`data-cm`), con
 * l'etichetta breve che si usa nelle righe dello storico. */
export const MISURE = [
  ["collo", "Collo"],
  ["spalle", "Spalle"],
  ["torace", "Torace"],
  ["braccio_rilassato", "Braccio rilassato"],
  ["braccio_contratto", "Braccio contratto"],
  ["avambraccio", "Avambraccio"],
  ["polso", "Polso"],
  ["vita", "Vita"],
  ["fianchi", "Fianchi"],
  ["glutei", "Glutei"],
  ["coscia", "Coscia"],
  ["radice_coscia_dx", "Radice coscia DX"],
  ["radice_coscia_sx", "Radice coscia SX"],
  ["caviglia", "Caviglia"],
  ["polpaccio", "Polpaccio"]
];

const ETICHETTE = MISURE.reduce((acc, r) => { acc[r[0]] = r[1]; return acc; }, {});

/* Le sette pliche della schermata Corpo › Pliche, con le chiavi dei campi
 * (`data-pl`) e il nome breve per lo storico. Sono in millimetri. */
export const PLICHE = [
  ["tricipite", "Tricipite"],
  ["sottoscapolare", "Sottoscapolare"],
  ["pettorale", "Pettorale"],
  ["ascellare", "Ascellare"],
  ["soprailiaca", "Soprailiaca"],
  ["addome", "Addome"],
  ["coscia", "Coscia"]
];

const ETICHETTE_P = PLICHE.reduce((acc, r) => { acc[r[0]] = r[1]; return acc; }, {});
const RIPRESE = ["r1", "r2", "r3"];
const ORDINALI = ["1ª", "2ª", "3ª"];

/* Una plica in millimetri: tra 1 e 100. Sotto l'1 o sopra i 100 non è una
 * misura presa con il calibro: resta fuori e si dice perché, mai 0. */
const MIN_MM = 1;
const MAX_MM = 100;

const due = (n) => (n < 10 ? "0" : "") + n;

export function giornoLocale(d) {
  const x = d instanceof Date ? d : new Date();
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

/* «2026-12-10» → «10 dic». */
export function dataBreve(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? Number(m[3]) + " " + MESI[Number(m[2]) - 1] : "—";
}

export function numeroCm(v) {
  const s = String(v == null ? "" : v).trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < MIN_CM || n > MAX_CM) return null;
  return Math.round(n * 10) / 10;
}

const uno = (n) => String(n).replace(".", ",");

/* Una plica in mm: la virgola vale, e una cifra decimale basta (il calibro
 * legge a mezzo millimetro). Fuori da 1-100 non è una plica: null. */
export function numeroMm(v) {
  const s = String(v == null ? "" : v).trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < MIN_MM || n > MAX_MM) return null;
  return Math.round(n * 10) / 10;
}

/* La mediana di una serie di pliche: le tre prese non si sommano, si prende
 * quella di mezzo (come farà il PC con Jackson-Pollock). */
export function medianaMm(valori) {
  const v = (Array.isArray(valori) ? valori : [])
    .map(numeroMm)
    .filter((x) => x != null)
    .sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : Math.round(((v[m - 1] + v[m]) / 2) * 10) / 10;
}

/* Un kg si legge solo se è davvero una pesata: 30-250, come in peso.js. */
function kgValido(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 30 && n <= 250 ? Math.round(n * 10) / 10 : null;
}

function esc(t) {
  return String(t == null ? "" : t)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/* --- lettura della schermata Misure ------------------------------------- */
export function leggiCirconferenze(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "La schermata delle misure non è in pagina." };
  const campoData = doc.querySelector("#circData");
  const data = String((campoData && campoData.value) || "").trim();
  const giorno = /^\d{4}-\d{2}-\d{2}$/.test(data)
    ? data
    : giornoLocale(typeof adesso === "function" ? adesso() : adesso instanceof Date ? adesso : new Date());
  const valori = {};
  for (const coppia of MISURE) {
    const chiave = coppia[0];
    const nodo = doc.querySelector('[data-cm="' + chiave + '"]');
    const grezzo = String((nodo && nodo.value) || "").trim();
    if (!grezzo) continue;
    const cm = numeroCm(grezzo);
    if (cm == null) {
      return { errore: "La misura «" + ETICHETTE[chiave] + "» non si legge: scrivi un numero in cm (es. 72,5)." };
    }
    valori[chiave] = cm;
  }
  if (!Object.keys(valori).length) {
    return { errore: "Nessuna misura da salvare: riempi almeno un campo, poi salva." };
  }
  return { giorno, valori };
}

/* Le misure di un documento già salvato, ripulite: solo chiavi vere e numeri
 * leggibili. Un valore che non si legge resta fuori, non diventa 0. */
export function valoriSalvati(grezzo) {
  if (!grezzo || typeof grezzo !== "object") return null;
  const valori = {};
  for (const coppia of MISURE) {
    const cm = numeroCm(grezzo[coppia[0]]);
    if (cm != null) valori[coppia[0]] = cm;
  }
  return Object.keys(valori).length ? valori : null;
}

/* «Vita 72 · Fianchi 98 · Coscia 58 cm» — quello che c'è, niente altro. */
export function testoMisure(valori) {
  const pezzi = [];
  for (const coppia of MISURE) {
    const v = valori && valori[coppia[0]];
    if (v == null) continue;
    pezzi.push(coppia[1] + " " + uno(v));
  }
  return pezzi.length ? pezzi.join(" · ") + " cm" : "";
}

/* --- le pliche: lettura della schermata, salvataggio, righe ------------- */
/* Le tre prese di un sito: si leggono dalla schermata (`data-pl` + `data-r`).
 * Una cella vuota resta fuori; un numero illeggibile ferma il salvataggio e
 * dice quale sito e quale presa. Nessuno zero inventato. */
export function leggiPliche(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "La schermata delle pliche non è in pagina." };
  const campoData = doc.querySelector("#plicheData");
  const data = String((campoData && campoData.value) || "").trim();
  const giorno = /^\d{4}-\d{2}-\d{2}$/.test(data)
    ? data
    : giornoLocale(typeof adesso === "function" ? adesso() : adesso instanceof Date ? adesso : new Date());
  const valori = {};
  for (const coppia of PLICHE) {
    const chiave = coppia[0];
    const prese = [];
    for (let i = 0; i < RIPRESE.length; i += 1) {
      const nodo = doc.querySelector('[data-pl="' + chiave + '"][data-r="' + RIPRESE[i] + '"]');
      const grezzo = String((nodo && nodo.value) || "").trim();
      if (!grezzo) continue;
      const mm = numeroMm(grezzo);
      if (mm == null) {
        return { errore: "La plica «" + ETICHETTE_P[chiave] + "» (" + ORDINALI[i] + ") non si legge: scrivi i millimetri (es. 8,5)." };
      }
      prese.push(mm);
    }
    if (prese.length) valori[chiave] = prese;
  }
  if (!Object.keys(valori).length) {
    return { errore: "Nessuna plica da salvare: riempi almeno una cella, poi salva." };
  }
  return { giorno, valori };
}

/* Le pliche di un documento già salvato, ripulite: solo le sette chiavi vere,
 * solo numeri leggibili. Un sito vuoto resta fuori (non diventa [0]). */
export function plicheSalvate(grezzo) {
  if (!grezzo || typeof grezzo !== "object") return null;
  const valori = {};
  for (const coppia of PLICHE) {
    const grezze = grezzo[coppia[0]];
    const lista = (Array.isArray(grezze) ? grezze : grezze == null ? [] : [grezze])
      .map(numeroMm)
      .filter((x) => x != null);
    if (lista.length) valori[coppia[0]] = lista;
  }
  return Object.keys(valori).length ? valori : null;
}

/* Le sette mediane + la somma. `completo` dice se ci sono tutti e sette i
 * siti: la somma parziale non è quella che entra nella formula del PC. */
export function sommaPliche(valori) {
  const siti = {};
  let somma = 0;
  let quanti = 0;
  for (const coppia of PLICHE) {
    const m = medianaMm(valori && valori[coppia[0]]);
    if (m == null) continue;
    siti[coppia[0]] = m;
    somma += m;
    quanti += 1;
  }
  if (!quanti) return null;
  return { siti, somma: Math.round(somma * 10) / 10, quanti, completo: quanti === PLICHE.length };
}

/* «7 siti · somma 84 mm» — oppure «4 siti · somma 46 mm», che dice da sé di
 * non essere la somma a sette. */
export function testoPliche(valori) {
  const s = sommaPliche(valori);
  if (!s) return "";
  return s.quanti + (s.quanti === 1 ? " sito" : " siti") + " · somma " + uno(s.somma) + " mm";
}

/* --- memoria locale: il ponte fra il salvataggio e il ridisegno ---------- */
/* Le circonferenze non hanno una memoria loro altrove: si tengono qui, così
 * una misura appena salvata compare subito senza aspettare il cloud. Le pesate
 * invece hanno già la loro (`bd.peso.v1`, di peso.js): una sola memoria per
 * dato, altrimenti una cancellazione ne lascerebbe una copia indietro. */
export function leggiCache(win) {
  try {
    const grezzo = win && win.localStorage ? win.localStorage.getItem(CHIAVE_CACHE) : null;
    if (!grezzo) return { circonferenze: [], pliche: [] };
    const letto = JSON.parse(grezzo);
    return {
      circonferenze: Array.isArray(letto && letto.circonferenze) ? letto.circonferenze : [],
      pliche: Array.isArray(letto && letto.pliche) ? letto.pliche : []
    };
  } catch (e) { return { circonferenze: [], pliche: [] }; }
}

export function scriviCache(win, dati) {
  const d = dati && typeof dati === "object" ? dati : {};
  try {
    if (win && win.localStorage) {
      win.localStorage.setItem(CHIAVE_CACHE, JSON.stringify({
        circonferenze: Array.isArray(d.circonferenze) ? d.circonferenze : [],
        pliche: Array.isArray(d.pliche) ? d.pliche : []
      }));
    }
  } catch (e) { /* senza memoria locale resta lo storico letto dal cloud */ }
}

/* Lo storico del peso salvato su questo telefono: quello di peso.js (la sua
 * memoria, `bd.peso.v1`), letto dalla sua presa se c'è, altrimenti dalla
 * chiave. Un kg che non si legge resta fuori. */
export function storiaPeso(win) {
  const P = win && win.BD_PESO;
  let elenco = [];
  if (P && typeof P.leggiStoria === "function") {
    try { elenco = P.leggiStoria(win, null) || []; } catch (e) { elenco = []; }
  } else {
    try {
      const grezzo = win && win.localStorage ? win.localStorage.getItem("bd.peso.v1") : null;
      const letto = grezzo ? JSON.parse(grezzo) : null;
      elenco = Array.isArray(letto) ? letto : [];
    } catch (e) { elenco = []; }
  }
  return (Array.isArray(elenco) ? elenco : [])
    .map((r) => {
      const kg = kgValido(r && r.kg);
      const giorno = String((r && (r.giorno || r.data)) || "");
      return kg != null && /^\d{4}-\d{2}-\d{2}$/.test(giorno) ? { giorno, kg, nota: String(r.nota || "") } : null;
    })
    .filter(Boolean);
}

/* Riscrive lo storico del peso del telefono dopo una cancellazione: se resta
 * una copia in `bd.peso.v1`, la riga cancellata tornerebbe al ridisegno. */
function riscriviPeso(win, elenco) {
  const P = win && win.BD_PESO;
  const buoni = (Array.isArray(elenco) ? elenco : [])
    .filter((r) => r && /^\d{4}-\d{2}-\d{2}$/.test(String(r.giorno)) && kgValido(r.kg) != null)
    .map((r) => ({ giorno: r.giorno, kg: kgValido(r.kg) }));
  if (P && typeof P.scriviStoria === "function") {
    try { P.scriviStoria(win, buoni); return; } catch (e) { /* si prova la chiave */ }
  }
  try {
    if (win && win.localStorage) win.localStorage.setItem("bd.peso.v1", JSON.stringify(buoni));
  } catch (e) { /* niente memoria locale */ }
}

function leggiTombe(win) {
  try {
    const grezzo = win && win.localStorage ? win.localStorage.getItem(CHIAVE_TOMBE) : null;
    if (!grezzo) return {};
    const letto = JSON.parse(grezzo);
    return letto && typeof letto === "object" ? letto : {};
  } catch (e) { return {}; }
}

/* Il giorno cancellato non torna dallo storico pubblicato (il PC lo
 * ripubblica fra qualche minuto): la tomba vale una settimana, poi scade. Una
 * pesata nuova per lo stesso giorno la toglie subito. */
function segnaTomba(win, tipo, giorno) {
  const tombe = leggiTombe(win);
  tombe[tipo + ":" + giorno] = new Date().toISOString();
  try { if (win && win.localStorage) win.localStorage.setItem(CHIAVE_TOMBE, JSON.stringify(tombe)); } catch (e) { /* si perde solo il filtro */ }
}

function togliTomba(win, tipo, giorno) {
  const tombe = leggiTombe(win);
  if (!(tipo + ":" + giorno in tombe)) return;
  delete tombe[tipo + ":" + giorno];
  try { if (win && win.localStorage) win.localStorage.setItem(CHIAVE_TOMBE, JSON.stringify(tombe)); } catch (e) { /* niente */ }
}

function tombeValide(win) {
  const tombe = leggiTombe(win);
  const adesso = Date.now();
  const valide = {};
  Object.keys(tombe).forEach((k) => {
    const quando = Date.parse(String(tombe[k] || ""));
    if (!Number.isFinite(quando)) return;
    if (adesso - quando <= GIORNI_TOMBA * 86400000) valide[k] = quando;
  });
  return valide;
}

/* Le pesate pubblicate dal PC: `giorni` (30, crescenti) oppure `storico`
 * (le ultime, con `iso`). Sono righe della scheda o del telefono: il cestino
 * si mette solo su quelle che vengono dal documento del giorno. */
function pubblicate(pesoPubblicato) {
  const p = pesoPubblicato && typeof pesoPubblicato === "object" ? pesoPubblicato : {};
  const out = [];
  const metti = (giorno, kg, nota) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(giorno || ""))) return;
    const k = kgValido(kg);
    if (k == null) return;
    out.push({ giorno: String(giorno), kg: k, nota: String(nota || ""), origine: "pc" });
  };
  if (Array.isArray(p.giorni)) p.giorni.forEach((x) => metti(x && (x.data || x.giorno), x && x.kg, ""));
  if (Array.isArray(p.storico)) p.storico.forEach((x) => metti(x && (x.iso || x.giorno), x && x.kg, x && x.nota));
  return out;
}

/* La tomba toglie solo la riga che viene dallo storico pubblicato dal PC: se
 * la stessa pesata è stata riscritta sul telefono, quella è un dato nuovo e
 * resta (il giorno cancellato non può restare nella memoria locale, che viene
 * ripulita insieme alla scrittura). */
function scriviElenco(perGiorno, tombe, chiaveTipo) {
  return Object.keys(perGiorno)
    .filter((g) => !(perGiorno[g] && perGiorno[g].origine === "pc" && chiaveTipo + ":" + g in tombe))
    .sort()
    .reverse()
    .map((g) => perGiorno[g]);
}

/* Lo storico che si può disegnare ADESSO, senza rete: pubblicato + memoria
 * locale. La lettura del cloud lo completa dopo (`leggiStorico`). */
export function istantanea(win, pesoPubblicato) {
  const cache = leggiCache(win);
  const tombe = tombeValide(win);
  const perGiorno = {};
  pubblicate(pesoPubblicato).forEach((r) => { perGiorno[r.giorno] = r; });
  storiaPeso(win).forEach((r) => {
    perGiorno[r.giorno] = { giorno: r.giorno, kg: r.kg, nota: r.nota, origine: "telefono" };
  });
  const circ = {};
  (Array.isArray(cache.circonferenze) ? cache.circonferenze : []).forEach((r) => {
    const valori = valoriSalvati(r && r.valori);
    if (!valori || !/^\d{4}-\d{2}-\d{2}$/.test(String((r && r.giorno) || ""))) return;
    circ[r.giorno] = { giorno: r.giorno, valori, origine: "telefono" };
  });
  const pli = {};
  (Array.isArray(cache.pliche) ? cache.pliche : []).forEach((r) => {
    const valori = plicheSalvate(r && r.valori);
    if (!valori || !/^\d{4}-\d{2}-\d{2}$/.test(String((r && r.giorno) || ""))) return;
    pli[r.giorno] = { giorno: r.giorno, valori, origine: "telefono" };
  });
  return {
    peso: scriviElenco(perGiorno, tombe, "peso"),
    circonferenze: scriviElenco(circ, tombe, "circonferenze"),
    pliche: scriviElenco(pli, tombe, "pliche")
  };
}

/* --- le righe dello storico -------------------------------------------- */
const ICONA_CESTINO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

function pulsanteCestino(tipo, giorno, etichetta) {
  const attr = tipo === "peso" ? "data-peso-cancella" : tipo === "pliche" ? "data-pliche-cancella" : "data-circ-cancella";
  return '<button type="button" class="trash" ' + attr + '="' + esc(giorno) + '" aria-label="' + esc(etichetta) + '">' + ICONA_CESTINO + "</button>";
}

/* Passo 96b — accanto al peso, la variazione dalla pesata prima: «−0,1 kg
 * (−0,2%) dal 27 ott». È la stessa frase del salvataggio, e serve a leggere la
 * riga da sola. Il segno è + o −, senza giudizio: le fasi non ci sono ancora. */
export function testoVariazione(kg, precedente) {
  if (precedente == null || precedente.kg == null) return "";
  const d = Math.round((kg - precedente.kg) * 100) / 100;
  const p = precedente.kg ? Math.round((d / precedente.kg) * 1000) / 10 : null;
  if (p == null) return "";
  const segno = d < 0 ? "−" : d > 0 ? "+" : "";
  const segnoP = p < 0 ? "−" : p > 0 ? "+" : "";
  const cifra = (n) => (Math.round(Math.abs(n) * 10) / 10).toFixed(1).replace(".", ",");
  return segno + cifra(d) + " kg (" + segnoP + cifra(p) + "%) dal " + dataBreve(precedente.giorno);
}

function rigaPeso(r, precedente) {
  const variaz = testoVariazione(r.kg, precedente);
  const nota = [r.nota, r.origine === "pc" ? "dalla scheda del PC" : "", variaz]
    .filter(Boolean).join(" · ");
  const cestino = r.origine === "telefono"
    ? pulsanteCestino("peso", r.giorno, "Cancella la pesata del " + dataBreve(r.giorno))
    : "";
  return '<div class="hist" data-riga-peso="' + esc(r.giorno) + '"><div>' + dataBreve(r.giorno) + (nota ? "<small>" + esc(nota) + "</small>" : "<small></small>") +
    '</div><div class="hist-azioni"><b>' + uno(r.kg) + " kg</b>" + cestino + "</div></div>";
}

function rigaCirconferenze(r) {
  const testo = testoMisure(r.valori) || "misure non leggibili";
  return '<div class="hist" data-riga-circ="' + esc(r.giorno) + '"><div>' + dataBreve(r.giorno) +
    "<small>" + esc(testo) + '</small></div><div class="hist-azioni">' +
    pulsanteCestino("circonferenze", r.giorno, "Cancella le misure del " + dataBreve(r.giorno)) + "</div></div>";
}

export function righePeso(elenco) {
  const righe = Array.isArray(elenco) ? elenco : [];
  if (!righe.length) {
    return '<div class="sub">Nessuna pesata registrata: la prima che salvi compare qui, dalla più recente alla più vecchia.</div>';
  }
  const nota = righe.some((r) => r && r.origine === "pc")
    ? '<div class="sub">Le pesate che vengono dalla scheda del PC non hanno il cestino: si tolgono dal PC.</div>'
    : "";
  /* L'elenco è dalla più recente in giù: la precedente di una riga è quella
   * sotto di lei. Sulla riga più vecchia non c'è variazione (non si inventa). */
  return righe.map((r, i) => rigaPeso(r, righe[i + 1])).join("") + nota;
}

export function righeCirconferenze(elenco) {
  const righe = Array.isArray(elenco) ? elenco : [];
  if (!righe.length) {
    return '<div class="sub">Nessuna misura registrata: la prima che salvi compare qui, dalla più recente alla più vecchia.</div>';
  }
  return righe.map(rigaCirconferenze).join("");
}

function rigaPliche(r) {
  const testo = testoPliche(r.valori) || "pliche non leggibili";
  return '<div class="hist" data-riga-pliche="' + esc(r.giorno) + '"><div>' + dataBreve(r.giorno) +
    "<small>" + esc(testo) + '</small></div><div class="hist-azioni">' +
    pulsanteCestino("pliche", r.giorno, "Cancella le pliche del " + dataBreve(r.giorno)) + "</div></div>";
}

export function righePliche(elenco) {
  const righe = Array.isArray(elenco) ? elenco : [];
  if (!righe.length) {
    return '<div class="sub">Nessuna plicometria registrata: la prima che salvi compare qui, dalla più recente alla più vecchia.</div>';
  }
  return righe.map(rigaPliche).join("");
}

/* --- il salvataggio vero delle circonferenze ---------------------------- */
export function salvaCirconferenze(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  const B = win && win.BD_SYNC;
  const letto = leggiCirconferenze(doc, o.adesso);
  if (letto.errore) return Promise.resolve({ ok: false, motivo: letto.errore });
  if (!B || typeof B.collega !== "function" || typeof B.salvaDettagli !== "function") {
    return Promise.resolve({ ok: false, motivo: "Cloud non collegato: riapri la pagina e riprova." });
  }
  /* Il giorno può già avere delle misure: se Alice ne completa solo alcune,
   * quelle di prima restano (una misura nuova sostituisce solo la sua). Il
   * cestino, invece, toglie il giorno intero: è un'altra azione. */
  const prima = (leggiCache(win).circonferenze || []).filter((r) => r && r.giorno === letto.giorno)[0];
  const valori = Object.assign({}, (prima && prima.valori) || {}, letto.valori);
  const sdk = o.sdk || (win && win.firebase);
  const config = o.config || (win && win.BD_B);
  return B.collega(sdk, config)
    .then((c) => B.salvaDettagli({
      sdk,
      db: c.db,
      uid: c.uid,
      giorno: letto.giorno,
      dettagli: { circonferenze: valori }
    }))
    .then(() => {
      const cache = leggiCache(win);
      cache.circonferenze = cache.circonferenze
        .filter((r) => r && r.giorno !== letto.giorno)
        .concat([{ giorno: letto.giorno, valori }]);
      scriviCache(win, cache);
      togliTomba(win, "circonferenze", letto.giorno);
      return { ok: true, giorno: letto.giorno, valori, quante: Object.keys(valori).length };
    })
    .catch((e) => ({ ok: false, motivo: (e && (e.message || e.code)) || "errore sconosciuto" }));
}

/* --- v2.90 (Alice, 29/12/2026) · la foto del report Fitdays ------------ */
/* Il file arriva dalla galleria: il plugin nativo legge il testo, il lettore
 * puro (comune/fitdays-immagine.js) trova data, ora e circonferenze, e qui si
 * scrivono nei campi della schermata. Il salvataggio resta quello di sempre
 * («Salva circonferenze»): Alice controlla prima di mandare sul cloud. */
export async function importaCirconferenzeDaImmagine(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  if (!doc || !doc.querySelector) return { ok: false, motivo: "La schermata delle misure non è in pagina." };
  const letto = await leggiTestoImmagine(o.file, { finestra: win });
  if (!letto || !letto.ok) return { ok: false, motivo: (letto && letto.motivo) || "riconoscimento non riuscito" };
  /* v2.91 — il plugin restituisce anche le righe con le coordinate: se ci
   * sono, si ricostruisce la riga visiva (etichetta + numero) prima di
   * leggere; altrimenti si usa il testo semplice. */
  const esito = leggiFitdaysDaRighe(letto.righe, letto.testo);
  if (!esito.ok) return esito;
  const campoData = doc.querySelector("#circData");
  if (esito.data && campoData) campoData.value = esito.data;
  Object.keys(esito.misure).forEach((chiave) => {
    const nodo = doc.querySelector('[data-cm="' + chiave + '"]');
    if (nodo) nodo.value = String(esito.misure[chiave]).replace(".", ",");
  });
  return esito;
}

/* --- il salvataggio vero delle pliche ---------------------------------- */
/* Stesso documento, stesso schema delle misure: `dettagli.pliche`, con le
 * chiavi della schermata e le tre prese in mm. Se il giorno ha già delle
 * pliche, il sito riscritto prende il posto del suo: gli altri restano. */
export function salvaPliche(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  const B = win && win.BD_SYNC;
  const letto = leggiPliche(doc, o.adesso);
  if (letto.errore) return Promise.resolve({ ok: false, motivo: letto.errore });
  if (!B || typeof B.collega !== "function" || typeof B.salvaDettagli !== "function") {
    return Promise.resolve({ ok: false, motivo: "Cloud non collegato: riapri la pagina e riprova." });
  }
  const prima = (leggiCache(win).pliche || []).filter((r) => r && r.giorno === letto.giorno)[0];
  const valori = Object.assign({}, (prima && prima.valori) || {}, letto.valori);
  const sdk = o.sdk || (win && win.firebase);
  const config = o.config || (win && win.BD_B);
  return B.collega(sdk, config)
    .then((c) => B.salvaDettagli({
      sdk,
      db: c.db,
      uid: c.uid,
      giorno: letto.giorno,
      dettagli: { pliche: valori }
    }))
    .then(() => {
      const cache = leggiCache(win);
      cache.pliche = cache.pliche
        .filter((r) => r && r.giorno !== letto.giorno)
        .concat([{ giorno: letto.giorno, valori }]);
      scriviCache(win, cache);
      togliTomba(win, "pliche", letto.giorno);
      const somma = sommaPliche(valori);
      return { ok: true, giorno: letto.giorno, valori, siti: Object.keys(valori).length, somma: somma ? somma.somma : null };
    })
    .catch((e) => ({ ok: false, motivo: (e && (e.message || e.code)) || "errore sconosciuto" }));
}

/* --- lettura dello storico dal cloud ----------------------------------- */
export async function leggiStorico(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const B = win && win.BD_SYNC;
  const base = istantanea(win, o.peso);
  if (!B || typeof B.collega !== "function") {
    return { ok: false, motivo: "Cloud non collegato: riapri la pagina e riprova.", peso: base.peso, circonferenze: base.circonferenze, pliche: base.pliche };
  }
  try {
    const c = await B.collega(o.sdk || (win && win.firebase), o.config || (win && win.BD_B));
    if (!c || !c.db || typeof c.db.collection !== "function" || !c.uid) throw new Error("cloud non collegato");
    /* Nuova posizione separata per telefono + storico vecchio, uniti per
     * giorno (il nuovo vince). Se una delle due letture è negata dalle
     * regole si usa l'altra: lo storico non si perde per la transizione. */
    const raccogli = (snap) => {
      const fuori = [];
      if (snap && Array.isArray(snap.docs)) snap.docs.forEach((d) => fuori.push({ id: d.id, dato: d.data ? d.data() : {} }));
      else if (snap && typeof snap.forEach === "function") snap.forEach((d) => fuori.push({ id: d.id, dato: d.data ? d.data() : {} }));
      return fuori;
    };
    let nuovi = [];
    let vecchi = [];
    let erroreLettura = null;
    try {
      nuovi = raccogli(await c.db.collection(COLLEZIONE).doc(c.uid).collection(SOTTO_CHECKIN).limit(LIMITE_DOCUMENTI).get());
    } catch (e) { erroreLettura = e; }
    try {
      vecchi = raccogli(await c.db.collection(COLLEZIONE).where("uid", "==", c.uid).limit(LIMITE_DOCUMENTI).get());
    } catch (e) { if (!nuovi.length) erroreLettura = erroreLettura || e; }
    if (!nuovi.length && !vecchi.length && erroreLettura) throw erroreLettura;
    const documenti = unisciDocumentiCheckin(nuovi, vecchi, c.uid);

    const cloudPeso = [];
    const cloudCirc = [];
    const cloudPli = [];
    documenti.forEach((d) => {
      /* `dettagliGrezzi` legge il campo con il punto nel nome (`dettagli.peso`),
       * che è come `salvaDettagli` lo scrive davvero. */
      const det = dettagliGrezzi(d && d.dato);
      if (!Object.keys(det).length) return;
      const p = det.peso && typeof det.peso === "object" ? det.peso : null;
      const kg = p ? kgValido(p.kg) : null;
      if (kg != null) {
        const giorno = /^\d{4}-\d{2}-\d{2}$/.test(String(p.data || "")) ? String(p.data) : String(d.id || "");
        if (/^\d{4}-\d{2}-\d{2}$/.test(giorno)) cloudPeso.push({ giorno, kg, nota: String(p.nota || ""), origine: "telefono" });
      }
      const valori = valoriSalvati(det.circonferenze);
      if (valori && /^\d{4}-\d{2}-\d{2}$/.test(String(d.id || ""))) {
        cloudCirc.push({ giorno: String(d.id), valori, origine: "telefono" });
      }
      const pliche = plicheSalvate(det.pliche);
      if (pliche && /^\d{4}-\d{2}-\d{2}$/.test(String(d.id || ""))) {
        cloudPli.push({ giorno: String(d.id), valori: pliche, origine: "telefono" });
      }
    });

    const tombe = tombeValide(win);
    const perGiorno = {};
    pubblicate(o.peso).forEach((r) => { perGiorno[r.giorno] = r; });
    (Array.isArray(base.peso) ? base.peso : []).forEach((r) => { perGiorno[r.giorno] = r; });
    cloudPeso.forEach((r) => { perGiorno[r.giorno] = r; });
    const circuito = {};
    (Array.isArray(base.circonferenze) ? base.circonferenze : []).forEach((r) => { circuito[r.giorno] = r; });
    cloudCirc.forEach((r) => { circuito[r.giorno] = r; });
    const plicate = {};
    (Array.isArray(base.pliche) ? base.pliche : []).forEach((r) => { plicate[r.giorno] = r; });
    cloudPli.forEach((r) => { plicate[r.giorno] = r; });

    const peso = scriviElenco(perGiorno, tombe, "peso");
    const circonferenze = scriviElenco(circuito, tombe, "circonferenze");
    const pliche = scriviElenco(plicate, tombe, "pliche");
    /* La memoria locale tiene solo il telefono: quello che il PC pubblica si
     * rilegge ogni volta, non si fotocopia qui. Il peso va nella memoria di
     * peso.js, le misure e le pliche nella loro. */
    riscriviPeso(win, peso.filter((r) => r.origine === "telefono"));
    scriviCache(win, {
      circonferenze: circonferenze.map((r) => ({ giorno: r.giorno, valori: r.valori })),
      pliche: pliche.map((r) => ({ giorno: r.giorno, valori: r.valori }))
    });
    return { ok: true, letto: documenti.length, peso, circonferenze, pliche };
  } catch (e) {
    return {
      ok: false,
      motivo: (e && (e.message || e.code)) || "errore sconosciuto",
      peso: base.peso,
      circonferenze: base.circonferenze,
      pliche: base.pliche
    };
  }
}

/* --- il cestino vero --------------------------------------------------- */
export async function cancella(opz) {
  const o = opz || {};
  const tipo = String(o.tipo || "");
  const giorno = String(o.giorno || "");
  if (tipo !== "peso" && tipo !== "circonferenze" && tipo !== "pliche") return { ok: false, motivo: "Cosa cancellare non è chiaro." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) return { ok: false, motivo: "Il giorno non si legge: la riga resta." };
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const B = win && win.BD_SYNC;
  if (!B || typeof B.collega !== "function" || typeof B.cancellaDettaglio !== "function") {
    return { ok: false, motivo: "Cloud non collegato: riapri la pagina e riprova." };
  }
  try {
    const c = await B.collega(o.sdk || (win && win.firebase), o.config || (win && win.BD_B));
    await B.cancellaDettaglio({ sdk: o.sdk || (win && win.firebase), db: c.db, uid: c.uid, giorno, campo: tipo });
    if (tipo === "peso") riscriviPeso(win, storiaPeso(win).filter((r) => r.giorno !== giorno));
    /* Si toglie la copia locale del SOLO dato scelto: il cestino delle pliche
     * non deve portarsi via le misure dello stesso giorno. */
    const cache = leggiCache(win);
    if (tipo === "circonferenze") cache.circonferenze = cache.circonferenze.filter((r) => !(r && r.giorno === giorno));
    if (tipo === "pliche") cache.pliche = cache.pliche.filter((r) => !(r && r.giorno === giorno));
    scriviCache(win, cache);
    segnaTomba(win, tipo, giorno);
    return { ok: true, tipo, giorno };
  } catch (e) {
    return { ok: false, motivo: (e && (e.message || e.code)) || "errore sconosciuto" };
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_STORICO = {
    istantanea,
    leggiStorico,
    cancella,
    salvaCirconferenze,
    salvaPliche,
    importaCirconferenzeDaImmagine,
    testoFitdays,
    leggiCirconferenze,
    leggiPliche,
    valoriSalvati,
    plicheSalvate,
    sommaPliche,
    medianaMm,
    testoMisure,
    testoPliche,
    testoVariazione,
    righePeso,
    righeCirconferenze,
    righePliche,
    numeroCm,
    numeroMm,
    dataBreve,
    leggiCache,
    scriviCache,
    storiaPeso,
    MISURE,
    PLICHE
  };
}
