/* Barbell Diva B — la pesata del telefono (passo 91).
 *
 * Fino al passo 90 il tasto «Registra peso» di Corpo chiamava `salvaFinto`:
 * la pesata non veniva scritta da nessuna parte. Qui c'è il salvataggio vero
 * e il conto che Alice ha chiesto: «quando inserisco una pesata mi deve dire
 * la percentuale di aumento o riduzione peso».
 *
 * Dove finisce: nello STESSO documento del giorno che il PC già legge,
 * `checkins/{AAAA-MM-GG}`, dentro `dettagli.peso = {data, kg, nota}` — con
 * merge, come i dettagli del check-in. Il lettore del PC (`leggiDettagli`)
 * espone la pesata, e la pagina Monitor peso la legge da lì.
 *
 * Regola di sempre: un peso che non si legge non diventa 0, e senza una
 * pesata precedente non si inventa una percentuale: si dice «prima pesata».
 *
 * Lo storico del telefono vive anche in locale (`bd.peso.v1`), così il delta
 * funziona subito, senza aspettare che il PC ripubblichi i numeri.
 */

const CHIAVE = "bd.peso.v1";
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const MIN_KG = 30;
const MAX_KG = 250;

const due = (n) => (n < 10 ? "0" : "") + n;

export function giornoLocale(d) {
  const x = d instanceof Date ? d : new Date();
  return x.getFullYear() + "-" + due(x.getMonth() + 1) + "-" + due(x.getDate());
}

/* «63,5» → 63.5 · «63.5» → 63.5 · «» → null · «abc» → null.
 * Fuori da 30-250 kg non è una pesata: null (il chiamante dice perché). */
export function numeroPeso(v) {
  const s = String(v == null ? "" : v).trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < MIN_KG || n > MAX_KG) return null;
  return Math.round(n * 10) / 10;
}

/* «2026-12-03» → «3 dic». */
export function dataBreve(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  return m ? Number(m[3]) + " " + MESI[Number(m[2]) - 1] : "—";
}

function unoCifra(n) {
  return (Math.round(n * 10) / 10).toFixed(1).replace(".", ",");
}

function segno(n) {
  return n < 0 ? "−" : n > 0 ? "+" : "";
}

/* La pesata precedente a un giorno: la più recente con data strettamente
 * minore. La stessa data non è «la precedente» (è la stessa pesata rifatta). */
export function precedenteDi(storia, giorno) {
  const g = String(giorno || "");
  const buone = (Array.isArray(storia) ? storia : [])
    .map((x) => ({ giorno: String((x && (x.giorno || x.data)) || ""), kg: numeroPeso(x && x.kg) }))
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.giorno) && x.kg != null && x.giorno < g);
  if (!buone.length) return null;
  buone.sort((a, b) => (a.giorno < b.giorno ? -1 : a.giorno > b.giorno ? 1 : 0));
  return buone[buone.length - 1];
}

/* Il conto, in numeri: kg, delta e percentuale (una cifra decimale).
 * Senza una pesata precedente non c'è delta: null. */
export function calcolaDelta(kg, precedente) {
  const k = numeroPeso(kg);
  const p = precedente && numeroPeso(precedente.kg);
  if (k == null || p == null) return null;
  const delta = Math.round((k - p) * 100) / 100;
  const percento = Math.round((delta / p) * 1000) / 10;
  return { kg: k, precedente: { giorno: String(precedente.giorno || ""), kg: p }, delta, percento };
}

/* La frase di Alice: «−0,4 kg (−0,6%) rispetto al 3 dic».
 * Con una sola pesata in storico: «prima pesata: da qui si contano le variazioni». */
export function testoDelta(kg, precedente) {
  const d = calcolaDelta(kg, precedente);
  if (!d) return "prima pesata: da qui si contano le variazioni";
  return segno(d.delta) + unoCifra(Math.abs(d.delta)) + " kg (" +
    segno(d.percento) + unoCifra(Math.abs(d.percento)) + "%) rispetto al " +
    dataBreve(d.precedente.giorno);
}

/* Nel riepilogo del Trend: la stessa variazione rispetto alla prima pesata
 * del periodo (ultimi 30 giorni, come li pubblica il PC). */
export function calcolaPeriodo(giorni) {
  const buoni = (Array.isArray(giorni) ? giorni : [])
    .map((x) => ({ data: String((x && (x.data || x.giorno)) || ""), kg: numeroPeso(x && x.kg) }))
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.data) && x.kg != null)
    .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  if (!buoni.length) return null;
  const primo = buoni[0];
  const ultimo = buoni[buoni.length - 1];
  if (buoni.length === 1) return { pesate: 1, primo, ultimo, delta: null, percento: null };
  const delta = Math.round((ultimo.kg - primo.kg) * 100) / 100;
  const percento = Math.round((delta / primo.kg) * 1000) / 10;
  return { pesate: buoni.length, primo, ultimo, delta, percento };
}

export function testoPeriodo(giorni) {
  const p = calcolaPeriodo(giorni);
  if (!p) return "";
  if (p.pesate === 1) return "prima pesata del periodo: da qui si contano le variazioni";
  return segno(p.delta) + unoCifra(Math.abs(p.delta)) + " kg (" +
    segno(p.percento) + unoCifra(Math.abs(p.percento)) + "%) dalla prima pesata del periodo (" +
    dataBreve(p.primo.data) + ")";
}

/* Verde quando il movimento va verso l'obiettivo dichiarato, rosa quando va
 * dall'altra parte; neutro (null) se l'obiettivo non c'è o è mantenimento.
 * Non è un giudizio sull'atleta: è solo la direzione rispetto al suo obiettivo. */
export function coloreDelta(delta, obiettivo) {
  const n = Number(delta);
  if (!Number.isFinite(n) || n === 0) return null;
  const o = String(obiettivo || "").trim().toLowerCase();
  if (!o) return null;
  const scende = /dimagr|definiz|cut|minicut|perdita|sgonfi/.test(o);
  const sale = /aumento|massa|bulk|ipertrof|ricomposiz/.test(o);
  if (scende) return n < 0 ? "bene" : "fuori";
  if (sale) return n > 0 ? "bene" : "fuori";
  return null;
}

/* Storico senza doppioni: una voce per giorno, la più recente vince. */
export function mescolaStoria(storia, voce) {
  const perGiorno = {};
  const metti = (x) => {
    if (!x) return;
    const giorno = String(x.giorno || x.data || "");
    const kg = numeroPeso(x.kg);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno) || kg == null) return;
    perGiorno[giorno] = { giorno, kg };
  };
  (Array.isArray(storia) ? storia : []).forEach(metti);
  metti(voce);
  return Object.keys(perGiorno).sort().map((g) => perGiorno[g]);
}

/* Lo storico del telefono: quello salvato in locale più quello che il PC ha
 * pubblicato (DATI.peso.storico, che ora porta anche `iso`). */
export function leggiStoria(win, pesoPubblicato) {
  let locale = [];
  try {
    const grezzo = win && win.localStorage ? win.localStorage.getItem(CHIAVE) : null;
    if (grezzo) {
      const letto = JSON.parse(grezzo);
      if (Array.isArray(letto)) locale = letto;
    }
  } catch (e) { locale = []; }
  const pubblicato = pesoPubblicato && Array.isArray(pesoPubblicato.storico)
    ? pesoPubblicato.storico.map((h) => ({ giorno: h.iso || h.giorno || "", kg: h.kg }))
    : [];
  /* Prima il pubblicato, poi il locale: a parità di giorno vince la pesata
   * scritta sul telefono (è quella appena salvata). */
  return mescolaStoria(pubblicato.concat(locale), null);
}

export function scriviStoria(win, storia) {
  try {
    if (win && win.localStorage) win.localStorage.setItem(CHIAVE, JSON.stringify(mescolaStoria(storia, null)));
  } catch (e) { /* senza memoria locale il salvataggio nel cloud resta */ }
}

/* La schermata: data (oggi se vuota), peso (virgola accettata), nota. */
export function leggiSchermo(doc, adesso) {
  if (!doc || !doc.querySelector) return { errore: "La schermata del peso non è in pagina." };
  const campoData = doc.querySelector("#pesoData");
  const data = String((campoData && campoData.value) || "").trim();
  const giorno = /^\d{4}-\d{2}-\d{2}$/.test(data)
    ? data
    : giornoLocale(typeof adesso === "function" ? adesso() : adesso instanceof Date ? adesso : new Date());
  const campoPeso = doc.querySelector("#pesoVal");
  const grezzo = String((campoPeso && campoPeso.value) || "").trim();
  if (!grezzo) return { errore: "Scrivi il peso prima di salvare: il campo è vuoto." };
  const kg = numeroPeso(grezzo);
  if (kg == null) return { errore: "Il peso non si legge: scrivi un numero tra 30 e 250 kg (es. 63,5)." };
  const nota = String(((doc.querySelector("#pesoNota") || {}).value) || "").trim();
  return { giorno, kg, nota };
}

/* Il salvataggio vero: scrive `dettagli.peso` nello stesso giorno del
 * check-in, con la sessione di sync.js, e restituisce il conto già fatto. */
export function salva(opz) {
  const o = opz || {};
  const win = o.finestra || (typeof window !== "undefined" ? window : null);
  const doc = o.documento || (win && win.document) || null;
  const B = win && win.BD_SYNC;
  const letto = leggiSchermo(doc, o.adesso);
  if (letto.errore) return Promise.resolve({ ok: false, motivo: letto.errore });
  const storia = leggiStoria(win, o.peso);
  const precedente = precedenteDi(storia, letto.giorno);
  const conto = calcolaDelta(letto.kg, precedente);
  const testo = testoDelta(letto.kg, precedente);
  const obiettivo = (o.atleta && o.atleta.obiettivo) || (o.peso && o.peso.obiettivo) || null;
  const colore = conto ? coloreDelta(conto.delta, obiettivo) : null;
  if (!B || typeof B.collega !== "function" || typeof B.salvaDettagli !== "function") {
    return Promise.resolve({ ok: false, motivo: "Cloud non collegato: riapri la pagina e riprova." });
  }
  const sdk = o.sdk || (win && win.firebase);
  const config = o.config || (win && win.BD_B);
  return B.collega(sdk, config)
    .then((c) => B.salvaDettagli({
      sdk,
      db: c.db,
      uid: c.uid,
      giorno: letto.giorno,
      dettagli: { peso: { data: letto.giorno, kg: letto.kg, nota: letto.nota } }
    }))
    .then(() => {
      const aggiornata = mescolaStoria(storia, { giorno: letto.giorno, kg: letto.kg });
      scriviStoria(win, aggiornata);
      return {
        ok: true,
        giorno: letto.giorno,
        kg: letto.kg,
        nota: letto.nota,
        precedente,
        delta: conto ? conto.delta : null,
        percento: conto ? conto.percento : null,
        testo,
        colore,
        prima: !conto,
        storia: aggiornata
      };
    })
    .catch((e) => ({ ok: false, motivo: (e && (e.message || e.code)) || "errore sconosciuto" }));
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_PESO = {
    salva,
    leggiSchermo,
    numeroPeso,
    calcolaDelta,
    testoDelta,
    calcolaPeriodo,
    testoPeriodo,
    coloreDelta,
    leggiStoria,
    scriviStoria,
    mescolaStoria,
    precedenteDi,
    dataBreve,
    CHIAVE
  };
}
