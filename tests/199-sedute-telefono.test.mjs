/* tests/199-sedute-telefono.test.mjs — passo 61: la seduta del telefono arriva al Logbook.
 *
 * Con un Firestore finto, nessuna rete e nessun dato vero:
 *   1. il documento ha la forma che il PC legge (session.exercises[].name +
 *      sets[].kg/reps, journal.nota, source "telefono") e l'id giorno-scheda;
 *   2. rifare la stessa seduta aggiorna la stessa riga (merge, stesso id);
 *   3. un errore di rete si vede, con il suo messaggio vero;
 *   4. il PC traduce il documento nella forma del Logbook e riempie BD_LB;
 *   5. doppio id: vince il PC e il doppione si conta e si dichiara;
 *   6. in comune/ e desktop/ non c'è nessuna scrittura Firestore.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  documento,
  idSeduta,
  sedutaDaDocumento,
  seduteDaDocumenti,
  testoStato,
  uidDaCodiceSedute,
  unisci
} from "../comune/seduta-telefono.js";
import { salva, statoCorrente, azzera, aggiungiEsercizio, aggiungiSerie, cambia, togliSerie, somma } from "../mobile/sedute.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

function firestoreFinto(opz) {
  const o = opz || {};
  const scritture = [];
  const db = {
    collection: (nome) => ({
      doc: (id) => ({
        collection: (sub) => ({
          doc: (id2) => ({
            set: (dati, opzioni) => {
              if (o.errore) return Promise.reject(new Error(o.errore));
              scritture.push({ collezione: nome, padre: id, sotto: sub, id: id2, dati, opzioni });
              return Promise.resolve();
            }
          })
        })
      })
    })
  };
  const auth = {
    currentUser: null,
    setPersistence: () => Promise.resolve(),
    signInAnonymously: () => Promise.resolve({ user: { uid: "ab12cd34ef5678901234" } })
  };
  const app = { name: "B", auth: () => auth, firestore: () => db };
  const sdk = { apps: [], initializeApp: () => app, firestore: { FieldValue: { serverTimestamp: () => "ORA-SERVER" } } };
  return { sdk, scritture };
}

const SERIE = [
  { nome: "Leg Press 45°", serie: [{ kg: 100, reps: 10 }, { kg: 100, reps: 8 }] },
  { nome: "Curl manubri", serie: [{ kg: 12.5, reps: 12 }] }
];

test("199.1 il documento ha la forma che il PC legge", () => {
  const d = documento({ giorno: "2026-12-01", scheda: "c", settimana: 2, esercizi: SERIE, nota: "buona energia" });
  assert.equal(d.session.id, "2026-12-01-C");
  assert.equal(d.session.dateInput, "2026-12-01");
  assert.equal(d.session.sessionCode, "C");
  assert.equal(d.session.week, 2);
  assert.equal(d.session.source, "telefono");
  assert.deepEqual(d.session.exercises[0], { name: "Leg Press 45°", sets: [{ kg: 100, reps: 10 }, { kg: 100, reps: 8 }] });
  assert.equal(d.session.journal.nota, "buona energia");
  assert.equal(d.serie, 3);
  assert.equal(idSeduta("2026-12-01", "C"), "2026-12-01-C", "stesso giorno e scheda: stesso documento");
});

test("199.2 la seduta scritta ha merge: true e un id stabile", async () => {
  const f = firestoreFinto();
  azzera("2026-12-01");
  const s = statoCorrente();
  s.scheda = "C";
  s.settimana = 2;
  aggiungiEsercizio("Leg Press 45°");
  aggiungiSerie(0);
  cambia(0, 0, "kg", 200);
  cambia(0, 0, "reps", 10);
  cambia(0, 1, "kg", 200);
  cambia(0, 1, "reps", 8);

  const c = { db: f.sdk.initializeApp().firestore(), uid: "ab12cd34ef5678901234" };
  const primo = await salva({ connessione: c, sdk: f.sdk });
  assert.equal(primo.ok, true);
  await salva({ connessione: c, sdk: f.sdk });
  assert.equal(f.scritture.length, 2);
  assert.equal(f.scritture[0].collezione, "seduteTelefono");
  assert.equal(f.scritture[0].padre, "ab12cd34ef5678901234");
  assert.equal(f.scritture[0].sotto, "sedute");
  assert.equal(f.scritture[0].id, f.scritture[1].id, "la seconda registrazione è la stessa seduta");
  assert.deepEqual(f.scritture[0].opzioni, { merge: true });
  assert.equal(f.scritture[0].dati.uid, "ab12cd34ef5678901234");
  assert.equal(f.scritture[0].dati.aggiornato, "ORA-SERVER");
  assert.deepEqual(f.scritture[0].dati.session.exercises[0].sets[0], { kg: 100, reps: 10 }, "il + ha portato 0 → 100 kg in passi da 0,5");
});

test("199.3 un errore di rete si vede, con il messaggio vero", async () => {
  const f = firestoreFinto({ errore: "permission-denied: regola mancante" });
  azzera("2026-12-01");
  aggiungiEsercizio("Squat");
  cambia(0, 0, "reps", 5);
  const c = { db: f.sdk.initializeApp().firestore(), uid: "ab12cd34ef5678901234" };
  const esito = await salva({ connessione: c, sdk: f.sdk });
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /permission-denied/);
  assert.equal(statoCorrente().esito, "errore", "niente finto successo");
});

test("199.4 senza serie il salvataggio si rifiuta invece di scrivere un vuoto", async () => {
  const f = firestoreFinto();
  azzera("2026-12-02");
  const esito = await salva({ connessione: { db: {}, uid: "x" }, sdk: f.sdk });
  assert.equal(esito.ok, false);
  assert.match(esito.motivo, /nessuna serie da salvare/);
  assert.equal(f.scritture.length, 0);
  assert.throws(() => documento({ giorno: "ieri", scheda: "A", esercizi: SERIE }), /giorno non valido/);
});

test("199.5 il PC traduce il documento nella forma del Logbook", () => {
  const d = documento({ giorno: "2026-12-01", scheda: "C", settimana: 3, esercizi: SERIE, nota: "ascolto il corpo" });
  const s = sedutaDaDocumento({ session: d.session });
  assert.equal(s.id, "2026-12-01-C");
  assert.equal(s.d, "01/12/2026", "la data che il Logbook stampa");
  assert.equal(s.sc, "C");
  assert.equal(s.w, 3);
  assert.equal(s.so, "telefono");
  assert.equal(s.tel, true);
  assert.deepEqual(s.ex[0], { n: "Leg Press 45°", cs: [[100, 10, null, null], [100, 8, null, null]], tel: true });
  assert.equal(s.jr.nt, "ascolto il corpo");
});

test("199.6 il PC legge, unisce e il doppio id si conta: vince quello del PC", async () => {
  const html = readFileSync(join(radice, "desktop", "index.html"), "utf8");
  const dom = new JSDOM(html, { url: "http://localhost/desktop/index.html", runScripts: "outside-only" });
  const d = documento({ giorno: "2026-12-01", scheda: "C", settimana: 2, esercizi: SERIE });
  const docs = [
    { id: "2026-12-01-C", dato: { session: d.session, uid: "ab12cd34ef5678901234" } },
    { id: "2026-11-28-A", dato: { session: documento({ giorno: "2026-11-28", scheda: "A", esercizi: [{ nome: "Panca", serie: [{ kg: 40, reps: 8 }] }] }).session, uid: "ab12cd34ef5678901234" } }
  ];
  const tel = seduteDaDocumenti(docs);
  assert.equal(tel.length, 2);
  assert.equal(tel[0].d, "01/12/2026", "ordinate dalla più recente");
  const pc = [{ id: "2026-12-01-C", d: "01/12/2026", sc: "C", ex: [] }];
  const esito = unisci(pc, tel);
  assert.equal(esito.dalTelefono, 1, "una sola entra: l'altra è il doppione");
  assert.equal(esito.doppioni, 1);
  assert.equal(esito.sedute.length, 2);
  assert.match(testoStato({ stato: "letto", dalTelefono: 1, doppioni: 1 }), /1 seduta dal telefono · 1 doppione ignorato \(vince quella del PC\)/);
  assert.match(testoStato({ stato: "vuoto" }), /Nessuna seduta dal telefono/);
  dom.window.close();
});

test("199.7 il codice corto si risolve, lo uid intero vale da sé", () => {
  assert.equal(uidDaCodiceSedute("ab12cd34", ["ab12cd34ef5678901234"]).uid, "ab12cd34ef5678901234");
  assert.equal(uidDaCodiceSedute("ab12cd34ef5678901234", []).uid, "ab12cd34ef5678901234", "lo uid intero non ha bisogno dei check-in");
  assert.equal(uidDaCodiceSedute("zz00yy11", ["ab12cd34ef5678901234"]).uid, null);
});

test("199.8 nessuna scrittura Firestore in comune/ o desktop/", () => {
  const vietati = [
    [/\.set\s*\(/, ".set("],
    [/\.update\s*\(/, ".update("],
    [/\bsetDoc\s*\(|\baddDoc\s*\(|\bupdateDoc\s*\(/, "setDoc/addDoc/updateDoc"],
    [/\bwriteBatch\s*\(|\brunTransaction\s*\(/, "batch o transazione"],
    [/\bserverTimestamp\b/, "serverTimestamp"]
  ];
  const violazioni = [];
  [join(radice, "comune"), join(radice, "desktop")].forEach((cartella) => {
    readdirSync(cartella)
      .filter((n) => /\.(js|mjs)$/.test(n) && n !== "scritture-b.js")
      .forEach((n) => {
        const testo = readFileSync(join(cartella, n), "utf8").split("classList.add(").join("");
        vietati.forEach(([re, nome]) => {
          if (re.test(testo)) violazioni.push(n + " → " + nome);
        });
      });
  });
  assert.deepEqual(violazioni, [], "il PC scrive: " + violazioni.join(", "));
  const sw = readFileSync(join(radice, "mobile", "sedute.js"), "utf8");
  assert.match(sw, /\.set\(\s*\{ session/, "la scrittura vive in mobile/sedute.js");
  assert.equal(somma(20, 0.5), 20.5);
  assert.equal(somma(0.1 + 0.2, 0), 0.3, "i decimali non fanno polvere");
});
