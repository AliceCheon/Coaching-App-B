/* Barbell Diva · telefono — la Live legge la scheda, esercizio per esercizio (passo 75).
 *
 * Fino al passo 74 la Live era un mockup: nome fisso («Leg Press 45°»),
 * «Top Set 1×6-9», «Back off 1×10-12», TUT 2-0-2, REC 2′ e la descrizione della
 * leg press, con le frecce ‹ › che cambiavano soltanto un numero. Il prescritto
 * vero arrivava già (`esercizi` di `prescrizioniTelefono/{codice}`) e non veniva
 * usato.
 *
 * Qui la scheda si mostra e NON si interpreta:
 *   - serie e ripetizioni esattamente come sono scritte («10-x-x» resta una
 *     scala 10 poi massime: non diventa «3×10»);
 *   - nessun kg proposto: il campo kg è vuoto e lo scrive Alice;
 *   - TUT / REC / PREP solo se la scheda li porta (niente 2-0-2 finto);
 *   - descrizione solo se c'è un dato vero, altrimenti il riquadro non c'è;
 *   - «ultima seduta» con i kg che ha usato davvero la volta scorsa, etichettata
 *     come quello che ha fatto, mai come consiglio.
 *
 * Sola lettura: legge il documento del PC (come mobile/prescrizione.js) e le
 * sedute che il telefono ha già scritto (`seduteTelefono/{uid}/sedute`). Nessuna
 * scrittura, nessun accesso nuovo, nessuna sessione creata qui.
 */

import { codiceCorto } from "../comune/checkin-telefono.js";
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
export function elencoEsercizi(esito) {
  if (!esito || esito.stato !== "letto") return [];
  const d = esito.dati || {};
  const righe = Array.isArray(d.esercizi) ? d.esercizi : [];
  return righe.filter((r) => r && typeof r === "object");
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

/* TUT, REC, PREP: solo quelli che la scheda porta davvero. */
export function tempiDi(riga) {
  const r = riga || {};
  return [["TUT", r.tut], ["REC", r.rec], ["PREP", r.prep]]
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
    const serie = (Array.isArray(trovato.sets) ? trovato.sets : [])
      .map((x) => Number(x && x.kg))
      .filter((k) => Number.isFinite(k) && k > 0);
    const note = t(trovato.nota || trovato.note || "");
    if (!serie.length && !note) continue;
    return { giorno: t(s.data), kg: serie, note: note };
  }
  return null;
}

/* Una riga serie: il kg lo scrive Alice (vuoto), le ripetizioni sono quelle
 * della scheda. */
function rigaSerie(n, rip, libero) {
  return '<div class="sr" data-serie="' + n + '"><span>S' + n + '</span>' +
    '<input type="text" inputmode="decimal" class="in" data-ls="kg" placeholder="kg" aria-label="Serie ' + n + ': chilogrammi">' +
    '<span>×</span>' +
    '<input type="text" class="in" data-ls="rip" placeholder="' + (libero ? COME_DA_SCHEDA : "reps") + '"' +
    (rip ? ' value="' + fuori(rip) + '"' : "") +
    ' aria-label="Serie ' + n + ': ripetizioni"></div>';
}

/* Il riquadro dei tempi, solo se c'è almeno un tempo vero. */
function bloccoTempi(tempi) {
  if (!tempi.length) return "";
  return '<div class="tri" data-live-tempi style="grid-template-columns:repeat(' + tempi.length + ',1fr)">' +
    tempi.map((x) => '<div><small>' + x.sigla + '</small><b>' + fuori(x.valore) + '</b></div>').join("") +
    '</div>';
}

/* La riga «ultima seduta»: quello che ha fatto, mai un consiglio. */
function bloccoUltima(ultima) {
  if (!ultima) return "";
  const giorno = giornoBreve(ultima.giorno);
  const pezzi = [];
  if (ultima.kg.length) pezzi.push(ultima.kg.map((k) => numeroIt(k) + " kg").join(", "));
  if (ultima.note) pezzi.push("nota: «" + ultima.note + "»");
  if (!pezzi.length) return "";
  return '<div class="note" data-ultima-seduta><b>ULTIMA SEDUTA</b> · quello che hai fatto' +
    (giorno ? " il " + giorno : "") + ": " + fuori(pezzi.join(" · ")) + '</div>';
}

/* La Live senza scheda: un esercizio solo, e la scritta che lo dice. */
export function htmlLibero() {
  const righe = [1, 2, 3].map((n) => rigaSerie(n, "", true)).join("");
  return '<div class="card"><div class="ch"><b style="font-size:15px">🏋️ esercizio libero</b>' +
    '<span class="pill">' + NON + '</span></div>' +
    '<div class="sub">' + LIBERO + '</div></div>' +
    '<div class="card"><b style="font-size:16px">Segna quello che fai</b>' +
    '<div class="setblk" data-blocco="top_set"><h4>Serie libere</h4><small>' + COME_DA_SCHEDA + '</small>' +
    righe + '</div></div>';
}

/* La Live intera: intestazione con le frecce, i numeri della scheda, i tempi se
 * ci sono, la descrizione se c'è, le serie, l'ultima seduta. */
export function htmlLive(opz) {
  const o = opz || {};
  const righe = elencoEsercizi(o.esito);
  if (!righe.length) return htmlLibero();
  const m = righe.length;
  const n = Math.max(1, Math.min(m, Number(o.indice) || 1));
  const r = righe[n - 1];
  const nome = t(r.nome) || "Esercizio " + n;
  const serie = numeroSerie(r);
  const serieTesto = testoSerie(r);
  const rip = testoRipetizioni(r);
  const quante = serie || 1;
  const libero = !serie && !rip;
  const etichetta = serie || rip
    ? (serie ? serie : "?") + " × " + (rip || COME_DA_SCHEDA)
    : COME_DA_SCHEDA;

  const intestazione = '<div class="card" data-live-esercizio="' + n + '">' +
    '<div class="car">' +
    '<div class="ab' + (n > 1 ? "" : " d") + '" data-live-nav="indietro">‹</div>' +
    '<div class="c"><b>' + fuori(nome) + '</b><small>Esercizio ' + n + ' / ' + m + '</small></div>' +
    '<div class="ab' + (n < m ? "" : " d") + '" data-live-nav="avanti">›</div></div>' +
    '<div class="cd">' + Array.from({ length: m }, (_, i) => '<i class="' + (i + 1 === n ? "on" : "") + '"></i>').join("") + '</div></div>';

  const numeri = (serieTesto || rip)
    ? '<div class="card rx" data-live-numeri>' +
      '<div class="l"><small>SERIE</small><b>' + fuori(serieTesto || NON) + '</b></div>' +
      '<div class="l"><small>RIPETIZIONI</small><b>' + fuori(rip || COME_DA_SCHEDA) + '</b></div></div>'
    : "";

  const descrizione = descrizioneDi(r)
    ? '<div class="card desc" data-live-descrizione><small>DESCRIZIONE</small><p>' + fuori(descrizioneDi(r)) + '</p></div>'
    : "";

  const nota = t(r.note || r.nota)
    ? '<div class="note" data-live-nota><b>NOTA</b> · ' + fuori(t(r.note || r.nota)) + '</div>'
    : "";

  const serieHtml = '<div class="card"><b style="font-size:16px">' + fuori(nome) + '</b>' +
    nota +
    '<div class="setblk" data-blocco="top_set"><h4>' + fuori(nome) + '</h4><small>' + fuori(etichetta) + '</small>' +
    Array.from({ length: quante }, (_, i) => rigaSerie(i + 1, rip, libero)).join("") +
    '</div>' +
    bloccoUltima(ultimaSeduta(o.sedute, nome)) +
    '<button class="btn sec" type="button" data-live-sulla-scheda>Sulla scheda</button></div>';

  return intestazione + numeri + bloccoTempi(tempiDi(r)) + descrizione + serieHtml;
}

/* Il tasto «Sulla scheda»: serie e ripetizioni prescritte nel blocco, i kg non
 * si toccano (sono quelli che ha scritto Alice). */
export function sullaScheda(doc, riga) {
  const blocco = doc && doc.querySelector ? doc.querySelector("[data-live-scheda] .setblk") : null;
  if (!blocco) return { ok: false, motivo: "la Live non ha un blocco serie" };
  const serie = Math.max(1, numeroSerie(riga));
  const rip = testoRipetizioni(riga);
  let righe = Array.from(blocco.querySelectorAll(".sr"));
  while (righe.length < serie) {
    const ultima = righe[righe.length - 1];
    if (!ultima) break;
    const nuova = ultima.cloneNode(true);
    Array.from(nuova.querySelectorAll('[data-ls="kg"]')).forEach((i) => { i.value = ""; });
    const numero = nuova.querySelector("span");
    if (numero) numero.textContent = "S" + (righe.length + 1);
    ultima.parentNode.insertBefore(nuova, ultima.nextSibling);
    righe.push(nuova);
  }
  righe.forEach((r, i) => {
    if (i + 1 > serie) return;
    const inRip = r.querySelector('[data-ls="rip"]');
    if (inRip && rip) inRip.value = rip;
  });
  return { ok: true, serie: serie, rip: rip };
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

function indiceCorrente(win) {
  const T = win && win.BD_TELEFONO;
  const m = elencoEsercizi(cache.esito).length;
  const n = T && T.stato ? Number(T.stato.esercizio) : 1;
  if (!m) return 1;
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(m, Math.round(n));
}

/* Disegna la Live con quello che c'è in memoria. Le frecce cambiano davvero
 * esercizio: nome, numeri, note, i kg dell'ultima volta. */
export function disegna(opz) {
  const o = opz || {};
  const doc = o.documento || (typeof document !== "undefined" ? document : null);
  const win = o.finestra || (typeof window !== "undefined" ? window : {});
  if (!doc || typeof doc.querySelector !== "function") return false;
  const piazza = doc.querySelector("[data-live-scheda]");
  if (!piazza) return false;
  const righe = elencoEsercizi(cache.esito);
  const n = indiceCorrente(win);
  piazza.innerHTML = htmlLive({ esito: cache.esito, sedute: cache.sedute, indice: n });

  Array.from(piazza.querySelectorAll("[data-live-nav]")).forEach((bottone) => {
    bottone.addEventListener("click", () => {
      const m = Math.max(1, righe.length);
      const verso = bottone.getAttribute("data-live-nav") === "avanti" ? 1 : -1;
      const nuovo = Math.max(1, Math.min(m, n + verso));
      const T = win.BD_TELEFONO;
      if (T && T.stato) T.stato.esercizio = nuovo;
      disegna(o);
    });
  });

  const tasto = piazza.querySelector("[data-live-sulla-scheda]");
  if (tasto) {
    tasto.addEventListener("click", () => {
      const r = righe[n - 1];
      if (r) sullaScheda(doc, r);
    });
  }

  /* i numeri delle altre schermate (Dashboard, Salva) seguono la scheda vera */
  const T = win.BD_TELEFONO;
  if (T && T.DATI && T.DATI.allenamento) {
    if (righe.length) {
      T.DATI.allenamento.esercizi = righe.length;
      T.DATI.allenamento.esercizio = t(righe[n - 1] && righe[n - 1].nome) || "Esercizio " + n;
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
      codice = codice || codiceCorto(c.uid);
    } catch (e) {
      cache.esito = { stato: "errore", motivo: (e && (e.message || e.code)) || "errore sconosciuto" };
      cache.sedute = [];
      cache.lettoIl = Date.now();
      disegna({ documento: doc, finestra: win });
      return cache.esito;
    }
  }
  /* nelle prove il db arriva già pronto: il codice si ricava dallo uid */
  if (!codice && uid) codice = codiceCorto(String(uid));
  const esito = await leggiDocumento({ db: db, codice: codice });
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
    numeroSerie: numeroSerie,
    testoRipetizioni: testoRipetizioni,
    tempiDi: tempiDi,
    descrizioneDi: descrizioneDi,
    ultimaSeduta: ultimaSeduta,
    sullaScheda: sullaScheda,
    leggiUltime: leggiUltime,
    LIBERO: LIBERO
  };
}
