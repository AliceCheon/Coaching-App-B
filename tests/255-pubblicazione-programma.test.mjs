/* tests/255 — pubblicazione programma e stati telefono onesti.
 * Caso Alice 2026-12-16: Altro diceva «Collegato al PC» con data 3 dicembre
 * e Workout mostrava il programma vecchio. Cause: ripiego sul vecchio
 * documento non dichiarato in pagina, letture bloccate alla prima della
 * sessione, nome del programma attivo mai pubblicato. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { documentoPrescrizione } from "../comune/prescrizione-giorno.js";
import { componiNumeri } from "../comune/numeri-telefono.js";
import { leggiDocumento, schedePubblicate } from "../mobile/prescrizione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const UID = "ab12cd34ef5678901234abcd";
const VECCHIO = "ab12cd34";

test("255.1 il documento pubblicato porta il programma attivo, riscritto anche null", () => {
  const doc = documentoPrescrizione({
    scheda: "A", settimana: 1, esercizi: [{ nome: "Panca" }],
    programma: { nome: "Blocco volume dicembre-febbraio", id: "prog-2" }
  });
  assert.deepEqual(doc.programma, { nome: "Blocco volume dicembre-febbraio", id: "prog-2" });
  const senza = documentoPrescrizione({ scheda: "A", settimana: 1, esercizi: [] });
  assert.equal(senza.programma, null, "null esplicito: il merge non lascia il nome vecchio");
});

test("255.2 i numeri portano il programma attivo", () => {
  const n = componiNumeri({
    oggi: new Date("2026-12-16T17:00:00"), aggiornato: new Date("2026-12-16T17:00:00"),
    scheda: "A", settimana: 1, settimane: 8,
    programma: { nome: "Blocco volume dicembre-febbraio", id: "prog-2" }
  });
  assert.equal(n.allenamento.programma.nome, "Blocco volume dicembre-febbraio");
});

function dbDocumenti(documenti) {
  return {
    collection: () => ({
      doc: (id) => ({
        get: async () => {
          const dati = documenti[id] || null;
          return { exists: !!dati, data: () => dati };
        }
      })
    })
  };
}

test("255.3 senza documento lungo si ripiega sul vecchio, dichiarato in fonte", async () => {
  const db = dbDocumenti({
    [VECCHIO]: { scheda: "C", settimana: 2, esercizi: [{ nome: "Leg Press" }],
      schede: { C: { esercizi: [{ nome: "Leg Press" }] } },
      aggiornato: new Date("2026-12-03T10:00:00") }
  });
  const esito = await leggiDocumento({ db, codice: UID, uid: UID });
  assert.equal(esito.stato, "letto");
  assert.equal(esito.fonte, "vecchio", "il ripiego si dichiara, non si nasconde");
  const schede = await schedePubblicate({ db, codice: UID, uid: UID, finestra: {} });
  assert.equal(schede.fonte, "vecchio");
  assert.match(schede.pubblicatoIl, /^2026-12-03/);
});

test("255.4 col documento lungo vince quello, con programma e data nuovi", async () => {
  const db = dbDocumenti({
    [VECCHIO]: { scheda: "C", settimana: 2, esercizi: [{ nome: "Vecchio" }],
      aggiornato: new Date("2026-12-03T10:00:00") },
    [UID]: { scheda: "A", settimana: 1, esercizi: [{ nome: "Panca" }],
      schede: { A: { esercizi: [{ nome: "Panca" }] } },
      programma: { nome: "Blocco volume dicembre-febbraio", id: "prog-2" },
      aggiornato: new Date("2026-12-16T17:20:00") }
  });
  const schede = await schedePubblicate({ db, codice: UID, uid: UID, finestra: {} });
  assert.equal(schede.fonte, "lungo");
  assert.equal(schede.programma.nome, "Blocco volume dicembre-febbraio");
  assert.match(schede.pubblicatoIl, /^2026-12-16/);
});

test("255.5 il telefono dichiara il ripiego e rilegge a ogni ritorno", () => {
  const tel = readFileSync(join(radice, "mobile/telefono.js"), "utf8");
  assert.match(tel, /fontePubblicazione === "vecchio"/, "Altro dichiara la vecchia pubblicazione");
  assert.match(tel, /vecchia pubblicazione col codice corto/);
  assert.doesNotMatch(tel, /schedeArrivate/, "niente blocco permanente alla prima lettura schede");
  assert.match(tel, /vista === "altro"\) caricaNumeri\(\)/, "Altro rilegge i numeri");
  assert.match(tel, /vista === "workout"\) \{ caricaSchede\(\); caricaNumeri\(\); provaMessaggioAtleta\(\); \}/);
  const app = readFileSync(join(radice, "desktop/app-v31.js"), "utf8");
  assert.match(app, /programma: \{ nome: rp\.profilo\.nome, id: rp\.profilo\.id \}/,
    "BD_SETTIMANA porta il programma attivo");
});
