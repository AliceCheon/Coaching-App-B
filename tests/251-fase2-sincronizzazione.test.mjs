/* tests/251-fase2-sincronizzazione.test.mjs — Fase 2: sincronizzazione onesta.
 *
 * Tre bug veri corretti:
 *   1. l'impronta della pubblicazione automatica guardava solo i numeri:
 *      una scheda cambiata con numeri uguali non partiva, e la card PC
 *      diceva comunque «aggiornato»;
 *   2. con merge:true una scheda tolta restava nel documento pubblicato
 *      e il telefono continuava a vederla;
 *   3. sul telefono la pillola «Tutto aggiornato» era testo fisso e la
 *      lettura delle schede era una sola e definitiva: se il PC non
 *      aveva ancora pubblicato, i tasti restavano spenti tutta la sessione.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { creaPubblicatore, rigaStato } from "../desktop/pubblica-auto.js";
import { pubblicaSettimana } from "../desktop/prescrivi-telefono.js";
import { caricaNumeri } from "../mobile/prescrizione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

test("251.1 scheda cambiata con numeri uguali: la pubblicazione automatica scrive di nuovo", async () => {
  let scheda = "A";
  const scritture = [];
  const numeri = { peso: { attuale: 60 } };
  const pubb = creaPubblicatore({
    pubblica: async (q) => {
      const contenuto = { numeri, scheda, settimana: 1, esercizi: [{ nome: "Panca" }], schede: {} };
      if (q.soloNumeri) return { ok: true, numeri, contenuto };
      scritture.push(contenuto.scheda);
      return { ok: true, numeri, contenuto };
    },
    pronto: () => ({ ok: true }),
    dati: () => ({ scheda, settimana: 1, esercizi: [{ nome: "Panca" }] }),
    codice: () => "ab12cd34",
    sessione: () => ({ stato: "utente", uid: "uid-pc" }),
    adesso: () => Date.now(),
    pianifica: () => 1,
    annulla: () => {}
  });
  await pubb.lavora("avvio");
  await pubb.lavora("evento");
  assert.deepEqual(scritture, ["A"], "contenuto identico: una scrittura sola");
  scheda = "B";
  const esito = await pubb.lavora("bd-settimana");
  assert.deepEqual(scritture, ["A", "B"], "scheda cambiata: deve riscrivere anche con numeri uguali");
  assert.equal(esito.esito, "ok");
  assert.match(rigaStato(esito), /^✓ Sincronizzato col telefono · oggi alle \d\d:\d\d$/);
});

test("251.2 senza scheda attiva i campi vecchi si azzerano nel documento pubblicato", async () => {
  const scritture = [];
  const db = {
    collection: () => ({
      doc: () => ({
        set: async (doc, opzioni) => { scritture.push({ doc, opzioni }); }
      })
    })
  };
  const sdk = { apps: [{ name: "B", firestore: () => db }] };
  const esito = await pubblicaSettimana({
    sdk, db, codice: "ab12cd34", uid: "uid-pc",
    dati: { scheda: "", esercizi: [] }
  });
  assert.equal(esito.ok, true);
  assert.equal(scritture.length, 1);
  assert.equal(scritture[0].doc.scheda, null, "la scheda vecchia non resta nel documento");
  assert.deepEqual(scritture[0].doc.esercizi, []);
  assert.deepEqual(scritture[0].doc.schede, {});
  assert.ok(scritture[0].doc.numeri, "i numeri si pubblicano lo stesso");
});

test("251.3 soloNumeri porta il contenuto completo da confrontare", async () => {
  const db = { collection: () => ({ doc: () => ({ set: async () => {} }) }) };
  const sdk = { apps: [{ name: "B", firestore: () => db }] };
  const esito = await pubblicaSettimana({
    sdk, db, codice: "ab12cd34", uid: "uid-pc", soloNumeri: true,
    dati: { scheda: "A", settimana: 2, esercizi: [{ nome: "Panca" }], schede: { A: { esercizi: [{ nome: "Panca" }] } } }
  });
  assert.equal(esito.ok, true);
  assert.equal(esito.contenuto.scheda, "A");
  assert.equal(esito.contenuto.settimana, 2);
  assert.equal(esito.contenuto.esercizi.length, 1);
  assert.ok(esito.contenuto.schede.A);
});

test("251.4 il telefono sa quando il PC ha pubblicato davvero", async () => {
  const quando = new Date("2026-12-16T15:30:00.000Z");
  const db = {
    collection: () => ({
      doc: () => ({
        get: async () => ({
          exists: true,
          data: () => ({ numeri: { aggiornato: "2026-12-16" }, aggiornato: { toDate: () => quando } })
        })
      })
    })
  };
  globalThis.window = { BD_SYNC: { collega: async () => ({ db, uid: "ab12cd34uidintero" }) } };
  try {
    const esito = await caricaNumeri({ finestra: globalThis.window });
    assert.equal(esito.stato, "letto");
    assert.equal(esito.pubblicatoIl, quando.toISOString());
  } finally {
    delete globalThis.window;
  }
});

test("251.5 niente «Tutto aggiornato» fisso e schede rilette a ogni ritorno su Workout", () => {
  const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  assert.ok(!codice.includes(">Tutto aggiornato<"), "la pillola non è più testo fisso");
  assert.ok(codice.includes("Non ancora collegato"), "senza pubblicazione lo stato lo dice");
  assert.ok(codice.includes("testoUltimaPubblicazione"), "l'ultima pubblicazione vera si mostra");
  assert.ok(!codice.includes("let schedeLette"), "niente lettura unica definitiva delle schede");
  assert.ok(!codice.includes("schedeArrivate"), "niente blocco alla prima lettura: si rilegge a ogni ritorno (255)");
  assert.ok(codice.includes("motivoSchede"), "il motivo vero si mostra sotto i tasti");
});
