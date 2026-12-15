/* Guardia 185 (passo 36, 28/11/2026) — le cinque cose che Alice ha chiesto.
 *
 *  185.1  le note della scheda non spariscono più ricaricando la pagina:
 *         scrivendo nel campo (anche SENZA uscire dal campo) il testo arriva
 *         in B, e dopo un secondo caricamento la textarea lo mostra. Prima si
 *         salvava solo al `change`: chi ricaricava subito perdeva il testo.
 *  185.2  «Aggiorna» aggiorna la progressione che si sta modificando: stesso
 *         id, versione +1, UNA voce in libreria e una voce di registro. Anche
 *         se la finestra non ha più l'id della custom aperta, la ritrova dal
 *         nome con cui è stata aperta e la aggiorna: non crea una copia.
 *  185.3  «Applica progressione» scrive le settimane nella riga giusta, anche
 *         quando la riga non ha un id e il nome ha il trattino basso (la
 *         pagina passa il nome MOSTRATO, il documento ha quello vero). Se una
 *         formula non ha serie né ripetizioni di partenza lo dice e non scrive
 *         numeri inventati.
 *  185.4  «Periodizzazione» non compare più nella sezione Programmi: né come
 *         linguetta, né come tasto, né nel markup della pagina.
 *  185.5  i colori del tema chiaro che Alice ha segnalato rispettano il
 *         contrasto minimo (4,5:1 per il testo normale, 3:1 per il grande)
 *         calcolato qui sui valori veri del foglio e sul fondo vero misurato
 *         nelle sue schermate. Dal passo 38 la guardia usa i token del
 *         mockup: il testo non è più nero ma il viola profondo #241238, e
 *         nessun colore di testo del tema chiaro può essere più scuro di
 *         quello (Alice, 29/11/2026: «le scritte sono troppo nere»).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { chromium } from "playwright";
import { creaZonaBFinta, creaSdkFinto } from "./finti/zona-b-finta.mjs";
import { attendiFinche } from "./finti/attesa.mjs";
import { applicaProgressione } from "../comune/modifiche-b.js";
import { cambiaLibreria, elencoLibreria } from "../comune/progressioni-libreria-b.js";
import { riepilogoProgramma } from "../comune/programma.js";
import { ricostruisciSchede } from "../comune/schede-v2.js";
import { renderProgramma, apriEditorProgressione } from "../comune/vista-programma.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const HTML = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const CSS = readFileSync(join(radice, "comune", "dashboard-b.css"), "utf8");

/* ---------- 185.1 · la nota sopravvive alla ricarica ---------------------- */

const META = {
  id: "prg-nota", name: "Prova nota", status: "active", phase: "Bulk",
  startDate: "2026-10-05", durationWeeks: 8, daysPerWeek: 4, description: "", message: "",
  rotation: ["A"], createdAt: "2026-09-28T09:00:00.000Z", updatedAt: "2026-11-02T18:12:00.000Z"
};
const PROGRAMMA = {
  id: "prg-nota", name: "Prova nota", status: "active", phase: "Bulk",
  startDate: "2026-10-05", durationWeeks: 8, daysPerWeek: 4, versione: 3, rotation: ["A"],
  sheets: [{ id: "sh-A", code: "A", name: "Glutei" }]
};
const sett = (n, sets, reps) => ({ week: n, sets: sets, reps: reps, rest: { seconds: 90 }, type: "normal", note: "", source: "manual" });
const otto = (s, r) => Array.from({ length: 8 }, (_, i) => sett(i + 1, s, r));
const DATI = {
  radice: { quando: "2026-11-05T09:00:00.000Z", fonte: "prova 185" },
  programmi: [
    { id: "program-v2-meta-prg-nota", dati: { programMeta: META } },
    { id: "prg-nota", dati: PROGRAMMA }
  ],
  schede: [{
    id: "program-v2-sheet-prg-nota__sh-A",
    dati: {
      programId: "prg-nota", sheetId: "sh-A", kind: "sheet", versione: 1,
      sheet: { id: "sh-A", code: "A", name: "Glutei", exercises: [{ id: "ex-1", name: "Hip thrust", muscle: "glutei", progression: { weeks: otto(4, "10") } }] }
    }
  }],
  sedute: [{ id: "sed-1", dati: { session: { id: "sed-1", dateInput: "2026-10-26", sessionCode: "A", exercises: [{ name: "Hip thrust", kg: 60 }] } } }],
  esclusioni: [], registro: [], scheletri: []
};

const zona = creaZonaBFinta({ dati: DATI, latenzeLettura: [25, 10, 40], latenzaScrittura: 5 });
const ID_SCHEDA = "program-v2-sheet-prg-nota__sh-A";

async function carica(numero) {
  const vc = new VirtualConsole();
  vc.on("jsdomError", () => {});
  const dom = new JSDOM(HTML, { runScripts: "outside-only", virtualConsole: vc });
  dom.window.BD_B = { nomeAppAuth: "B", prefissoChiavi: "bd-b.prova185." + numero + ".", firebase: { projectId: "prova", apiKey: "prova", appId: "prova:prova" } };
  dom.window.firebase = creaSdkFinto(zona, { uid: "alice-prova" });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  await import("../desktop/app-v31.js?passo36=" + numero);
  return dom;
}

async function coda() {
  let quieto = 0;
  await attendiFinche(() => {
    if (zona.inVolo() === 0) quieto += 10; else quieto = 0;
    return quieto >= 400;
  }, 20000, "la coda delle scritture non si è mai svuotata");
}

const testoNota = (doc) => doc.querySelector("#programma-attivo [data-pr-c='scheda-nota']");
const vociRegistro = (tipo) => zona.elencoDi("registro").filter((d) => d.dati && d.dati.tipo === tipo);

test("185.1 la nota si salva mentre scrivi e torna dopo la ricarica", async () => {
  const dom = await carica(1);
  const doc = dom.window.document;
  await attendiFinche(() => testoNota(doc), 20000, "la textarea delle note non si è montata");
  const ta = testoNota(doc);
  assert.equal(ta.readOnly, false, "la textarea è ancora in sola lettura");

  /* Si scrive e NON si esce dal campo: partono solo gli eventi `input`, come
   * quando Alice scrive e poi ricarica. Il salvataggio deve partire lo stesso. */
  const VOLUTO = "A b c d: riscaldamento e prehab";
  ta.focus();
  for (let i = 1; i <= VOLUTO.length; i += 1) {
    ta.value = VOLUTO.slice(0, i);
    ta.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  }
  await attendiFinche(() => {
    const d = zona.datiDi("schede", ID_SCHEDA);
    return Boolean(d && d.sheet && d.sheet.note === VOLUTO);
  }, 8000, "la nota non è arrivata in B scrivendo senza uscire dal campo: " + JSON.stringify((zona.datiDi("schede", ID_SCHEDA) || {}).sheet));
  assert.equal(zona.datiDi("schede", ID_SCHEDA).versione, 2, "la versione della scheda non è avanzata");
  assert.equal(zona.datiDi("schede", ID_SCHEDA).modificatoInB.ultima, "nota");
  await attendiFinche(() => vociRegistro("nota-scheda").length === 1, 8000, "manca la voce di registro della nota");
  await coda();

  /* La ricarica: pagina nuova, stesso Firestore. La nota torna dal documento. */
  const dom2 = await carica(2);
  const doc2 = dom2.window.document;
  await attendiFinche(() => testoNota(doc2), 20000, "dopo la ricarica la textarea non c'è");
  await attendiFinche(() => String(testoNota(doc2).value || "") === VOLUTO, 15000,
    "dopo la ricarica la nota non torna: " + JSON.stringify(String(testoNota(doc2).value || "")));
  await coda();
});

/* ---------- 185.2 · «Aggiorna» aggiorna, non crea ------------------------ */

const CUSTOM = {
  id: "pc-mia", nome: "Mia 5x5", da: "", versione: 1,
  settimane: Array.from({ length: 8 }, () => ({ serie: "5", ripetizioni: "5" }))
};
const coppieSei = Array.from({ length: 8 }, () => ["6", "5"]);

test("185.2 «Aggiorna» aggiorna la stessa custom (stesso id, versione +1, una voce)", async () => {
  /* Anche senza l'id nell'oggetto della finestra: si ritrova dal nome. */
  const libreria = [{ id: "pc-mia", dati: CUSTOM }];
  const elenco = () => elencoLibreria(libreria);
  const richieste = [];
  let esitoScrittura = null;

  const salvaCustom = (richiesta) => {
    richieste.push(richiesta);
    const risultato = cambiaLibreria(elenco(), richiesta, { quando: "2026-11-28T21:00:00.000Z", uid: "u1" });
    if (risultato.ok) {
      /* il documento nuovo prende il posto di quello vecchio (stesso id) */
      libreria[0] = {
        id: risultato.id,
        dati: Object.assign({}, CUSTOM, { versione: risultato.versioneAttesa + 1, settimane: risultato.documento.settimane })
      };
      esitoScrittura = risultato;
    }
    return Promise.resolve(risultato);
  };

  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  const doc = dom.window.document;
  apriEditorProgressione(doc, {
    azione: "modifica",
    custom: { nome: "Mia 5x5", settimane: CUSTOM.settimane } /* senza id, apposta */
  }, { idProgramma: "prg-1", custom: elenco(), salvaCustom });

  const cella = doc.querySelector('.prog-edit input[data-settimana="1"][data-campo="serie"]');
  assert.ok(cella, "la finestra non ha le celle delle settimane");
  for (let w = 1; w <= 8; w += 1) {
    doc.querySelector('.prog-edit input[data-settimana="' + w + '"][data-campo="serie"]').value = "6";
  }
  const aggiorna = Array.from(doc.querySelectorAll("button")).find((b) => String(b.textContent || "").trim() === "Aggiorna");
  assert.ok(aggiorna, "manca il tasto «Aggiorna»");
  aggiorna.click();
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(richieste.length, 1, "«Aggiorna» non ha chiesto una sola scrittura");
  assert.equal(richieste[0].azione, "settimane", "«Aggiorna» è ricaduto su «crea»: " + JSON.stringify(richieste[0]));
  assert.equal(richieste[0].nomePrima, "Mia 5x5", "la finestra non porta il nome con cui è stata aperta");
  assert.ok(esitoScrittura && esitoScrittura.ok, "la scrittura non è passata: " + JSON.stringify(esitoScrittura && esitoScrittura.motivo));
  assert.equal(esitoScrittura.azione, "settimane", "l'azione salvata non è un aggiornamento");
  assert.equal(esitoScrittura.id, "pc-mia", "l'id è cambiato: sarebbe una copia");
  assert.equal(elencoLibreria(libreria).length, 1, "in libreria c'è più di una custom: è stata creata una copia");
  assert.equal(elencoLibreria(libreria)[0].id, "pc-mia");
  assert.equal(elencoLibreria(libreria)[0].versione, 2, "la versione non è avanzata di uno");
  assert.deepEqual(elencoLibreria(libreria)[0].settimane.map((s) => [s.serie, s.ripetizioni]), coppieSei);
  assert.equal(esitoScrittura.voce.tipo, "progressioni-libreria", "manca la voce di registro");
  assert.equal(esitoScrittura.voce.idProgressione, "pc-mia");
  dom.window.close();
});

/* ---------- 185.3 · «Applica progressione» scrive nella riga giusta ------- */

function schedaConCurl() {
  return {
    id: "program-v2-sheet-prg-x__sh-A", programId: "prg-x", sheetId: "sh-A", kind: "sheet", versione: 2,
    sheet: {
      id: "sh-A", code: "A", name: "Braccia",
      exercises: [
        { name: "Curl_bilanciere", muscle: "bicipiti", progression: { weeks: otto(4, "10") } }
      ]
    }
  };
}

test("185.3 «Applica» scrive nella riga senza id; una formula senza partenza lo dice", () => {
  const coppie = Array.from({ length: 8 }, () => ["5", "5"]);
  const esito = applicaProgressione(schedaConCurl(), {
    idScheda: "sh-A", idEsercizio: "", esercizio: "Curl bilanciere", campo: "progressione",
    progressione: "custom:pc-mia", coppieCustom: coppie, nomeProgressione: "Mia 5x5"
  }, { quando: "2026-11-28T21:10:00.000Z", uid: "u1" });
  assert.equal(esito.ok, true, "la riga senza id non è stata trovata: " + esito.motivo);
  const settimane = esito.dati.sheet.exercises[0].progression.weeks;
  assert.deepEqual(settimane.map((w) => w.sets), [5, 5, 5, 5, 5, 5, 5, 5], "le serie non sono state scritte");
  assert.deepEqual(settimane.map((w) => w.reps), ["5", "5", "5", "5", "5", "5", "5", "5"]);
  assert.equal(esito.voce.campo, "progressione", "manca la voce di registro");
  assert.equal(esito.voce.idEsercizio, "", "la voce non dice su quale riga è stata scritta");

  /* La tabella disegna subito i numeri nuovi: il documento nuovo si legge. */
  const dom = new JSDOM(HTML, { url: "https://alicecheon.github.io/Coaching-App-B/desktop/" });
  const doc = dom.window.document;
  const contenitore = doc.querySelector("#programma-attivo");
  const schede = ricostruisciSchede([{ id: esito.dati.id, dati: esito.dati }]);
  const r = riepilogoProgramma({
    id: "prg-x", name: "Prova", status: "active", phase: "Bulk", startDate: "2026-10-05",
    durationWeeks: 8, daysPerWeek: 4, rotation: ["A"]
  }, [{ id: "sed-1", session: { dateInput: "2026-10-26", sessionCode: "A", exercises: [] } }], {
    schedeV2: schede, indice: 0, totaleProgrammi: 1, oggi: new Date(Date.UTC(2026, 10, 28)), quante: 8
  });
  renderProgramma(doc, contenitore, { presente: true, numeroSedute: 1 }, Object.assign({}, r, {
    modifica: { attivo: true, annullabile: false, onCambia: () => Promise.resolve({ ok: true }) }
  }));
  const riga = contenitore.querySelector(".p8-r");
  assert.ok(riga, "la tabella non è stata disegnata");
  const serie = Array.from(riga.querySelectorAll("td.c-ser span")).map((s) => String(s.textContent || "").trim());
  assert.deepEqual(serie.slice(0, 3), ["5", "5", "5"], "la tabella mostra ancora i numeri vecchi: " + serie.join(" "));

  /* Una formula su una riga senza serie né ripetizioni: si dice, non si scrive. */
  const vuota = schedaConCurl();
  vuota.sheet.exercises[0].progression.weeks = Array.from({ length: 8 }, (_, i) => ({ week: i + 1, sets: "", reps: "", rest: { seconds: 90 }, type: "normal", note: "" }));
  const rifiuto = applicaProgressione(vuota, {
    idScheda: "sh-A", idEsercizio: "", esercizio: "Curl bilanciere", campo: "progressione",
    progressione: "double-progression"
  }, { quando: "2026-11-28T21:11:00.000Z", uid: "u1" });
  assert.equal(rifiuto.ok, false, "ha scritto i numeri del ripiego su una riga vuota");
  assert.match(String(rifiuto.motivo), /serie né ripetizioni/i, "il rifiuto non dice perché: " + rifiuto.motivo);
});

/* ---------- 185.4 · «Periodizzazione» fuori dalla sezione Programmi ------ */

test("185.4 «periodizzazione» non compare più nella sezione Programmi", () => {
  const dom = new JSDOM(HTML, { url: "https://alicecheon.github.io/Coaching-App-B/desktop/" });
  const doc = dom.window.document;
  const contenitore = doc.querySelector("#programma-attivo");
  const r = riepilogoProgramma({
    id: "prg-108", name: "Forza novembre", status: "active", phase: "Bulk", startDate: "2026-10-05",
    durationWeeks: 8, daysPerWeek: 2, rotation: ["A", "B"]
  }, [], {
    schedeV2: ricostruisciSchede([{ id: "s-prg108-A", dati: { programId: "prg-108", sheetId: "sh-A", kind: "sheet", sheet: { id: "sh-A", code: "A", name: "Dorsali A", exercises: [] } } }]),
    indice: 0, totaleProgrammi: 1, oggi: new Date(Date.UTC(2026, 10, 16)), quante: 8
  });
  delete r.scheletri;
  renderProgramma(doc, contenitore, { presente: true, numeroSedute: 0 }, Object.assign({}, r, {
    modifica: { attivo: true, annullabile: false, onCambia: () => Promise.resolve({ ok: true }) }
  }));

  const parola = /periodizzazione/i;
  assert.equal(parola.test(String(contenitore.textContent || "")), false,
    "la parola è ancora scritta nella pagina: " + (String(contenitore.textContent || "").match(/.{0,40}periodizzazione.{0,40}/i) || [""])[0]);
  Array.from(contenitore.querySelectorAll("[title],[aria-label]")).forEach((el) => {
    assert.equal(parola.test(String(el.getAttribute("title") || "")), false, "un tooltip dice ancora «periodizzazione»: " + el.getAttribute("title"));
    assert.equal(parola.test(String(el.getAttribute("aria-label") || "")), false, "un'aria-label dice ancora «periodizzazione»");
  });
  /* Le altre linguette restano e sono allineate: nessun buco al posto della voce. */
  const linguette = Array.from(contenitore.querySelectorAll(".pr-ntab-extra")).map((b) => String(b.textContent || "").trim());
  ["Stress", "Scheletri", "Analisi programmazione"].forEach((t) => {
    assert.ok(linguette.some((x) => x.indexOf(t) === 0), "manca la linguetta «" + t + "»: " + linguette.join(" · "));
  });

  /* Nel markup della pagina non c'è più nessun testo visibile con quella parola. */
  assert.equal(/>\s*Periodizzazione\s*</i.test(HTML), false, "il markup della pagina scrive ancora «Periodizzazione» come testo");
  assert.equal(/<[^>]*data-tab="period"/.test(HTML), false, "c'è ancora la linguetta data-tab=\"period\" nel markup");
  assert.equal(/id="t9-per"/.test(HTML), false, "c'è ancora il tasto t9-per");
});

/* ---------- 185.5 · contrasto del tema chiaro ---------------------------- */

function canale(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function luminanza(hex) {
  const n = String(hex).replace("#", "");
  return 0.2126 * canale(parseInt(n.slice(0, 2), 16)) + 0.7152 * canale(parseInt(n.slice(2, 4), 16)) + 0.0722 * canale(parseInt(n.slice(4, 6), 16));
}
function contrasto(a, b) {
  const L1 = luminanza(a);
  const L2 = luminanza(b);
  const alto = Math.max(L1, L2);
  const basso = Math.min(L1, L2);
  return (alto + 0.05) / (basso + 0.05);
}

/* Il colore che il foglio dichiara per quel selettore, nel tema chiaro:
 * può essere un hex oppure un var(--token), che si scioglie sui valori del
 * tema chiaro scritti in desktop/index.html. */
function tokenDelChiaro(html) {
  const apre = html.indexOf('body[data-theme="light"] {');
  const blocco = html.slice(apre, html.indexOf("}", apre));
  const mappa = {};
  const re = /--([\w-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = re.exec(blocco))) mappa[m[1]] = m[2].trim();
  return mappa;
}
const TOKEN_CHIARO = tokenDelChiaro(HTML);
function sciogli(valore, profondita) {
  const v = String(valore).trim();
  const giro = profondita || 0;
  const m = /^var\(\s*--([\w-]+)\s*\)$/.exec(v);
  if (!m) return v;
  assert.ok(giro < 8, "catena di var() troppo lunga: " + v);
  assert.ok(TOKEN_CHIARO[m[1]], "il tema chiaro non definisce --" + m[1]);
  return sciogli(TOKEN_CHIARO[m[1]], giro + 1);
}
function coloreDichiarato(css, selettore) {
  /* I commenti via: un commento prima della regola finirebbe nel selettore. */
  const regole = String(css).replace(/\/\*[\s\S]*?\*\//g, "").split("}");
  for (let i = 0; i < regole.length; i += 1) {
    const r = regole[i];
    const apre = r.indexOf("{");
    if (apre < 0) continue;
    const selettori = r.slice(0, apre).split(",").map((s) => s.trim());
    if (selettori.indexOf(selettore) === -1) continue;
    const m = /(?:^|;)\s*color\s*:\s*([^;]+)/.exec(r.slice(apre + 1));
    if (!m) continue;
    const v = sciogli(m[1]);
    const h = /^#([0-9a-fA-F]{6})$/.exec(v);
    if (h) return "#" + h[1].toLowerCase();
  }
  return null;
}

/* Il testo non può essere più scuro del viola profondo del mockup. */
const VIOLA_PROFONDO = "#241238";

/* I punti corretti: selettore, fondo VERO misurato nelle schermate di Alice,
 * minimo (4,5 testo normale / 3 testo grande) e dove si trova. */
const PUNTI_CHIARO = [
  ["body[data-theme=\"light\"] #pag-progressioni .pr-occhiello", "#9870cb", 4.5, "occhiello «LIBRERIA»"],
  ["body[data-theme=\"light\"] #pag-progressioni .pr-sub", "#b596dc", 4.5, "sottotitolo della pagina Progressioni"],
  ["body[data-theme=\"light\"] #pag-progressioni .pr-libn", "#a983d4", 4.5, "pastiglia «35 progressioni · 1 custom»"],
  ["body[data-theme=\"light\"] #pag-progressioni .pr-libhint", "#b596dc", 4.5, "riga di aiuto della libreria"],
  ["body[data-theme=\"light\"] .pz-dates-lab", "#b591da", 4.5, "«Settimana in corso» della Pianificazione"],
  ["body[data-theme=\"light\"] .pz-vai", "#b591da", 4.5, "tasto «Vai al calendario»"],
  ["body[data-theme=\"light\"] .ck-met-t", "#aa84d4", 4.5, "etichette delle carte KPI"],
  ["body[data-theme=\"light\"] .ck-met-u", "#aa84d4", 4.5, "unità delle carte KPI"],
  ["body[data-theme=\"light\"] #pag-study-time .st-kpi b", "#fffafd", 3.0, "numeri delle cinque stanze (21 px, grande)"],
  ["body[data-theme=\"light\"] #pag-study-time .st-intro", "#b596dc", 4.5, "paragrafo d'apertura di Study time"],
  ["body[data-theme=\"light\"] #pag-study-time .st-h3", "#b897db", 4.5, "intestazioni delle stanze"],
  /* Passo 38: i testi che stanno DENTRO le carte chiare, riportati al tono del
   * mockup (secondari e didascalie) invece che al nero del passo 36. */
  ["body[data-theme=\"light\"] #pag-progressioni .pr-card p", "#fffafd", 4.5, "descrizione delle carte Progressioni"],
  ["body[data-theme=\"light\"] #pag-progressioni .pr-card .pr-esempio", "#fffafd", 4.5, "riga d'esempio delle carte"],
  ["body[data-theme=\"light\"] #pag-progressioni .pr-card .pr-cmeta", "#fffafd", 4.5, "formula in coda alla carta"],
  ["body[data-theme=\"light\"] .pz-giorno-data", "#fffafd", 4.5, "data del giorno, Pianificazione"],
  ["body[data-theme=\"light\"] .pz-scheda-tipo", "#fffafd", 4.5, "tipo della scheda, Pianificazione"],
  ["body[data-theme=\"light\"] .pz-stato-in-programma", "#fffafd", 4.5, "stato «In programma», Pianificazione"],
  ["body[data-theme=\"light\"] .pz-blocco-pct", "#fffafd", 4.5, "percentuale dei blocchi FATTO / IN CORSO / A VENIRE"]
];

test("185.5 i colori del tema chiaro passano il contrasto minimo", () => {
  PUNTI_CHIARO.forEach(([selettore, fondo, minimo, dove]) => {
    const colore = coloreDichiarato(CSS, selettore) || coloreDichiarato(HTML, selettore);
    assert.ok(colore, "il foglio non dichiara un colore per «" + selettore + "» (" + dove + ")");
    const rapporto = contrasto(colore, fondo);
    assert.ok(rapporto >= minimo - 0.01,
      dove + ": " + colore + " su " + fondo + " = " + rapporto.toFixed(2) + ":1, sotto il minimo " + minimo.toFixed(1) + ":1");
  });
});

test("185.6 nessun testo del tema chiaro è più scuro del viola profondo", () => {
  const soglia = luminanza(VIOLA_PROFONDO);
  const colpevoli = [];
  for (const foglio of [CSS, HTML]) {
    const regole = String(foglio).replace(/\/\*[\s\S]*?\*\//g, "").split("}");
    for (const r of regole) {
      const apre = r.indexOf("{");
      if (apre < 0) continue;
      const sel = r.slice(0, apre).trim();
      if (!/data-theme="?light"?/.test(sel)) continue;
      const re = /(?:^|;)\s*color\s*:\s*([^;]+)/g;
      let m;
      while ((m = re.exec(r.slice(apre + 1)))) {
        const v = sciogli(m[1]);
        const h = /^#([0-9a-fA-F]{6})$/.exec(v);
        if (!h) continue;
        const hex = "#" + h[1].toLowerCase();
        if (luminanza(hex) < soglia - 0.0002) colpevoli.push(hex + " in " + sel.slice(0, 62).replace(/\s+/g, " "));
      }
    }
  }
  assert.deepEqual(colpevoli, [],
    "testi del tema chiaro più scuri di " + VIOLA_PROFONDO + ": " + colpevoli.join(" | "));
});

/* ---------- 185.6 · nel browser: «Applica» e la tabella subito ---------- */

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript",
  ".mjs": "text/javascript", ".css": "text/css", ".png": "image/png" };

test("185.7 nel browser «Applica» scrive e la tabella mostra subito i numeri nuovi", async () => {
  const server = createServer(async (req, res) => {
    try {
      const u = new URL(req.url, "http://x");
      let p = decodeURIComponent(u.pathname);
      if (p.endsWith("/")) p += "index.html";
      res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream" });
      res.end(await readFile(join(radice, p)));
    } catch (e) { res.writeHead(404); res.end("no"); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let browser = null;
  let ultimo = null;
  for (const canale of ["chrome", "msedge", null]) {
    try { browser = await chromium.launch(canale ? { channel: canale } : {}); break; }
    catch (e) { ultimo = e; }
  }
  assert.ok(browser, "nessun browser per Playwright: " + (ultimo && ultimo.message));
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  const errori = [];
  page.on("pageerror", (e) => errori.push(String((e && e.message) || e)));
  await page.addInitScript({ path: join(radice, "tests", "finti", "zona-b-finta-4schede.js") });
  await page.route(/gstatic\.com/, (r) => r.abort());
  try {
    await page.goto("http://127.0.0.1:" + server.address().port + "/desktop/index.html",
      { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector("#pag-programma-1", { state: "attached", timeout: 20000 });
    await page.evaluate(() => window.BDVAI("programma-1"));
    await page.waitForTimeout(1200);

    /* La riga «Curl bilanciere»: nel documento non ha id e il nome ha il
     * trattino basso, la pagina mostra «Curl bilanciere». */
    const indice = await page.evaluate(() => [...document.querySelectorAll("#programma-attivo .p8-r")]
      .findIndex((tr) => /Curl bilanciere/.test(tr.textContent || "")));
    assert.ok(indice >= 0, "la riga di prova non c'è");
    const prima = await page.evaluate((i) => {
      const tr = [...document.querySelectorAll("#programma-attivo .p8-r")][i];
      return [...tr.querySelectorAll("td.c-ser span")].slice(0, 3).map((s) => (s.textContent || "").trim());
    }, indice);
    assert.deepEqual(prima, ["4", "4", "4"], "la riga non parte da 4 serie");

    /* Apre «Applica progressione» e sceglie la custom: come farebbe Alice. */
    await page.evaluate((i) => {
      const tr = [...document.querySelectorAll("#programma-attivo .p8-r")][i];
      tr.querySelector('button[data-b-progressione="true"]').__bdApriProgressioni();
    }, indice);
    await page.waitForTimeout(300);
    const scelto = await page.evaluate(() => {
      const p = [...document.querySelectorAll(".prog-panel.prog-ricco")].pop();
      const b = p && [...p.querySelectorAll(".prog-item")].find((x) => /Mia 5x5/.test(x.textContent || ""));
      if (b) { b.click(); return true; }
      return false;
    });
    assert.equal(scelto, true, "la custom non è nell'elenco del pannello");

    const dopo = await (async () => {
      await page.waitForFunction((i) => {
        const tr = [...document.querySelectorAll("#programma-attivo .p8-r")][i];
        if (!tr) return false;
        const s = [...tr.querySelectorAll("td.c-ser span")].slice(0, 3).map((x) => (x.textContent || "").trim());
        return s.join(",") === "5,5,5";
      }, indice, { timeout: 15000 }).then(() => true).catch(() => false);
      return page.evaluate((i) => {
        const tr = [...document.querySelectorAll("#programma-attivo .p8-r")][i];
        return tr ? [...tr.querySelectorAll("td.c-ser span")].slice(0, 3).map((x) => (x.textContent || "").trim()) : [];
      }, indice);
    })();
    assert.deepEqual(dopo, ["5", "5", "5"], "la tabella non ha mostrato subito i numeri nuovi: " + dopo.join(","));
    assert.match(String(await page.evaluate(() => (document.querySelector("[data-tono]") || {}).textContent || "")),
      /progressione «Mia 5x5» applicata/i, "la riga di stato non dice che la progressione è stata applicata");
    assert.deepEqual(errori, [], "errori di pagina: " + errori.join(" | ").slice(0, 200));
  } finally {
    await page.close();
    await browser.close();
    await new Promise((r) => server.close(r));
  }
});
