/* Guardia 188 (29 novembre 2026) — la scheda che sta in due documenti.
 *
 * Alice, dal sito: «quando provo a salvare nelle note della scheda A esce:
 * scheda non riconosciuta in B · l'id sh-A compare su piu' documenti e non
 * scelgo a caso». E: «se faccio una modifica qualunque dentro la scheda mi
 * porta la pagina in alto e nella scheda A... nella A le modifiche non
 * avvengono». Le due cose sono la stessa: con due documenti sullo stesso id la
 * scrittura si fermava, e il ridisegno ripartiva sempre da «accendi(0)».
 *
 * Qui si tiene fermo che: (1) la mappa tiene i candidati, (2) la scrittura
 * sceglie il documento del programma aperto invece di rifiutare, (3) la
 * lettura sceglie lo STESSO documento, (4) senza programma aperto si sceglie
 * la versione più alta, (5) la scheda accesa si ricorda fra un ridisegno e
 * l'altro.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { mappaSchede } from "../comune/editor-schede-b.js";
import { pianiDalleSchede } from "../comune/piano-scheda.js";
import { renderProgramma } from "../comune/vista-programma.js";
import { JSDOM, VirtualConsole } from "jsdom";

const vc = new VirtualConsole();
vc.on("jsdomError", () => {});
const dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "outside-only", virtualConsole: vc });
const doc = dom.window.document;
globalThis.window = dom.window;
globalThis.document = doc;

const settimana = (n) => ({ week: n, sets: 4, reps: String(n + 7), rest: { seconds: 90 }, type: "normal", note: "", source: "manual" });
const otto = () => Array.from({ length: 8 }, (_, i) => settimana(i + 1));
const docScheda = (idDoc, programId, sheetId, versione, nota) => ({
  id: idDoc,
  dati: {
    programId: programId, sheetId: sheetId, kind: "sheet", versione: versione,
    nota: nota,
    sheet: { id: sheetId, code: sheetId.replace("sh-", ""), name: "Scheda", exercises: [{ id: "ex-1", name: "Lat machine", progression: { weeks: otto() } }] },
    sheet: { id: sheetId, code: sheetId.replace("sh-", ""), name: "Scheda", pianoScarico: { settimana: versione, volume: 10 }, exercises: [{ id: "ex-1", name: "Lat machine", progression: { weeks: otto() } }] }
  }
});

const DOPPIA = [
  docScheda("doc-vecchio", "prg-vecchio", "sh-A", 7, "la copia vecchia"),
  docScheda("doc-buono", "prg-1", "sh-A", 3, "quella che si modifica")
];

test("188.1 la mappa tiene i candidati di un id doppio", () => {
  const mappa = mappaSchede(DOPPIA);
  assert.equal(mappa.doppi["sh-A"], true, "l'id doppio deve restare segnato");
  assert.equal(mappa.perId["sh-A"], undefined, "senza contesto non si sceglie a caso");
  const candidati = (mappa.candidati["sh-A"] || []).map((c) => c.doc).sort();
  assert.deepEqual(candidati, ["doc-buono", "doc-vecchio"], "i due documenti devono restare in elenco");
});

test("188.2 la lettura sceglie il documento del programma aperto", () => {
  const piani = pianiDalleSchede(DOPPIA, { idProgramma: "prg-1" });
  assert.equal(piani["sh-A"].scarico.settimana, 3, "la pagina deve leggere il documento del programma aperto");
});

test("188.3 senza programma aperto vince la versione più alta (e lettura e scrittura sono d'accordo)", () => {
  const piani = pianiDalleSchede(DOPPIA);
  assert.equal(piani["sh-A"].scarico.settimana, 7, "la versione 7 è la più recente");
});

test("188.4 il ridisegno riparte dalla scheda accesa, non sempre dalla A", () => {
  const dentro = doc.createElement("div");
  doc.body.appendChild(dentro);
  const calcoli = {
    progressioni: { id: "prg-1", custom: [] },
    schede: [
      { codice: "A", idScheda: "sh-A", numeroEsercizi: 1, esercizi: [] },
      { codice: "B", idScheda: "sh-B", numeroEsercizi: 1, esercizi: [] },
      { codice: "C", idScheda: "sh-C", numeroEsercizi: 1, esercizi: [] }
    ]
  };
  renderProgramma(doc, dentro, { presente: true }, calcoli);
  const linguette = () => Array.from(dentro.querySelectorAll(".pr-ntab:not(.pr-ntab-extra)"));
  assert.equal(linguette().length, 3, "servono tre linguette");
  linguette()[2].dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.ok(linguette()[2].classList.contains("on"), "la C deve accendersi");

  /* Il ridisegno: stesso programma, contenitore svuotato, tutto ricostruito. */
  renderProgramma(doc, dentro, { presente: true }, calcoli);
  const dopo = linguette();
  assert.ok(dopo[2].classList.contains("on"), "dopo il ridisegno deve restare accesa la C, non la A");
  assert.equal(dopo[0].classList.contains("on"), false, "la A non deve riaccendersi da sola");
});

/* --- la scrittura: con due documenti sullo stesso id non si rifiuta più --- */
import { creaEditorSchede } from "../comune/editor-schede-b.js";
import { prescrizione } from "../comune/schede-v2.js";

function fintoDb(iniziale) {
  const sotto = {};
  Object.keys(iniziale || {}).forEach((k) => { sotto[k] = Object.assign({}, iniziale[k]); });
  const db = {
    collection(nome) {
      if (nome !== "bdB_atleti") throw new Error("letto fuori dalla zona B: " + nome);
      return {
        doc(uid) {
          return {
            async get() { return { exists: false, data: () => null }; },
            async set() {},
            collection(s) {
              const mappa = sotto[s] || (sotto[s] = {});
              return {
                doc(id) {
                  return {
                    async get() {
                      const d = mappa[id];
                      return d == null ? { exists: false, data: () => null } : { exists: true, data: () => d };
                    },
                    async set(v) { mappa[id] = v; }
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
  return { db: db, sotto: sotto };
}

function docScrivibile(idDoc, programId, versione) {
  return {
    id: idDoc,
    dati: {
      programId: programId, sheetId: "sh-A", kind: "sheet", versione: versione,
      sheet: { id: "sh-A", code: "A", exercises: [{ id: "ex-1", name: "Lat machine", progression: { weeks: otto() } }] }
    }
  };
}

function serieDi(dati) {
  return prescrizione(dati.sheet.exercises[0]).elencoSettimane[0].serie;
}

test("188.5 la modifica va sul documento del programma aperto, non si ferma", async () => {
  const vecchio = docScrivibile("doc-vecchio", "prg-vecchio", 7);
  const buono = docScrivibile("doc-buono", "prg-1", 3);
  const f = fintoDb({ schede: { "doc-vecchio": vecchio.dati, "doc-buono": buono.dati }, registro: {} });
  const editor = creaEditorSchede({
    db: f.db, uid: "u1", idProgramma: "prg-1",
    documenti: [{ id: "doc-vecchio", dati: vecchio.dati }, { id: "doc-buono", dati: buono.dati }],
    orologio: (n) => new Date(Date.UTC(2026, 10, 29, 1, 0, n || 0)).toISOString()
  });
  const esito = await editor.modifica({
    idScheda: "sh-A", codice: "A", idEsercizio: "ex-1", esercizio: "Lat machine",
    campo: "serie", settimana: 1, valore: "6"
  });
  assert.equal(esito.ok, true, esito.motivo || "");
  assert.equal(serieDi(f.sotto.schede["doc-buono"]), "6", "deve scrivere sul documento del programma aperto");
  assert.equal(serieDi(f.sotto.schede["doc-vecchio"]), "4", "la copia vecchia non si tocca");
  assert.match(String(editor.avvisoSchedaDoppia() || ""), /due documenti/, "la riga di stato deve dirlo");
});

test("188.6 la nota della scheda si salva anche con l'id doppio", async () => {
  const vecchio = docScrivibile("doc-vecchio", "prg-vecchio", 7);
  const buono = docScrivibile("doc-buono", "prg-1", 3);
  const f = fintoDb({ schede: { "doc-vecchio": vecchio.dati, "doc-buono": buono.dati }, registro: {} });
  const editor = creaEditorSchede({
    db: f.db, uid: "u1", idProgramma: "prg-1",
    documenti: [{ id: "doc-vecchio", dati: vecchio.dati }, { id: "doc-buono", dati: buono.dati }],
    orologio: (n) => new Date(Date.UTC(2026, 10, 29, 1, 0, n || 0)).toISOString()
  });
  const esito = await editor.notaScheda({ idScheda: "sh-A", valore: "nota atleta scritta oggi" });
  assert.equal(esito.ok, true, esito.motivo || "");
  assert.match(JSON.stringify(f.sotto.schede["doc-buono"]), /nota atleta scritta oggi/);
});
