/* Barbell Diva B — i conti del Monitor peso (passo 102).
 *
 * Alice: la tab «Monitor peso» deve avere la struttura della foto 07: il peso
 * MEDIO a sette giorni (linea rosa), l'obiettivo tratteggiato quando è
 * dichiarato, e sotto le ultime pesate con il delta rispetto alla pesata prima
 * e la media dei sette giorni a quel giorno.
 *
 * Qui ci sono SOLO i conti: niente pagina, niente disegno (quello sta in
 * comune/vista-monitor-peso.js). Le pesate sono le stesse di sempre — quelle
 * della scheda della coach e quelle del telefono (`dettagli.peso` dei documenti
 * `checkins`), unite dal ponte che esiste già (comune/peso-b.js e
 * desktop/peso-telefono-pc.js). Nessuna lettura nuova, nessun numero scritto a
 * mano, nessun riempimento:
 *   - senza pesate non c'è linea e la pagina dice perché;
 *   - con una pesata sola nella finestra di sette giorni la media È quella
 *     pesata, e la pagina lo dichiara (non è un errore: è la media di una);
 *   - senza obiettivo dichiarato la linea tratteggiata non si disegna.
 *
 * Modulo ES: lo importano la vista e le prove.
 */

const GIORNO_MS = 86400000;
const MIN_KG = 30;
const MAX_KG = 250;
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

/* «2026-10-27» → il numero del giorno (mezzanotte UTC), o null. */
export function istante(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso == null ? "" : iso));
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(t) ? t : null;
}

export function isoDaIstante(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n)) return null;
  const d = new Date(n);
  const due = (v) => (v < 10 ? "0" : "") + v;
  return d.getUTCFullYear() + "-" + due(d.getUTCMonth() + 1) + "-" + due(d.getUTCDate());
}

/* Un peso leggibile: 30-250 kg, una cifra decimale. Il resto non è una pesata. */
export function numeroPeso(v) {
  const n = typeof v === "number" ? v : parseFloat(String(v == null ? "" : v).replace(",", "."));
  if (!Number.isFinite(n) || n < MIN_KG || n > MAX_KG) return null;
  return Math.round(n * 10) / 10;
}

/* Le pesate buone, una per giorno, dalla più vecchia. A parità di giorno vale
 * l'ULTIMA che arriva (il ponte mette in fondo quella del telefono, che è la
 * più fresca). L'ora si tiene solo se c'è: non si inventa. */
export function normalizza(pesate) {
  const perGiorno = {};
  (Array.isArray(pesate) ? pesate : []).forEach((p) => {
    if (!p || typeof p !== "object") return;
    const data = String(p.data || p.giorno || "");
    const kg = numeroPeso(p.kg);
    if (istante(data) == null || kg == null) return;
    const ora = /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(p.ora || "")) ? String(p.ora) : "";
    perGiorno[data] = { data, kg, ora, fonte: p.fonte ? String(p.fonte) : "" };
  });
  return Object.keys(perGiorno).sort().map((k) => perGiorno[k]);
}

/* La media dei sette giorni che finiscono nel giorno dato: il giorno stesso e
 * i sei prima. `n` dice quante pesate sono entrate nella media — una sola è
 * una media di una, e la pagina lo scrive. */
export function mediaSette(pesate, giorno) {
  const g = istante(giorno);
  if (g == null) return null;
  const dentro = normalizza(pesate).filter((p) => {
    const d = istante(p.data);
    return d != null && d <= g && Math.round((g - d) / GIORNO_MS) <= 6;
  });
  if (!dentro.length) return null;
  const somma = dentro.reduce((s, p) => s + p.kg, 0);
  return {
    media: Math.round((somma / dentro.length) * 10) / 10,
    n: dentro.length,
    dal: dentro[0].data,
    al: dentro[dentro.length - 1].data
  };
}

/* Ogni pesata con la sua media a sette giorni (null quando la finestra è
 * vuota: non dovrebbe succedere, ma un dato che non si legge resta null). */
export function serieMedia7(pesate) {
  const buone = normalizza(pesate);
  return buone.map((p) => {
    const m = mediaSette(buone, p.data);
    return Object.assign({}, p, { media7: m ? m.media : null, nFinestra: m ? m.n : 0 });
  });
}

/* Il delta rispetto alla pesata PRIMA (la più recente con data precedente).
 * La prima pesata non ha delta: null, mai zero. `verso` è la direzione —
 * giu / su / pari — e serve al colore della pagina. */
export function conDelta(pesate) {
  const serie = normalizza(pesate);
  return serie.map((p, i) => {
    if (i === 0) return Object.assign({}, p, { delta: null, verso: null });
    const d = Math.round((p.kg - serie[i - 1].kg) * 10) / 10;
    return Object.assign({}, p, { delta: d, verso: d < 0 ? "giu" : d > 0 ? "su" : "pari" });
  });
}

/* Le tre scelte dell'intervallo. L'ancora è l'ULTIMA pesata registrata, non
 * oggi: il periodo mostrato finisce dove finiscono le pesate, così il selettore
 * non può far sparire una pesata vecchia facendo finta che sia «fuori mese». */
export const INTERVALLI = Object.freeze([
  { chiave: "tutto", testo: "Tutte le pesate", giorni: null },
  { chiave: "tre-mesi", testo: "Ultimi 3 mesi", giorni: 90 },
  { chiave: "mese", testo: "Ultimo mese", giorni: 30 }
]);

export function intervalloScelto(chiave) {
  return INTERVALLI.find((i) => i.chiave === chiave) || INTERVALLI[0];
}

/* Il periodo vero (dal, al) e le pesate che ci stanno dentro. Il delta e la
 * media si calcolano su TUTTE le pesate (una media a sette giorni non deve
 * perdere le pesate appena fuori dal periodo): qui si ritaglia solo ciò che
 * la pagina disegna. */
export function ritaglia(pesate, chiave) {
  const serie = normalizza(pesate);
  if (!serie.length) return { da: null, a: null, pesate: [] };
  const ultima = istante(serie[serie.length - 1].data);
  const scelto = intervalloScelto(chiave);
  const inizio = scelto.giorni == null ? istante(serie[0].data) : ultima - (scelto.giorni - 1) * GIORNO_MS;
  const dentro = serie.filter((p) => {
    const d = istante(p.data);
    return d != null && d >= inizio && d <= ultima;
  });
  return { da: isoDaIstante(inizio), a: isoDaIstante(ultima), pesate: dentro };
}

/* L'obiettivo in kg: si accetta un numero, una frase con un numero dentro
 * («65», «65,0 kg») o un oggetto {kg}. Fuori da 30-250 kg non è un obiettivo:
 * null, e la pagina dichiara che manca. */
export function obiettivoKg(valore) {
  if (valore == null) return null;
  if (typeof valore === "object") {
    const dentro = valore.kg != null ? valore.kg : valore.peso != null ? valore.peso : valore.obiettivo;
    return obiettivoKg(dentro);
  }
  const n = numeroPeso(valore);
  return n;
}

/* I giorni in cui cade una settimana nuova, dal primo al periodo: uno ogni
 * sette giorni. Servono all'asse X (le tacche settimanali della foto). */
export function settimaneTra(da, a) {
  const d0 = istante(da);
  const d1 = istante(a);
  if (d0 == null || d1 == null || d1 < d0) return [];
  const fuori = [];
  for (let t = d0; t <= d1; t += 7 * GIORNO_MS) fuori.push(isoDaIstante(t));
  return fuori;
}

/* ---- i testi, con la virgola e senza zeri appesi ---- */

export function kgTesto(v, cifre) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return n.toFixed(cifre == null ? 1 : cifre).replace(".", ",");
}

export function deltaTesto(delta, cifre) {
  const n = Number(delta);
  if (!Number.isFinite(n)) return "—";
  return kgTesto(Math.abs(n), cifre == null ? 1 : cifre);
}

export function dataTabella(iso) {
  const d = istante(iso);
  if (d == null) return "—";
  return iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4);
}

export function dataBreve(iso) {
  const d = istante(iso);
  if (d == null) return "—";
  return iso.slice(8, 10) + "/" + iso.slice(5, 7);
}

export function dataParole(iso) {
  const d = istante(iso);
  if (d == null) return "—";
  return Number(iso.slice(8, 10)) + " " + MESI[Number(iso.slice(5, 7)) - 1] + " " + iso.slice(0, 4);
}
