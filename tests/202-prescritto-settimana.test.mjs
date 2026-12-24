/* tests/202-prescritto-settimana.test.mjs — passo 64.
 *
 * Il prescritto della settimana: dal PC al telefono, senza toccare la zona B.
 * Sette prove, con Firestore finto e un DOM minimo (nessuna rete, nessun dato
 * vero):
 *
 *   1. le righe della scheda prendono serie, ripetizioni e carico DALLA
 *      settimana scelta (S3 ≠ S1), con la forma concordata;
 *   2. la scheda scelta è quella dopo l'ultima seduta della rotazione;
 *   3. la pubblicazione scrive UNA volta, in `prescrizioniTelefono/{codice}`, e
 *      il documento ha i campi chiesti + la sentinella del server;
 *   4. codice o scheda mancanti: il tasto resta spento e dice perché, e non
 *      parte nessuna scrittura;
 *   5. il telefono legge: pillola «📋 scheda della settimana», «prescritto 3×8 ·
 *      60 kg», il fatto con il delta, e l'avviso di settimana diversa;
 *   6. senza prescritto: «nessuna scheda pubblicata: segna libero» (mai una
 *      scheda inventata);
 *   7. scansione: il modulo che scrive tocca solo `prescrizioniTelefono`, mai
 *      `bdB_atleti` o `barbellDivaAccounts`, e non fa accessi (`signIn*`,
 *      `signOut`, `setPersistence`, `initializeApp`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { confrontoSettimana, documentoPrescrizione, righePerSettimana, scegliScheda, testoPrescritto } from "../comune/prescrizione-giorno.js";
import { datiPronti, pubblicaSettimana } from "../desktop/prescrivi-telefono.js";
/* Passo 77: il tasto «Sulla scheda» è stato tolto su richiesta di Alice (sovrascriveva
 * quello che aveva scritto), quindi non c'è più niente da importare né da provare. */
import { fattoDaSchermo, htmlPrescrizione, leggiPrescrizione, testoFatto } from "../mobile/prescrizione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

/* --- scheda finta con due settimane diverse ------------------------------ */
function scheda(nome, codice, esercizi) {
  return { codice, nome, esercizi };
}
function esercizio(nome, serie, rip, kg, settimane, distretto, nota) {
  return {
    nome,
    distretto: distretto || "Petto",
    nota: nota || "",
    prescrizione: {
      serie,
      ripetizioni: rip,
      carico: kg,
      elencoSettimane: settimane || []
    }
  };
}

const SCHEDE = [
  scheda("Spinta", "A", [
    esercizio("Panca piana", "3", "8", "60", [null, { serie: "4", ripetizioni: "6", carico: "65" }], "Petto", "fermo al petto"),
    esercizio("Curl manubri", "2", "12", "12,5", [], "Bicipiti")
  ]),
  scheda("Tirata", "B", [esercizio("Lat machine", "3", "10", "45", [], "Dorsali")])
];

/* --- Firestore finto: registra percorso e dati di ogni scrittura ---------- */
function firebaseFinto(opz) {
  const o = opz || {};
  const scritture = [];
  const documento = { esiste: o.esiste !== false, dati: o.documento || null };
  const db = {
    collection: (nome) => ({
      doc: (id) => ({
        set: (dati, opzioni) => {
          scritture.push({ collezione: nome, id, dati, opzioni });
          return o.rifiuta ? Promise.reject(Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" })) : Promise.resolve();
        },
        get: () => Promise.resolve({
          exists: documento.esiste,
          data: () => documento.dati
        })
      })
    })
  };
  const app = { name: "B", firestore: () => db, auth: () => ({}) };
  const sdk = { apps: [app], firestore: { FieldValue: { serverTimestamp: () => "SENZA-ORA" } } };
  return { sdk, db, scritture };
}

test("202.01 le righe prendono i numeri della settimana scelta", () => {
  const prime = righePerSettimana(SCHEDE[0], 1);
  assert.equal(prime.length, 2);
  assert.deepEqual(prime[0], {
    nome: "Panca piana",
    distretto: "Petto",
    serie: "3",
    ripetizioni: "8",
    kg: "60",
    rec: "",
    recupero: "",
    tut: "",
    prep: "",
    note: "fermo al petto",
    ordine: 1
  });
  const terze = righePerSettimana(SCHEDE[0], 2);
  assert.equal(terze[0].serie, "4", "la settimana 2 riscrive le serie");
  assert.equal(terze[0].ripetizioni, "6");
  assert.equal(terze[0].kg, "65", "il carico della settimana vince");
  assert.equal(terze[1].kg, "12,5", "senza settimana propria resta il carico dell'esercizio");
  assert.equal(testoPrescritto(prime[0]), "3×8 · 60 kg");
  assert.equal(testoPrescritto({ serie: "3", ripetizioni: "8", kg: "" }), "3×8", "senza carico niente «0 kg»");
});

test("202.02 la scheda è quella dopo l'ultima seduta della rotazione", () => {
  const dopoA = scegliScheda(SCHEDE, [{ sessionCode: "A", programId: "prova", dateInput: "2026-12-14", status: "completed" }], { programmaId: "prova", inizio: "2026-12-14", settimane: 8, oggi: "2026-12-17" });
  assert.equal(dopoA.scheda.codice, "B");
  assert.match(dopoA.motivo, /dopo la scheda A/);
  const dopoB = scegliScheda(SCHEDE, [{ sessionCode: "B", programId: "prova", dateInput: "2026-12-15", status: "completed" }], { programmaId: "prova", inizio: "2026-12-14", settimane: 8, oggi: "2026-12-17" });
  assert.equal(dopoB.scheda.codice, "A", "dopo l'ultima si riparte dalla prima");
  const senzaSedute = scegliScheda(SCHEDE, []);
  assert.equal(senzaSedute.scheda.codice, "A");
  assert.equal(scegliScheda([], []), null);
});

test("202.03 la pubblicazione scrive una volta sola, in prescrizioniTelefono/{codice}", async () => {
  const { sdk, db, scritture } = firebaseFinto();
  const dati = { scheda: "A", settimana: 2, esercizi: righePerSettimana(SCHEDE[0], 2) };
  const esito = await pubblicaSettimana({ sdk, db, codice: "ab12cd34", dati, uid: "uid-pc" });
  assert.equal(esito.ok, true);
  assert.equal(scritture.length, 1, "una sola scrittura");
  assert.equal(scritture[0].collezione, "prescrizioniTelefono");
  assert.equal(scritture[0].id, "ab12cd34");
  assert.deepEqual(scritture[0].opzioni, { merge: true }, "ripubblicare corregge, non duplica");
  const scritto = scritture[0].dati;
  assert.equal(scritto.scheda, "A");
  assert.equal(scritto.settimana, 2);
  assert.equal(scritto.esercizi.length, 2);
  assert.equal(scritto.aggiornato, "SENZA-ORA", "l'ora la mette il server");
  assert.equal(scritto.uid, "uid-pc");
  assert.deepEqual(Object.keys(scritto.esercizi[0]).sort(), ["distretto", "kg", "nome", "note", "ordine", "prep", "rec", "recupero", "ripetizioni", "serie", "tut"]);
});

test("202.04 senza codice non si scrive; senza scheda si pubblicano solo i numeri", async () => {
  const { sdk, db, scritture } = firebaseFinto();
  assert.equal(datiPronti({ scheda: "A", esercizi: [{}] }, "").ok, false);
  assert.match(datiPronti({ scheda: "A", esercizi: [{}] }, "").motivo, /codice/);

  /* Passo 65b: senza una scheda attiva si scrive lo stesso, ma SOLO il campo
     numeri. Prima il tasto restava spento e la Dashboard del telefono restava
     d'esempio per un programma che comincia fra due settimane. */
  const senza = datiPronti({ scheda: "", esercizi: [] }, "ab12cd34");
  assert.equal(senza.ok, true);
  assert.equal(senza.senzaScheda, true);
  assert.match(senza.motivo, /solo i numeri/);

  const esito = await pubblicaSettimana({ sdk, db, codice: "ab12cd34", dati: { scheda: "", esercizi: [] } });
  assert.equal(esito.ok, true);
  assert.equal(scritture.length, 1);
  const scritto = scritture[0].dati;
  /* Fase 2: i campi si azzerano esplicitamente, così con merge:true una
   * scheda vecchia non resta nel documento a farsi vedere dal telefono. */
  assert.deepEqual(scritto.esercizi, [], "senza scheda l'elenco si azzera");
  assert.equal(scritto.scheda, null, "senza scheda il codice si azzera, niente codice finto");
  assert.ok(scritto.numeri && typeof scritto.numeri === "object", "i numeri ci sono lo stesso");

  /* Il codice, invece, resta obbligatorio: niente codice, niente scrittura. */
  const senzaCodice = await pubblicaSettimana({ sdk, db, codice: "", dati: { scheda: "A", esercizi: [{}] } });
  assert.equal(senzaCodice.ok, false);
  assert.equal(scritture.length, 1);
});

test("202.06 il telefono mostra prescritto e fatto, e la settimana diversa", async () => {
  const dati = { scheda: "A", settimana: 3, esercizi: righePerSettimana(SCHEDE[0], 1) };
  const { db } = firebaseFinto({ documento: dati });
  const letto = await leggiPrescrizione({ db, codice: "ab12cd34" });
  assert.equal(letto.stato, "letto");
  const html = htmlPrescrizione(letto, { settimana: 2 });
  assert.match(html, /📋 scheda della settimana/);
  assert.match(html, /prescritto 3×8 · 60 kg/);
  assert.match(html, /stai segnando la settimana 2, la scheda è la 3/);
  assert.match(html, /A · S3/);
  assert.ok(!/Sulla scheda/.test(html), "il tasto «Sulla scheda» è stato tolto (passo 77)");

  const dom = new JSDOM('<div class="setblk"><div class="sr"><span>S1</span><input data-ls="kg"><span>×</span><input data-ls="rip"></div></div>');
  const doc = dom.window.document;
  doc.querySelector('[data-ls="kg"]').value = "62,5";
  doc.querySelector('[data-ls="rip"]').value = "8";
  const fatto = fattoDaSchermo(doc);
  assert.equal(fatto.serie, 1);
  assert.equal(fatto.kg, 62.5);
  assert.equal(testoFatto(fatto, { kg: "60" }), "oggi 1×8 · 62,5 kg · +2,5");

  /* Il tasto «Sulla scheda» non esiste più: la Live parte già coi numeri della
   * scheda e quello che Alice scrive non deve essere sovrascritto da niente. */
  assert.ok(!/sulla-scheda|Sulla scheda/.test(htmlPrescrizione(letto)), "il tasto non c'è più");
});

test("202.06 senza prescritto il telefono dice che si segna libero", async () => {
  const { db } = firebaseFinto({ esiste: false });
  const letto = await leggiPrescrizione({ db, codice: "ab12cd34" });
  assert.equal(letto.stato, "vuoto");
  const html = htmlPrescrizione(letto, { settimana: 2 });
  assert.match(html, /nessuna scheda pubblicata: segna libero/);
  assert.equal(confrontoSettimana(3, 3).testo, "");
  assert.equal(confrontoSettimana(null, 2).testo, "", "senza settimana pubblicata non si accusa nessuno");
  assert.equal(documentoPrescrizione({}).settimana, 1, "una settimana c'è sempre, la prima");
});

test("202.07 sorgenti: si scrive solo nel posto dichiarato, e non si tocca l'accesso", () => {
  const senzaCommenti = (file) => readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
  const prescrivi = senzaCommenti(join(radice, "desktop", "prescrivi-telefono.js"));
  const telefono = senzaCommenti(join(radice, "mobile", "prescrizione.js"));

  for (const vietato of ["bdB_atleti", "barbellDivaAccounts", "checkins", "seduteTelefono"]) {
    assert.equal(prescrivi.includes(vietato), false, "prescrivi-telefono.js non deve toccare " + vietato);
  }
  assert.match(prescrivi, /COLLEZIONE/, "la collezione arriva da comune/prescrizione-giorno.js");
  for (const vietato of ["signIn", "signOut", "setPersistence", "initializeApp"]) {
    assert.equal(prescrivi.includes(vietato), false, vietato + " non deve stare nel modulo che scrive");
    assert.equal(telefono.includes(vietato), false, vietato + " non deve stare nella lettura del telefono");
  }
  /* il documento scritto ha la forma concordata */
  const forma = documentoPrescrizione({ scheda: "A", settimana: 2, esercizi: [], uid: "u" });
  assert.deepEqual(Object.keys(forma).sort(), ["esercizi", "messaggioAtleta", "programma", "scheda", "settimana", "uid"]);
});
