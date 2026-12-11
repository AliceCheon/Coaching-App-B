/* tests/231-trascinamento-esercizi.test.mjs — passo 92 (11/12/2026)
 *
 * Alice sposta gli esercizi DENTRO la giornata, trascinando la riga (o con le
 * due frecce). Le regole che questa prova tiene ferme:
 *  - il nuovo ordine si scrive nella scheda, nello stesso elenco che legge
 *    l'app (`order`, quello che ordina anche l'app del telefono): dopo il
 *    salvataggio il documento porta la fila nuova, non una copia di schermo;
 *  - si tocca solo la POSIZIONE: nome, distretto, serie, ripetizioni,
 *    recupero, TUT, nota, tecniche restano identici, carattere per carattere;
 *  - l'operazione e' una modifica sola, con la sua voce di registro: l'Annulla
 *    rimette l'ordine di prima;
 *  - le altre giornate non si toccano;
 *  - nella pagina la riga ha la maniglia e le due frecce (l'alternativa per chi
 *    non trascina), e il clic passa dall'editor vero.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

import {
  spostaEsercizio,
  annullaModifica,
  ultimaAnnullabile,
  versioneDi
} from "../comune/modifiche-b.js";
import { creaEditorSchede } from "../comune/editor-schede-b.js";
import { leggiSchedaB } from "../comune/scritture-b.js";
import { chiedeRilettura } from "../comune/ridisegno-b.js";
import { creaZonaBFinta, creaSdkFinto } from "./finti/zona-b-finta.mjs";
import { attendiFinche } from "./finti/attesa.mjs";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

/* --- una scheda con la forma vera di B ---------------------------------- */
const sett = () => Array.from({ length: 8 }, (_, i) => ({ week: i + 1, sets: 4, reps: "10", rest: { seconds: 90 } }));
const ESE = (id, nome) => ({ id: id, name: nome, muscle: "dorsali", order: null, prescription: { rest: "1'" }, progression: { weeks: sett() } });
function documento(esercizi) {
  const elenco = esercizi.map((e, i) => Object.assign({}, e, { order: i }));
  return {
    programId: "prg-231", sheetId: "sh-A", kind: "sheet", versione: 1,
    sheet: { id: "sh-A", code: "A", name: "Dorsali", exercises: elenco }
  };
}
const nomi = (dati) => dati.sheet.exercises.filter((e) => e && !e.deletedAt && !String(e.padreId || "")).map((e) => e.name);
const ordini = (dati) => dati.sheet.exercises.filter((e) => e && !e.deletedAt && !String(e.padreId || "")).map((e) => e.order);

/* --- il finto Firestore di B (stessa forma del test 55) ------------------ */
function fintoDb(iniziale) {
  const dati = { radice: null, sotto: {} };
  const partenza = iniziale || {};
  Object.keys(partenza).forEach((k) => { dati.sotto[k] = partenza[k]; });
  const db = {
    collection(nome) {
      if (nome !== "bdB_atleti") throw new Error("letto fuori dalla zona B: " + nome);
      return {
        doc(uid) {
          return {
            async get() {
              return { exists: dati.radice != null, data: () => dati.radice };
            },
            async set(valore) { dati.radice = valore; },
            collection(sotto) {
              const mappa = dati.sotto[sotto] || (dati.sotto[sotto] = {});
              return {
                doc(id) {
                  return {
                    async get() {
                      const d = mappa[id];
                      return d == null ? { exists: false, data: () => null } : { exists: true, data: () => d };
                    },
                    async set(valore) { mappa[id] = valore; }
                  };
                },
                async get() {
                  return { docs: Object.keys(mappa).map((id) => ({ id: id, data: () => mappa[id] })) };
                }
              };
            }
          };
        }
      };
    }
  };
  return { db: db, sotto: dati.sotto };
}
const orologio = () => (n) => new Date(Date.UTC(2026, 11, 11, 10, 0, n || 0)).toISOString();

/* --- 231.1 ... 231.4: la parte pura ------------------------------------- */
test("231.1 le frecce: la riga scende di una posizione e il documento porta la fila nuova", () => {
  const dati = documento([ESE("e1", "Panca"), ESE("e2", "Croci"), ESE("e3", "Lento")]);
  const esito = spostaEsercizio(dati, { idScheda: "sh-A", idEsercizio: "e1", verso: 1 }, { quando: "2026-12-11T10:00:00.000Z", uid: "u1" });
  assert.equal(esito.ok, true);
  assert.deepEqual(nomi(esito.dati), ["Croci", "Panca", "Lento"], "la riga non e' scesa di una posizione");
  assert.deepEqual(ordini(esito.dati), [0, 1, 2], "il campo order non e' stato riscritto in fila");
  assert.equal(versioneDi(esito.dati), 2, "lo spostamento non alza la versione della scheda");
  assert.equal(esito.voce.tipo, "sposta-riga");
  assert.equal(esito.voce.campo, "sposta-riga");
  assert.equal(esito.voce.idEsercizio, "e1");
});

test("231.2 la posizione di arrivo del trascinamento (a) porta la riga dove e' stata lasciata", () => {
  const dati = documento([ESE("e1", "Panca"), ESE("e2", "Croci"), ESE("e3", "Lento"), ESE("e4", "Alzate")]);
  const esito = spostaEsercizio(dati, { idScheda: "sh-A", idEsercizio: "e1", a: 3 }, { quando: "2026-12-11T10:00:00.000Z" });
  assert.equal(esito.ok, true);
  assert.deepEqual(nomi(esito.dati), ["Croci", "Lento", "Alzate", "Panca"]);
  assert.deepEqual(ordini(esito.dati), [0, 1, 2, 3]);
  const su = spostaEsercizio(esito.dati, { idScheda: "sh-A", idEsercizio: "e1", a: 0 }, { quando: "2026-12-11T10:01:00.000Z" });
  assert.equal(su.ok, true);
  assert.deepEqual(nomi(su.dati), ["Panca", "Croci", "Lento", "Alzate"]);
});

test("231.3 la prima riga non sale, l'ultima non scende: si dice, non si scrive", () => {
  const dati = documento([ESE("e1", "Panca"), ESE("e2", "Croci")]);
  const sopra = spostaEsercizio(dati, { idScheda: "sh-A", idEsercizio: "e1", verso: -1 }, { quando: "2026-12-11T10:00:00.000Z" });
  assert.equal(sopra.ok, false);
  assert.match(sopra.motivo, /prima della giornata/);
  assert.equal(sopra.dati, undefined, "un rifiuto non deve consegnare un documento nuovo");
  const sotto = spostaEsercizio(dati, { idScheda: "sh-A", idEsercizio: "e2", verso: 1 }, { quando: "2026-12-11T10:00:00.000Z" });
  assert.equal(sotto.ok, false);
  assert.match(sotto.motivo, /ultima della giornata/);
});

test("231.4 si sposta solo la posizione: serie, rip, recupero, nota e tecniche non cambiano", () => {
  const primo = ESE("e1", "Panca");
  primo.nota = "gomito ok";
  primo.sup = "ss-1";
  const dati = documento([primo, ESE("e2", "Croci")]);
  const esito = spostaEsercizio(dati, { idScheda: "sh-A", idEsercizio: "e1", verso: 1 }, { quando: "2026-12-11T10:00:00.000Z" });
  assert.equal(esito.ok, true);
  const senzaOrdine = (e) => { const c = Object.assign({}, e); delete c.order; delete c.ordine; return c; };
  const primaPanca = dati.sheet.exercises.find((e) => e.id === "e1");
  const dopoPanca = esito.dati.sheet.exercises.find((e) => e.id === "e1");
  assert.deepEqual(senzaOrdine(dopoPanca), senzaOrdine(primaPanca), "lo spostamento ha cambiato i dati dell'esercizio");
});

test("231.5 le righe tolte e le figlie delle tecniche restano al loro posto", () => {
  const dati = documento([ESE("e1", "Panca"), ESE("e2", "Croci"), ESE("e3", "Lento")]);
  const tolta = Object.assign({}, ESE("x1", "Vecchia"), { order: 1, deletedAt: "2026-12-01T10:00:00.000Z" });
  const figlia = { id: "t1", padreId: "e2", tipo: "tecnica", order: 2 };
  dati.sheet.exercises.splice(2, 0, tolta, figlia);
  const esito = spostaEsercizio(dati, { idScheda: "sh-A", idEsercizio: "e1", verso: 1 }, { quando: "2026-12-11T10:00:00.000Z" });
  assert.equal(esito.ok, true);
  const dopo = esito.dati.sheet.exercises;
  assert.deepEqual(nomi(esito.dati), ["Croci", "Panca", "Lento"]);
  assert.deepEqual(ordini(esito.dati), [0, 1, 2]);
  assert.equal(dopo.find((e) => e.id === "x1").deletedAt, "2026-12-01T10:00:00.000Z", "la riga tolta e' stata toccata");
  assert.equal(dopo.find((e) => e.id === "t1").padreId, "e2", "la figlia della tecnica e' stata toccata");
});

/* --- 231.6: l'Annulla ---------------------------------------------------- */
test("231.6 l'Annulla rimette l'ordine di prima con una voce sola", () => {
  const dati = documento([ESE("e1", "Panca"), ESE("e2", "Croci"), ESE("e3", "Lento")]);
  const spostato = spostaEsercizio(dati, { idScheda: "sh-A", idEsercizio: "e3", a: 0 }, { quando: "2026-12-11T10:00:00.000Z" });
  assert.equal(spostato.ok, true);
  assert.deepEqual(nomi(spostato.dati), ["Lento", "Panca", "Croci"]);
  const annullato = annullaModifica(spostato.dati, spostato.voce, { quando: "2026-12-11T10:01:00.000Z", uid: "u1" });
  assert.equal(annullato.ok, true);
  assert.deepEqual(nomi(annullato.dati), ["Panca", "Croci", "Lento"], "l'Annulla non ha rimesso l'ordine di prima");
  assert.deepEqual(ordini(annullato.dati), [0, 1, 2]);
  assert.equal(annullato.voce.tipo, "annulla-modifica");
  assert.equal(annullato.voce.annullaDi, spostato.voce.idVoce);
  /* la voce di spostamento e' annullabile: la coda dell'Annulla la trova */
  const ultima = ultimaAnnullabile([{ id: spostato.voce.idVoce, dati: spostato.voce }]);
  assert.ok(ultima, "lo spostamento non entra nella coda dell'Annulla");
  assert.equal(ultima.tipo, "sposta-riga");
});

/* --- 231.7: dalla scheda al documento, con l'editor vero ----------------- */
test("231.7 l'editor scrive l'ordine nuovo nel documento e l'Annulla lo riporta indietro", async () => {
  const partenza = documento([ESE("e1", "Panca"), ESE("e2", "Croci")]);
  const f = fintoDb({ schede: { doc1: partenza }, registro: {} });
  const editor = creaEditorSchede({ db: f.db, uid: "u1", documenti: [{ id: "doc1", dati: partenza }], orologio: orologio() });

  const esito = await editor.modifica({ idScheda: "sh-A", idEsercizio: "e1", campo: "sposta-riga", verso: 1 });
  assert.equal(esito.ok, true, "lo spostamento e' stato rifiutato: " + esito.motivo);
  const dopo = await leggiSchedaB(f.db, "u1", "doc1");
  assert.deepEqual(nomi(dopo.dati), ["Croci", "Panca"], "il documento salvato non porta la fila nuova");
  assert.deepEqual(ordini(dopo.dati), [0, 1], "order non e' quello nuovo");
  assert.equal(Object.keys(f.sotto.registro).length, 1, "deve restare una voce di registro sola");

  const annulla = await editor.annulla();
  assert.equal(annulla.ok, true, "l'Annulla e' stato rifiutato: " + annulla.motivo);
  const tornato = await leggiSchedaB(f.db, "u1", "doc1");
  assert.deepEqual(nomi(tornato.dati), ["Panca", "Croci"], "l'Annulla non ha rimesso l'ordine di prima");
  assert.deepEqual(ordini(tornato.dati), [0, 1]);
  assert.equal(Object.keys(f.sotto.registro).length, 2, "l'Annulla aggiunge una voce, non cancella quella vecchia");
});

test("231.8 una giornata sola non tocca le altre schede", async () => {
  const A = documento([ESE("e1", "Panca"), ESE("e2", "Croci")]);
  const B = Object.assign({}, documento([ESE("e9", "Squat"), ESE("e8", "Leg curl")]), { sheet: { id: "sh-B", code: "B", name: "Gambe", exercises: [ESE("e9", "Squat"), ESE("e8", "Leg curl")].map((e, i) => Object.assign({}, e, { order: i })) } });
  const f = fintoDb({ schede: { doc1: A, doc2: B }, registro: {} });
  const editor = creaEditorSchede({
    db: f.db, uid: "u1", documenti: [{ id: "doc1", dati: A }, { id: "doc2", dati: B }], orologio: orologio()
  });
  const esito = await editor.modifica({ idScheda: "sh-A", idEsercizio: "e2", campo: "sposta-riga", verso: -1 });
  assert.equal(esito.ok, true);
  const dopoB = await leggiSchedaB(f.db, "u1", "doc2");
  assert.deepEqual(nomi(dopoB.dati), ["Squat", "Leg curl"], "la giornata B e' stata toccata");
  assert.deepEqual(ordini(dopoB.dati), [0, 1], "l'ordine della giornata B e' cambiato");
  assert.equal(versioneDi(dopoB.dati), 1, "la giornata B ha preso una versione nuova senza essere toccata");
});

test("231.9 lo spostamento fa rileggere e ridisegnare la pagina", () => {
  assert.equal(chiedeRilettura({ campo: "sposta-riga" }), true);
});

/* --- 231.10: la pagina viva --------------------------------------------- */
const META = {
  id: "prg-231v", name: "Prova trascinamento", status: "active", phase: "Bulk",
  startDate: "2026-10-05", durationWeeks: 8, daysPerWeek: 4, description: "", message: "",
  rotation: ["A"], createdAt: "2026-09-28T09:00:00.000Z", updatedAt: "2026-11-02T18:12:00.000Z"
};
const ID_A = "program-v2-sheet-prg-231v__sh-A";
const schedaDoc = (esercizi) => ({
  id: ID_A,
  dati: {
    programId: "prg-231v", sheetId: "sh-A", kind: "sheet", versione: 1,
    sheet: {
      id: "sh-A", code: "A", name: "Dorsali", updatedAt: "2026-11-02T18:12:00.000Z",
      exercises: esercizi.map((e, i) => Object.assign({}, e, { order: i }))
    }
  }
});
const DATI = {
  radice: { quando: "2026-11-05T09:00:00.000Z", fonte: "prova 231" },
  programmi: [{ id: "program-v2-meta-prg-231v", dati: { programMeta: META } }],
  schede: [schedaDoc([ESE("ex-1", "Trazioni assistite"), ESE("ex-2", "Lat machine"), ESE("ex-3", "Rematore bilanciere")])],
  sedute: [{ id: "sed-1", dati: { session: { id: "sed-1", dateInput: "2026-10-26", sessionCode: "A", exercises: [{ name: "Lat machine", kg: 40 }] } } }],
  esclusioni: [], registro: [], scheletri: []
};
const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const muto = new VirtualConsole();
muto.on("jsdomError", () => {});
const dom = new JSDOM(html, { runScripts: "outside-only", virtualConsole: muto });
const doc = dom.window.document;
const zona = creaZonaBFinta({ dati: DATI, latenzeLettura: [30, 20], latenzaScrittura: 5 });
dom.window.BD_B = { nomeAppAuth: "B", prefissoChiavi: "bd-b.v1.", firebase: { projectId: "prova", apiKey: "prova", appId: "prova:prova" } };
dom.window.firebase = creaSdkFinto(zona, { uid: "alice-prova" });
globalThis.window = dom.window;
globalThis.document = doc;
await import("../desktop/app-v31.js");

const tabella = () => doc.querySelectorAll("#programma-attivo .p8-tab")[0] || null;
const righe = () => Array.from(tabella().querySelectorAll("tbody tr.p8-r[data-js]")).filter((tr) => !tr.classList.contains("p8-tec"));
const schedaA = () => zona.datiDi("schede", ID_A);
const viveA = () => (schedaA().sheet.exercises || []).filter((e) => e && !e.deletedAt && !String(e.padreId || ""));
async function coda() {
  let quieto = 0;
  await attendiFinche(() => {
    if (zona.inVolo() === 0) quieto += 1; else quieto = 0;
    return quieto >= 30;
  }, 20000, "la coda delle scritture non si e' svuotata");
}

test("231.10 la riga ha la maniglia e le frecce, e la freccia scrive davvero l'ordine nuovo", async () => {
  await attendiFinche(() => tabella() && righe().length === 3, 20000, "la scheda A non si e' disegnata a tre righe");
  await coda();

  const prima = righe()[0];
  assert.ok(prima.querySelector(".p8-grip"), "la riga non ha la maniglia del trascinamento");
  const su = prima.querySelector('button[data-ord="su"]');
  const giu = prima.querySelector('button[data-ord="giu"]');
  assert.ok(su && giu, "la riga non ha le due frecce dell'ordine");
  assert.equal(su.disabled, true, "sulla prima riga la freccia su deve essere spenta");
  assert.equal(giu.disabled, false, "sulla prima riga la freccia giu' deve essere viva");
  assert.equal(righe()[2].querySelector('button[data-ord="giu"]').disabled, true, "sull'ultima riga la freccia giu' deve essere spenta");

  assert.equal(viveA()[0].name, "Trazioni assistite");
  giu.click();
  await attendiFinche(() => String((viveA()[0] || {}).name || "") === "Lat machine", 15000,
    "il documento non porta la fila nuova: la prima riga e' ancora " + (viveA()[0] || {}).name);
  assert.deepEqual(viveA().map((e) => e.name), ["Lat machine", "Trazioni assistite", "Rematore bilanciere"]);
  assert.deepEqual(viveA().map((e) => e.order), [0, 1, 2], "order non e' in fila");
  assert.equal(viveA().find((e) => e.name === "Lat machine").prescription.rest, "1'", "lo spostamento ha toccato i dati dell'esercizio");
  await attendiFinche(() => /Lat machine/.test(String(righe()[0].textContent || "")), 15000, "la tabella non mostra la riga nuova in cima");
  await coda();
});

test("231.11 il trascinamento parte solo dalla maniglia e non e' un gesto per il dito", async () => {
  /* Correzione di Alice (11/12/2026): la scheda si modifica SOLO dal PC.
   * Niente codice per il dito nella pagina: il trascinamento e' quello HTML5
   * del mouse, e parte solo dalla maniglia. */
  const sorgente = readFileSync(join(radice, "comune", "vista-programma.js"), "utf8");
  assert.equal(/pointerdown|pointermove|pointerType|touch-action|pressione prolungata/.test(sorgente), false,
    "in vista-programma.js e' tornato un gesto per il dito: la scheda si modifica solo dal PC");
  assert.ok(sorgente.indexOf('"dragstart"') !== -1, "il trascinamento HTML5 non e' agganciato");

  await attendiFinche(() => tabella() && righe().length === 3, 20000, "la scheda A non si e' disegnata a tre righe");
  const prima = righe()[0];
  assert.notEqual(prima.getAttribute("draggable"), "true",
    "la riga non deve nascere trascinabile: si trascina solo dalla maniglia, o il testo nelle celle non si sceglie piu'");

  const senzaManiglia = new dom.window.Event("dragstart", { bubbles: true, cancelable: true });
  prima.dispatchEvent(senzaManiglia);
  assert.equal(senzaManiglia.defaultPrevented, true, "senza la maniglia il trascinamento deve essere fermato");
  assert.equal(prima.classList.contains("p8-trascina"), false, "la riga si e' messa in trasporto senza la maniglia");

  prima.querySelector(".p8-grip").dispatchEvent(new dom.window.Event("mousedown", { bubbles: true }));
  assert.equal(prima.getAttribute("draggable"), "true", "con la maniglia premuta la riga deve diventare trascinabile");
  const dallaManiglia = new dom.window.Event("dragstart", { bubbles: true, cancelable: true });
  prima.dispatchEvent(dallaManiglia);
  assert.equal(dallaManiglia.defaultPrevented, false, "dalla maniglia il trascinamento deve partire");
  assert.equal(prima.classList.contains("p8-trascina"), true, "la riga non si e' messa in trasporto");
  assert.ok(tabella().querySelector("tr.p8-segno"), "manca la riga segno che mostra dove finira'");

  prima.dispatchEvent(new dom.window.Event("dragend", { bubbles: true }));
  assert.equal(tabella().querySelector("tr.p8-segno"), null, "la riga segno resta in pagina dopo la fine del trascinamento");
  assert.equal(prima.classList.contains("p8-trascina"), false, "la riga resta in trasporto dopo la fine");
  assert.notEqual(prima.getAttribute("draggable"), "true", "dopo il trascinamento la riga deve tornare non trascinabile");
});
