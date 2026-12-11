/* Barbell Diva B — lo storico di peso e circonferenze del telefono (passo 94).
 *
 * Alice: «vuole inserire le pesate e le circonferenze dei mesi scorsi, una per
 * una, e ritrovarle in ordine»; «un cestino su ogni riga, che cancella davvero
 * quel giorno».
 *
 * Dove vivono i numeri (come la pesata del passo 91): nello STESSO documento
 * del giorno, `checkins/{AAAA-MM-GG}`, dentro `dettagli`:
 *
 *   dettagli.peso          = { data, kg, nota }        (scritto da peso.js)
 *   dettagli.circonferenze = { collo, spalle, … }      (scritto qui)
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

/* --- memoria locale: il ponte fra il salvataggio e il ridisegno ---------- */
/* Le circonferenze non hanno una memoria loro altrove: si tengono qui, così
 * una misura appena salvata compare subito senza aspettare il cloud. Le pesate
 * invece hanno già la loro (`bd.peso.v1`, di peso.js): una sola memoria per
 * dato, altrimenti una cancellazione ne lascerebbe una copia indietro. */
export function leggiCache(win) {
  try {
    const grezzo = win && win.localStorage ? win.localStorage.getItem(CHIAVE_CACHE) : null;
    if (!grezzo) return { circonferenze: [] };
    const letto = JSON.parse(grezzo);
    return { circonferenze: Array.isArray(letto && letto.circonferenze) ? letto.circonferenze : [] };
  } catch (e) { return { circonferenze: [] }; }
}

export function scriviCache(win, dati) {
  const d = dati && typeof dati === "object" ? dati : {};
  try {
    if (win && win.localStorage) {
      win.localStorage.setItem(CHIAVE_CACHE, JSON.stringify({ circonferenze: Array.isArray(d.circonferenze) ? d.circonferenze : [] }));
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
  return {
    peso: scriviElenco(perGiorno, tombe, "peso"),
    circonferenze: scriviElenco(circ, tombe, "circonferenze")
  };
}

/* --- le righe dello storico -------------------------------------------- */
const ICONA_CESTINO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

function pulsanteCestino(tipo, giorno, etichetta) {
  const attr = tipo === "peso" ? "data-peso-cancella" : "data-circ-cancella";
  return '<button type="button" class="trash" ' + attr + '="' + esc(giorno) + '" aria-label="' + esc(etichetta) + '">' + ICONA_CESTINO + "</button>";
}

function rigaPeso(r) {
  const nota = r.nota ? "<small>" + esc(r.nota) + "</small>"
    : r.origine === "pc" ? "<small>dalla scheda del PC</small>" : "<small></small>";
  const cestino = r.origine === "telefono"
    ? pulsanteCestino("peso", r.giorno, "Cancella la pesata del " + dataBreve(r.giorno))
    : "";
  return '<div class="hist" data-riga-peso="' + esc(r.giorno) + '"><div>' + dataBreve(r.giorno) + nota +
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
  return righe.map(rigaPeso).join("") + nota;
}

export function righeCirconferenze(elenco) {
  const righe = Array.isArray(elenco) ? elenco : [];
  if (!righe.length) {
    return '<div class="sub">Nessuna misura registrata: la prima che salvi compare qui, dalla più recente alla più vecchia.</div>';
  }
  return righe.map(rigaCirconferenze).join("");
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

/* --- lettura dello storico dal cloud ----------------------------------- */
export async function leggiStorico(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const B = win && win.BD_SYNC;
  const base = istantanea(win, o.peso);
  if (!B || typeof B.collega !== "function") {
    return { ok: false, motivo: "Cloud non collegato: riapri la pagina e riprova.", peso: base.peso, circonferenze: base.circonferenze };
  }
  try {
    const c = await B.collega(o.sdk || (win && win.firebase), o.config || (win && win.BD_B));
    if (!c || !c.db || typeof c.db.collection !== "function" || !c.uid) throw new Error("cloud non collegato");
    const snap = await c.db.collection(COLLEZIONE).where("uid", "==", c.uid).limit(LIMITE_DOCUMENTI).get();
    const documenti = [];
    if (snap && Array.isArray(snap.docs)) snap.docs.forEach((d) => documenti.push({ id: d.id, dato: d.data ? d.data() : {} }));
    else if (snap && typeof snap.forEach === "function") snap.forEach((d) => documenti.push({ id: d.id, dato: d.data ? d.data() : {} }));

    const cloudPeso = [];
    const cloudCirc = [];
    documenti.forEach((d) => {
      const det = d && d.dato && d.dato.dettagli;
      if (!det || typeof det !== "object") return;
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
    });

    const tombe = tombeValide(win);
    const perGiorno = {};
    pubblicate(o.peso).forEach((r) => { perGiorno[r.giorno] = r; });
    (Array.isArray(base.peso) ? base.peso : []).forEach((r) => { perGiorno[r.giorno] = r; });
    cloudPeso.forEach((r) => { perGiorno[r.giorno] = r; });
    const circuito = {};
    (Array.isArray(base.circonferenze) ? base.circonferenze : []).forEach((r) => { circuito[r.giorno] = r; });
    cloudCirc.forEach((r) => { circuito[r.giorno] = r; });

    const peso = scriviElenco(perGiorno, tombe, "peso");
    const circonferenze = scriviElenco(circuito, tombe, "circonferenze");
    /* La memoria locale tiene solo il telefono: quello che il PC pubblica si
     * rilegge ogni volta, non si fotocopia qui. Il peso va nella memoria di
     * peso.js, le misure nella loro. */
    riscriviPeso(win, peso.filter((r) => r.origine === "telefono"));
    scriviCache(win, { circonferenze: circonferenze.map((r) => ({ giorno: r.giorno, valori: r.valori })) });
    return { ok: true, letto: documenti.length, peso, circonferenze };
  } catch (e) {
    return {
      ok: false,
      motivo: (e && (e.message || e.code)) || "errore sconosciuto",
      peso: base.peso,
      circonferenze: base.circonferenze
    };
  }
}

/* --- il cestino vero --------------------------------------------------- */
export async function cancella(opz) {
  const o = opz || {};
  const tipo = String(o.tipo || "");
  const giorno = String(o.giorno || "");
  if (tipo !== "peso" && tipo !== "circonferenze") return { ok: false, motivo: "Cosa cancellare non è chiaro." };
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
    const cache = leggiCache(win);
    cache.circonferenze = cache.circonferenze.filter((r) => !(r && r.giorno === giorno));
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
    leggiCirconferenze,
    valoriSalvati,
    testoMisure,
    righePeso,
    righeCirconferenze,
    numeroCm,
    dataBreve,
    leggiCache,
    scriviCache,
    storiaPeso,
    MISURE
  };
}
