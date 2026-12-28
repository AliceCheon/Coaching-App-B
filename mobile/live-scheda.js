/* Barbell Diva · telefono — la Live legge la scheda, esercizio per esercizio (passo 75-77).
 *
 * Fino al passo 74 la Live era un mockup: nome fisso («Leg Press 45°»),
 * un blocco top set e uno back off, TUT 2-0-2, REC 2′, la descrizione della
 * leg press, e le frecce ‹ › che cambiavano soltanto un numero. Il prescritto
 * vero arrivava già (`esercizi` di `prescrizioniTelefono/{codice}`) e non veniva
 * usato.
 *
 * Qui la scheda si mostra e NON si interpreta:
 *   - serie e ripetizioni esattamente come sono scritte («10-x-x» resta una
 *     scala 10 poi massime: non diventa «3×10»);
 *   - nessun blocco inventato: le serie sono un blocco solo, «Serie», tante
 *     righe quante ne dice la scheda. Se la scheda non distingue top set e
 *     back off (non lo fa), l'app non se li inventa;
 *   - il testo della scheda fa da segnaposto: kg e ripetizioni li scrive Alice,
 *     e i valori restano nella sessione (mobile/sessione.js), non nel DOM;
 *   - TUT / REC / PREP solo se la scheda li porta (niente 2-0-2 finto);
 *   - descrizione solo se c'è un dato vero, altrimenti il riquadro non c'è;
 *   - «ultima seduta» con i kg che ha usato davvero la volta scorsa, etichettata
 *     come quello che ha fatto, mai come consiglio.
 *
 * Sola lettura: legge il documento del PC (come mobile/prescrizione.js) e le
 * sedute che il telefono ha già scritto (`seduteTelefono/{uid}/sedute`). Nessuna
 * scrittura, nessun accesso nuovo, nessuna sessione creata qui.
 */

import { codiceLungo } from "../comune/checkin-telefono.js";
import { leggiDocumento } from "./prescrizione.js";

export const COLLEZIONE_SEDUTE = "seduteTelefono";
export const SOTTO_SEDUTE = "sedute";
export const LIBERO = "nessuna scheda pubblicata: segna libero";
export const COME_DA_SCHEDA = "come da scheda";

const NON = "—";
const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

const t = (v) => (v == null ? "" : String(v).trim());

/* Il testo va in pagina: un nome con «<» non deve rompere la schermata. */
export function fuori(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function numeroIt(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return "";
  return String(Math.round(x * 100) / 100).replace(".", ",");
}

/* «2026-11-29» → «29 nov». Se la data non si legge, la riga resta senza giorno. */
export function giornoBreve(iso) {
  const s = t(iso);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return "";
  const mese = MESI[Number(m[2]) - 1] || "";
  return String(Number(m[3])) + " " + mese;
}

/* --- la scheda, in pezzi piccoli e provabili ------------------------------ */

/* Gli esercizi del prescritto, nell'ordine in cui il PC li ha pubblicati. */
/* v2.79 — «MOBILITÀ» non è un esercizio da allenare: è il pre-workout da
 * spuntare prima (mobile/preworkout.js). Fuori dalla Live, dentro la
 * schermata delle spunte: stessa regola del nome (mobile/preworkout.js). */
function eCircuitoMobilita(riga) {
  const n = t(riga && riga.nome)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2019'`]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return n === "mobilita" || n === "circuito mobilita" || n.indexOf("mobilita ") === 0;
}

export function elencoEsercizi(esito) {
  if (!esito || esito.stato !== "letto") return [];
  const d = esito.dati || {};
  const righe = Array.isArray(d.esercizi) ? d.esercizi : [];
  return righe.filter((r) => r && typeof r === "object" && !eCircuitoMobilita(r));
}

/* Il gruppo di superserie dell'esercizio `indice` (1-based), scelta B di
 * Alice (24/12/2026): due card legate. Il legame e' il campo `sup` che il PC
 * pubblica (comune/prescrizione-giorno.js): stesso valore su esercizi di
 * fila. Lettera A, B, C... in ordine di comparsa nella scheda, membri
 * numerati 1..k (A1, A2; un triset A1, A2, A3). Null se non e' in gruppo:
 * un `sup` rimasto solo non e' una superserie. */
export function gruppoSuperserie(righe, indice) {
  const elenco = Array.isArray(righe) ? righe : [];
  const supDi = (r) => t(r && r.sup);
  const i = Math.round(Number(indice) || 0) - 1;
  const sup = supDi(elenco[i]);
  if (!sup) return null;
  let inizio = i;
  while (inizio > 0 && supDi(elenco[inizio - 1]) === sup) inizio -= 1;
  let fine = i;
  while (fine < elenco.length - 1 && supDi(elenco[fine + 1]) === sup) fine += 1;
  if (fine === inizio) return null;
  const visti = [];
  for (let k = 0; k < inizio; k += 1) {
    const v = supDi(elenco[k]);
    if (v && v !== supDi(elenco[k - 1]) && elenco[k + 1] && supDi(elenco[k + 1]) === v) visti.push(v);
  }
  const lettera = String.fromCharCode(65 + Math.min(25, visti.length));
  const membri = [];
  for (let k = inizio; k <= fine; k += 1) membri.push(k + 1);
  return { sup: sup, lettera: lettera, membri: membri, posizione: i - inizio + 1,
    primo: inizio + 1, ultimo: fine + 1, etichetta: lettera + (i - inizio + 1) };
}

/* Quante serie scrive la scheda. «3» → 3, «4-5» → 4 (la prima è quelle che
 * fai). Se non c'è un numero, 0: la riga dirà «come da scheda». */
export function numeroSerie(riga) {
  const s = t(riga && riga.serie);
  const m = /\d+/.exec(s);
  if (!m) return 0;
  const n = parseInt(m[0], 10);
  if (!Number.isFinite(n) || n < 1) return 0;
  return Math.min(12, n);
}

export function testoSerie(riga) {
  return t(riga && riga.serie);
}

/* Le ripetizioni scritte come stanno: «8», «6-9», «10-x-x». Nessun conto. */
export function testoRipetizioni(riga) {
  const r = riga || {};
  return t(r.ripetizioni != null ? r.ripetizioni : (r.rip != null ? r.rip : ""));
}

/* TUT, REC, PREP: solo quelli che la scheda porta davvero, con qualunque
 * nome arrivino (`tut`/`tempo`/`cadenza`, `rec`/`recupero`/`REC`,
 * `prep`/`preparazione`). */
export function tempiDi(riga) {
  const r = riga || {};
  const primo = (...valori) => {
    for (const v of valori) { const s = t(v); if (s) return s; }
    return "";
  };
  return [
    ["TUT", primo(r.tut, r.TUT, r.tempo, r.cadenza)],
    ["REC", primo(r.rec, r.recupero, r.REC)],
    ["PREP", primo(r.prep, r.PREP, r.preparazione)]
  ]
    .filter((c) => t(c[1]))
    .map((c) => ({ sigla: c[0], valore: t(c[1]) }));
}

/* La descrizione: solo un dato vero (quella dell'esercizio nel catalogo o la
 * nota scritta nella scheda). Le ripetizioni non sono una descrizione. */
export function descrizioneDi(riga) {
  const r = riga || {};
  return t(r.descrizione || r.descrizioneEsercizio || r.desc || "");
}

function normalizzaNome(v) {
  return t(v).toLowerCase().replace(/\s+/g, " ");
}

/* L'ultima volta che quell'esercizio è stato fatto: i kg veri e le note di
 * allora. Niente se quel che c'è non dice niente. */
export function ultimaSeduta(sedute, nome) {
  const cercato = normalizzaNome(nome);
  if (!cercato) return null;
  const elenco = (Array.isArray(sedute) ? sedute : [])
    .filter((s) => s && typeof s === "object")
    .slice()
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
  for (const s of elenco) {
    const esercizi = Array.isArray(s.exercises) ? s.exercises : [];
    const trovato = esercizi.find((e) => normalizzaNome(e && e.name) === cercato);
    if (!trovato) continue;
    /* Passo 82 — non solo i kg: anche le ripetizioni di ogni serie, così la
     * Live mostra quello che ha fatto davvero («80 × 8, 80 × 7»), non un
     * elenco di pesi senza contesto. */
    const serie = (Array.isArray(trovato.sets) ? trovato.sets : [])
      .map((x) => ({
        kg: Number(x && x.kg),
        rip: Number(x && (x.rip != null ? x.rip : x.reps))
      }))
      .filter((x) => (Number.isFinite(x.kg) && x.kg > 0) || Number.isFinite(x.rip));
    const note = t(trovato.nota || trovato.note || "");
    if (!serie.length && !note) continue;
    return {
      giorno: t(s.data),
      serie: serie,
      kg: serie.map((x) => x.kg).filter((k) => Number.isFinite(k) && k > 0),
      rip: serie.map((x) => x.rip).filter((k) => Number.isFinite(k)),
      note: note
    };
  }
  return null;
}

/* --- i segnaposto: il testo della scheda, una serie alla volta ------------- */

/* Il kg prescritto, se la scheda lo scrive; altrimenti «kg». */
export function segnapostoKg(riga) {
  const v = t(riga && riga.kg);
  return v || "kg";
}

/* Le ripetizioni di ogni riga, **scritte come stanno nella scheda**:
 * «10-x-x» con tre serie → 10, x, x (non «max»: Alice scrive x e x resta x).
 * «8» resta 8 su tutte. «6-9» è un intervallo, non una scala: resta com'è. */
export function segnapostoRipetizioni(riga, indice, quante) {
  const testo = testoRipetizioni(riga);
  if (!testo) return "reps";
  const pezzi = testo.split(/\s*[-\u2013\u2014/]\s*/).filter((p) => p !== "");
  const quanteSerie = Math.max(1, Number(quante) || 1);
  /* Passo 77b — nessuna traduzione: il segnaposto è il testo della scheda,
     carattere per carattere. Se lì c'è «x», qui c'è «x». */
  const normale = (p) => p;
  if (pezzi.length <= 1 || quanteSerie === 1) return normale(pezzi[0] || testo);
  const scala = pezzi.some((p) => /^(x|max)$/i.test(p)) || pezzi.every((p) => p === pezzi[0]);
  if (scala && pezzi.length === quanteSerie) {
    const i = Math.max(1, Math.min(quanteSerie, Number(indice) || 1));
    return normale(pezzi[i - 1]);
  }
  return testo;
}

/* Le righe da disegnare: quante ne dice la scheda, o quante ne ha aggiunte
 * Alice (mai meno di quello che ha scritto). `scritte` sono i valori della
 * sessione, `{kg, rip}` per riga. */
export function righePerSchermo(riga, scritte, quante) {
  const base = Array.isArray(scritte) ? scritte : [];
  const dallaScheda = Math.max(1, Number(quante) || 1);
  const n = Math.max(dallaScheda, base.length);
  const righe = [];
  for (let i = 0; i < n; i += 1) {
    const v = base[i] || {};
    righe.push({
      kg: t(v.kg),
      rip: t(v.rip),
      rpe: t(v.rpe),
      rir: t(v.rir),
      fatto: !!(v && v.fatto),
      kgSegnaposto: riga ? segnapostoKg(riga) : "kg",
      ripSegnaposto: riga ? segnapostoRipetizioni(riga, i + 1, dallaScheda) : "reps"
    });
  }
  return righe;
}

/* Una riga serie: kg e ripetizioni si scrivono, il segnaposto è la scheda.
 * `ultima` toglie il tasto «copia»: l'ultima serie non ha una successiva. */
export function rigaSerieHtml(n, riga, ultima) {
  const x = riga || {};
  const copia = ultima ? "<span aria-hidden=\"true\"></span>" :
    '<button type="button" class="cps" data-copia="' + n + '"' +
    ' aria-label="Copia la serie ' + n + ' nella successiva" title="Copia nella serie successiva">⧉</button>';
  /* v2.20 — campi readonly + inputmode none: la tastiera del telefono NON si
   * apre, scrive la tastiera numerica in-app (mobile/workout-vivo.js).
   * In fondo il cerchietto «fatto» di ogni serie, come nell'app A. */
  const campo = (tipo, valore, segnaposto, etichetta, classe) =>
    '<input type="text" inputmode="none" readonly class="in' + (classe || "") + '" data-ls="' + tipo + '" value="' + fuori(valore) + '"' +
    ' placeholder="' + fuori(segnaposto) + '" aria-label="Serie ' + n + ': ' + etichetta + '">';
  return '<div class="sr' + (x.fatto ? " sr-fatta" : "") + '" data-serie="' + n + '">' +
    '<span>S' + n + '</span>' +
    campo("kg", x.kg, x.kgSegnaposto || "kg", "chilogrammi") +
    '<span>×</span>' +
    campo("rip", x.rip, x.ripSegnaposto || "reps", "ripetizioni") +
    campo("rpe", x.rpe, "RPE", "RPE, da 1 a 10", " rpe") +
    campo("rir", x.rir, "RIR", "RIR, ripetizioni in riserva", " rpe") +
    copia +
    '<button type="button" class="spunta-serie' + (x.fatto ? " on" : "") + '" data-fatto-serie="' + n + '"' +
    ' aria-pressed="' + (x.fatto ? "true" : "false") + '" aria-label="Serie ' + n + ' fatta" title="Serie fatta">' +
    (x.fatto ? "✓" : "") + '</button></div>';
}

/* Copia kg e ripetizioni di una serie in quella dopo: è il gesto che Alice fa
 * sessanta volte per allenamento. Restituisce quello che ha scritto, così la
 * sessione e lo schermo restano d'accordo. Solo se le serie esistono. */
export function copiaSerie(scritte, da, quante) {
  const elenco = Array.isArray(scritte) ? scritte : [];
  const i = Math.round(Number(da) || 0);
  const n = Math.max(1, Math.round(Number(quante) || 1));
  if (i < 1 || i >= n) return null;
  const origine = elenco[i - 1] || {};
  const kg = t(origine.kg);
  const rip = t(origine.rip);
  if (!kg && !rip) return null;
  return { verso: i + 1, kg, rip };
}

/* Il blocco serie, uno solo, con il nome dell'esercizio nell'attributo: è da lì
 * che il salvataggio sa a chi appartengono i numeri. */
export function bloccoSerie(o) {
  const x = o || {};
  const righe = Array.isArray(x.righe) ? x.righe : [];
  return '<div class="setblk" data-blocco="serie"' + (x.nome ? ' data-esercizio="' + fuori(x.nome) + '"' : '') +
    (x.indice ? ' data-indice="' + x.indice + '"' : '') + '>' +
    '<h4>Serie</h4><small>' + fuori(x.etichetta || COME_DA_SCHEDA) + '</small>' +
    righe.map((r, i) => rigaSerieHtml(i + 1, r, i === righe.length - 1)).join("") + '</div>';
}

/* Il riquadro dei tempi, solo se c'è almeno un tempo vero. */
function bloccoTempi(tempi) {
  if (!tempi.length) return "";
  return '<div class="tri" data-live-tempi style="grid-template-columns:repeat(' + tempi.length + ',1fr)">' +
    tempi.map((x) => '<div><small>' + x.sigla + '</small><b>' + fuori(x.valore) + '</b></div>').join("") +
    '</div>';
}

/* La riga «ultima seduta»: quello che ha fatto, mai un consiglio. Passo 82:
 * kg × ripetizioni serie per serie, con quante serie erano, e la nota se c'è. */
export function testoUltima(ultima) {
  if (!ultima) return "";
  const pezzi = [];
  const serie = Array.isArray(ultima.serie) ? ultima.serie : [];
  if (serie.length) {
    const righe = serie.map((x) => {
      const kg = Number.isFinite(x.kg) && x.kg > 0 ? numeroIt(x.kg) + " kg" : "";
      const rip = Number.isFinite(x.rip) ? String(x.rip) : "";
      if (kg && rip) return kg + " × " + rip;
      return kg || (rip ? rip + " rip" : "");
    }).filter(Boolean);
    if (righe.length) pezzi.push(righe.length + (righe.length === 1 ? " serie" : " serie") + ": " + righe.join(", "));
  } else if (ultima.kg && ultima.kg.length) {
    pezzi.push(ultima.kg.map((k) => numeroIt(k) + " kg").join(", "));
  }
  if (ultima.note) pezzi.push("nota: «" + ultima.note + "»");
  return pezzi.join(" · ");
}

function bloccoUltima(ultima) {
  const testo = testoUltima(ultima);
  if (!testo) return "";
  const giorno = giornoBreve(ultima.giorno);
  return '<div class="note" data-ultima-seduta><b>ULTIMA SEDUTA</b> · quello che hai fatto' +
    (giorno ? " il " + giorno : "") + ": " + fuori(testo) + '</div>';
}

/* La Live senza scheda: un esercizio solo, scrivibile, e la scritta che lo dice.
 * Nessun «Prossimo»: senza scheda non c'è una lista, e non si inventa. */
export function htmlLibero(sess) {
  const scritte = sess && sess.esercizi && sess.esercizi[0] ? sess.esercizi[0].righe : [];
  const righe = righePerSchermo(null, scritte, 3);
  return '<div class="card"><div class="ch"><b style="font-size:15px">🏋️ esercizio libero</b>' +
    '<span class="pill">' + NON + '</span></div>' +
    '<div class="sub">' + LIBERO + '</div></div>' +
    '<div class="card"><b style="font-size:16px">Segna quello che fai</b>' +
    bloccoSerie({ righe: righe, nome: "esercizio libero", etichetta: "kg e ripetizioni, come vuoi" }) + '</div>';
}

/* La Live intera: intestazione con le frecce, i numeri della scheda, i tempi se
 * ci sono, la descrizione se c'è, le serie, l'ultima seduta. */
export function htmlLive(opz) {
  const o = opz || {};
  const righeScheda = elencoEsercizi(o.esito);
  const sess = o.sessione || null;
  if (!righeScheda.length) return htmlLibero(sess);
  const m = righeScheda.length;
  const n = Math.max(1, Math.min(m, Number(o.indice) || 1));
  const r = righeScheda[n - 1];
  const s = sess && Array.isArray(sess.esercizi) ? sess.esercizi[n - 1] : null;
  const nome = t(s && s.nome) || t(r.nome) || "Esercizio " + n;
  const serie = numeroSerie(r);
  const serieTesto = testoSerie(r);
  const rip = testoRipetizioni(r);
  const quante = Math.max(1, serie);
  /* Passo 79d — la scheda in uso, scritta nell'intestazione: serve a capire
   * subito se la Live sta mostrando la scheda scelta o quella della rotazione. */
  const codiceScheda = String((o.esito && o.esito.scheda) || "").toUpperCase();
  const scritte = s && Array.isArray(s.righe) ? s.righe : [];
  const etichetta = serie || rip
    ? (serie ? serie : "?") + " × " + (rip || COME_DA_SCHEDA)
    : COME_DA_SCHEDA;

  const gruppo = gruppoSuperserie(righeScheda, n);
  const membri = gruppo ? gruppo.membri : [n];

  const intestazione = '<div class="card" data-live-esercizio="' + n + '"' +
    (gruppo ? ' data-superserie="' + fuori(gruppo.sup) + '"' : '') + '>' +
    '<div class="car">' +
    '<div class="ab' + (membri[0] > 1 ? "" : " d") + '" data-live-nav="indietro">‹</div>' +
    '<div class="c"><b>' + fuori(gruppo ? membri.map((k) => {
      const sk = sess && Array.isArray(sess.esercizi) ? sess.esercizi[k - 1] : null;
      return t(sk && sk.nome) || t(righeScheda[k - 1].nome) || "Esercizio " + k;
    }).join(" + ") : nome) + '</b><small>' +
    (gruppo ? "Esercizi " + membri[0] + "–" + membri[membri.length - 1] : "Esercizio " + n) +
    ' / ' + m + (codiceScheda ? ' · Scheda ' + fuori(codiceScheda) : '') + '</small></div>' +
    '<div class="ab' + (membri[membri.length - 1] < m ? "" : " d") + '" data-live-nav="avanti">›</div></div>' +
    '<div class="cd">' + Array.from({ length: m }, (_, i) => '<i class="' + (membri.indexOf(i + 1) >= 0 ? "on" : "") + '"></i>').join("") + '</div></div>';

  /* Una card per esercizio. In superserie (B) le card restano separate ma
   * legate dalla linea rosa, col badge A1/A2 e la freccia «senza recupero»
   * fra una e l'altra: il recupero parte solo dopo l'ultimo del gruppo. */
  const cartaEsercizio = (k) => {
    const rk = righeScheda[k - 1];
    const sk = sess && Array.isArray(sess.esercizi) ? sess.esercizi[k - 1] : null;
    const nomeK = t(sk && sk.nome) || t(rk.nome) || "Esercizio " + k;
    const serieK = numeroSerie(rk);
    const ripK = testoRipetizioni(rk);
    const etichettaK = serieK || ripK
      ? (serieK ? serieK : "?") + " × " + (ripK || COME_DA_SCHEDA)
      : COME_DA_SCHEDA;
    const gk = gruppoSuperserie(righeScheda, k);
    const badge = gk ? '<span class="ss-badge">SUPERSERIE ' + gk.etichetta + '</span>' : "";
    const numeriK = (testoSerie(rk) || ripK)
      ? '<div class="card rx" data-live-numeri>' +
        '<div class="l"><small>SERIE</small><b>' + fuori(testoSerie(rk) || NON) + '</b></div>' +
        '<div class="l"><small>RIPETIZIONI</small><b>' + fuori(ripK || COME_DA_SCHEDA) + '</b></div></div>'
      : "";
    const descrizioneK = descrizioneDi(rk)
      ? '<div class="card desc" data-live-descrizione><small>DESCRIZIONE</small><p>' + fuori(descrizioneDi(rk)) + '</p></div>'
      : "";
    const notaSchedaK = t(rk.note || rk.nota);
    const notaK = notaSchedaK
      ? '<div class="note" data-live-nota><b>NOTA DELLA SCHEDA</b> · ' + fuori(notaSchedaK) + '</div>'
      : "";
    const notaTuaK = t(sk && sk.nota);
    const notaBloccoK = notaTuaK
      ? '<div class="note" data-live-nota-tua><b>LA TUA NOTA</b> · ' + fuori(notaTuaK) + '</div>'
      : "";
    const serieHtmlK = '<div class="card"' + (gk ? ' data-ss-membro="' + gk.etichetta + '"' : '') + '>' +
      badge + '<b style="font-size:16px">' + fuori(nomeK) + '</b>' +
      notaK + notaBloccoK +
      bloccoSerie({ righe: righePerSchermo(rk, sk && Array.isArray(sk.righe) ? sk.righe : [], Math.max(1, serieK)), nome: nomeK, indice: k, etichetta: etichettaK }) +
      bloccoUltima(ultimaSeduta(o.sedute, nomeK)) + '</div>';
    return numeriK + bloccoTempi(tempiDi(rk)) + descrizioneK + serieHtmlK;
  };

  if (!gruppo) return intestazione + cartaEsercizio(n);
  const legate = membri.map((k, i) =>
    (i ? '<div class="ss-freccia">↓ senza recupero</div>' : "") + cartaEsercizio(k)
  ).join("");
  return intestazione + '<div class="ss-legame" data-ss-legame="' + fuori(gruppo.lettera) + '">' + legate + '</div>';
}

/* --- la colla della schermata -------------------------------------------- */

let cache = { esito: null, sedute: [], lettoIl: 0, codice: "" };

export function dimentica() {
  cache = { esito: null, sedute: [], lettoIl: 0, codice: "" };
}

/* Le sedute che il telefono ha già scritto: i kg usati l'ultima volta. Se la
 * lettura non riesce, la riga non compare (non si inventa niente). */
export async function leggiUltime(opz) {
  const o = opz || {};
  if (!o.db || !o.uid || typeof o.db.collection !== "function") return [];
  try {
    let q = o.db.collection(COLLEZIONE_SEDUTE).doc(String(o.uid)).collection(SOTTO_SEDUTE);
    if (typeof q.orderBy === "function") q = q.orderBy("data", "desc");
    if (typeof q.limit === "function") q = q.limit(Number(o.limite) > 0 ? Number(o.limite) : 20);
    const snap = await q.get();
    const elenco = snap && Array.isArray(snap.docs) ? snap.docs : [];
    return elenco.map((d) => (d && typeof d.data === "function" ? d.data() : null)).filter(Boolean);
  } catch (e) {
    return [];
  }
}

function indiceCorrente(win, quante) {
  const T = win && win.BD_TELEFONO;
  const m = Number(quante) || elencoEsercizi(cache.esito).length;
  const n = T && T.stato ? Number(T.stato.esercizio) : 1;
  if (!m) return 1;
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(m, Math.round(n));
}

/* Disegna la Live con quello che c'è in memoria. Le frecce cambiano davvero
 * esercizio: nome, numeri, note, i kg dell'ultima volta, e i valori scritti
 * restano quelli della sessione. */
export function disegna(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : {});
  if (!doc || typeof doc.querySelector !== "function") return false;
  const piazza = doc.querySelector("[data-live-scheda]");
  if (!piazza) return false;
  const S = win.BD_SESSIONE;
  if (S && typeof S.imposta === "function") {
    try { S.imposta(cache.esito); } catch (e) { /* la sessione resta com'è */ }
  }
  /* Passo 78 — la Live mostra la scheda scelta in sessione, non sempre quella
   * della rotazione. Senza `schede` (PC vecchio) è lo stesso documento. */
  const esitoVivo = S && typeof S.esitoAttivo === "function" ? S.esitoAttivo() : cache.esito;
  const righe = elencoEsercizi(esitoVivo);
  const n = indiceCorrente(win, righe.length);
  if (S && typeof S.vai === "function") {
    try { S.vai(n); } catch (e) { /* niente */ }
  }
  const sess = S && typeof S.snapshot === "function" ? S.snapshot() : null;
  piazza.innerHTML = htmlLive({ esito: esitoVivo, sedute: cache.sedute, indice: n, sessione: sess });

  Array.from(piazza.querySelectorAll("[data-live-nav]")).forEach((bottone) => {
    bottone.addEventListener("click", () => {
      const m = Math.max(1, righe.length);
      const verso = bottone.getAttribute("data-live-nav") === "avanti" ? 1 : -1;
      /* In superserie le frecce saltano il gruppo intero: le due card sono
       * gia' tutte a schermo. */
      const g = gruppoSuperserie(righe, n);
      const base = g ? (verso > 0 ? g.ultimo : g.primo) : n;
      const nuovo = Math.max(1, Math.min(m, base + verso));
      const T = win.BD_TELEFONO;
      if (T && T.stato) T.stato.esercizio = nuovo;
      if (S && typeof S.vai === "function") S.vai(nuovo);
      disegna(o);
    });
  });

  /* quello che Alice scrive va nella sessione subito: cambiare schermata o
   * esercizio non lo porta via */
  const scrivi = (ev) => {
    const target = ev && ev.target;
    if (!target || typeof target.matches !== "function" || !target.matches("[data-ls]")) return;
    if (!S || typeof S.scrivi !== "function") return;
    const riga = target.closest(".sr");
    const bl = target.closest(".setblk");
    if (!riga || !bl) return;
    const i = Array.prototype.indexOf.call(bl.querySelectorAll(".sr"), riga) + 1;
    S.scrivi(Number(bl.dataset.indice) || n, i, target.dataset.ls, target.value);
  };
  piazza.oninput = scrivi;
  piazza.onchange = scrivi;



  /* «Copia» accanto a una serie: kg e ripetizioni vanno nella serie dopo, e
   * nella sessione insieme allo schermo — così salvare non li perde. */
  Array.from(piazza.querySelectorAll("[data-copia]")).forEach((bottone) => {
    bottone.addEventListener("click", (ev) => {
      if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
      const riga = bottone.closest(".sr");
      const bl = bottone.closest(".setblk");
      if (!riga || !bl) return;
      const righeEl = Array.from(bl.querySelectorAll(".sr"));
      const i = righeEl.indexOf(riga) + 1;
      const scritte = righeEl.map((el) => ({
        kg: (el.querySelector('[data-ls="kg"]') || {}).value || "",
        rip: (el.querySelector('[data-ls="rip"]') || {}).value || ""
      }));
      const c = copiaSerie(scritte, i, righeEl.length);
      if (!c) return;
      const dopo = righeEl[c.verso - 1];
      if (!dopo) return;
      const kgD = dopo.querySelector('[data-ls="kg"]');
      const ripD = dopo.querySelector('[data-ls="rip"]');
      if (kgD) kgD.value = c.kg;
      if (ripD) ripD.value = c.rip;
      if (S && typeof S.scrivi === "function") {
        const indiceBlocco = Number(bl.dataset.indice) || n;
        S.scrivi(indiceBlocco, c.verso, "kg", c.kg);
        S.scrivi(indiceBlocco, c.verso, "rip", c.rip);
      }
      bottone.classList.add("fatto");
      setTimeout(() => bottone.classList.remove("fatto"), 700);
    });
  });

  /* i numeri delle altre schermate (Dashboard, Salva) seguono la scheda vera */
  const T = win.BD_TELEFONO;
  if (T && T.DATI && T.DATI.allenamento) {
    if (righe.length) {
      T.DATI.allenamento.esercizi = righe.length;
      T.DATI.allenamento.esercizio = t((sess && sess.esercizi[n - 1] && sess.esercizi[n - 1].nome) || righe[n - 1].nome) || "Esercizio " + n;
    } else {
      T.DATI.allenamento.esercizi = 1;
      T.DATI.allenamento.esercizio = "esercizio libero";
    }
  }
  return true;
}

/* Legge una volta e disegna. Se la scheda è già in memoria da meno di un
 * minuto, ridisegna soltanto: cambiare esercizio non costa una lettura. */
export async function monta(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : {});
  if (!doc || typeof doc.querySelector !== "function") return null;
  if (!doc.querySelector("[data-live-scheda]")) return null;
  if (!o.rileggi && cache.esito && Date.now() - cache.lettoIl < 60000) {
    disegna({ documento: doc, finestra: win });
    return cache.esito;
  }
  let db = o.db || null;
  let uid = o.uid || null;
  let codice = t(o.codice);
  if (!db) {
    const S = win.BD_SYNC;
    if (!S || typeof S.collega !== "function") {
      cache.esito = { stato: "errore", motivo: "cloud non collegato" };
      cache.sedute = [];
      cache.lettoIl = Date.now();
      disegna({ documento: doc, finestra: win });
      return cache.esito;
    }
    try {
      const c = await S.collega(o.sdk || win.firebase, o.config || win.BD_B);
      db = c.db;
      uid = uid || c.uid;
      codice = codice || codiceLungo(c.uid);
    } catch (e) {
      cache.esito = { stato: "errore", motivo: (e && (e.message || e.code)) || "errore sconosciuto" };
      cache.sedute = [];
      cache.lettoIl = Date.now();
      disegna({ documento: doc, finestra: win });
      return cache.esito;
    }
  }
  /* nelle prove il db arriva già pronto: il codice si ricava dallo uid */
  if (!codice && uid) codice = codiceLungo(String(uid));
  const esito = await leggiDocumento({ db: db, codice: codice, uid: uid });
  cache.esito = esito;
  cache.codice = codice;
  cache.sedute = await leggiUltime({ db: db, uid: uid });
  cache.lettoIl = Date.now();
  disegna({ documento: doc, finestra: win });
  return esito;
}

if (typeof globalThis !== "undefined") {
  globalThis.BD_LIVE_SCHEDA = {
    monta: monta,
    disegna: disegna,
    dimentica: dimentica,
    htmlLive: htmlLive,
    htmlLibero: htmlLibero,
    elencoEsercizi: elencoEsercizi,
    gruppoSuperserie: gruppoSuperserie,
    numeroSerie: numeroSerie,
    testoRipetizioni: testoRipetizioni,
    tempiDi: tempiDi,
    descrizioneDi: descrizioneDi,
    ultimaSeduta: ultimaSeduta,
    segnapostoKg: segnapostoKg,
    segnapostoRipetizioni: segnapostoRipetizioni,
    righePerSchermo: righePerSchermo,
    rigaSerieHtml: rigaSerieHtml,
    bloccoSerie: bloccoSerie,
    leggiUltime: leggiUltime,
    LIBERO: LIBERO
  };
}
