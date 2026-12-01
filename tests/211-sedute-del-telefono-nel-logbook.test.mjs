/* Passo 74 — il PC legge le sedute del telefono e le mette nel Logbook.
 *
 * Sette cose da provare, e sono queste:
 *  1. il biglietto sul telefono viene scritto col codice giusto (i primi 8
 *     caratteri dello uid) e in merge;
 *  2. la lettura trova il telefono dal codice e no se il codice non c'è;
 *  3. le sedute del telefono entrano nel Logbook con la fonte «telefono» e la
 *     pillola 📲;
 *  4. una seduta già in zona B (stessa data e scheda) non si duplica: vince B;
 *  5. un errore di lettura resta un avviso e il Logbook non cambia;
 *  6. la card dice quante sedute e la data dell'ultima;
 *  7. il modulo del PC non scrive niente (scansione).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import { scriviBiglietto } from "../mobile/sedute.js";
import {
  chiaveSeduta,
  conTelefono,
  dimentica,
  leggiSeduteTelefono,
  memorizza,
  normalizzaSeduta,
  pittaCard,
  pittaPillole,
  ripetiConTelefono,
  unisciConZonaB,
  vociLogbook
} from "../desktop/sedute-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const UID = "uid-prova-1234";

/* --- finte collezioni, fatte come le legge il modulo --------------------- */
function fintoDb(mappa) {
  const scritture = [];
  function raccolta(nome) {
    return {
      get: () => {
        const righe = mappa[nome];
        if (righe && righe.lancia) return Promise.reject(new Error(righe.lancia));
        const docs = (righe || []).map((r) => ({ id: r.id, data: () => r.dato }));
        return Promise.resolve({ docs: docs });
      },
      doc: (id) => ({
        set: (dato, opz) => {
          scritture.push({ percorso: nome + "/" + id, dato: dato, opz: opz });
          return Promise.resolve();
        },
        collection: (sotto) => raccolta(nome + "/" + id + "/" + sotto)
      })
    };
  }
  return { db: { collection: raccolta }, scritture };
}

function sedutaTelefono(extra) {
  return Object.assign({
    data: "2026-12-01",
    sessionCode: "C",
    week: 2,
    fonte: "telefono",
    ora: "18:20",
    uid: UID,
    exercises: [
      { name: "Panca piana", block: "top_set", sets: [{ set: 1, kg: 80, reps: 5 }, { set: 2, kg: 82.5, reps: 4 }] },
      { name: "Rematore", block: "back_off", sets: [{ set: 1, kg: 60, reps: 8 }] }
    ]
  }, extra || {});
}

test("211.01 il biglietto viene scritto col codice giusto e in merge", async () => {
  const f = fintoDb({ seduteTelefono: [] });
  const b = await scriviBiglietto({ db: f.db, uid: UID, sdk: null });
  assert.equal(f.scritture.length, 1, "una scrittura sola");
  assert.equal(f.scritture[0].percorso, "seduteTelefono/" + UID, "il biglietto sta nel documento del telefono");
  assert.equal(f.scritture[0].dato.codice, UID.slice(0, 8), "il codice sono i primi 8 caratteri dello uid");
  assert.equal(f.scritture[0].dato.uid, UID);
  assert.deepEqual(f.scritture[0].opz, { merge: true }, "merge: il biglietto non cancella il resto");
  assert.ok(b.aggiornato, "porta la data di aggiornamento");
});

test("211.02 la lettura trova il telefono dal codice, e niente se il codice non c'è", async () => {
  dimentica();
  const f = fintoDb({
    seduteTelefono: [{ id: UID, dato: { codice: UID.slice(0, 8), uid: UID } }],
    ["seduteTelefono/" + UID + "/sedute"]: [
      { id: "2026-12-01-C", dato: sedutaTelefono() }
    ]
  });
  const utente = { uid: "atleta", isAnonymous: false };
  const letto = await leggiSeduteTelefono({ db: f.db, sdk: null, utente: utente, codice: UID.slice(0, 8), sessioneDecisa: true, dbFinto: true });
  assert.equal(letto.stato, "letto", "con il codice giusto si legge: " + JSON.stringify(letto));
  assert.equal(letto.trovati, 1);
  assert.equal(letto.sedute[0].data, "2026-12-01");
  assert.equal(letto.sedute[0].sessionCode, "C");
  assert.equal(letto.sedute[0].week, 2);
  assert.equal(letto.sedute[0].fonte, "telefono");
  assert.equal(letto.sedute[0].exercises[0].sets[1].kg, 82.5);

  const sbagliato = await leggiSeduteTelefono({ db: f.db, sdk: null, utente: utente, codice: "zzzzzzzz", sessioneDecisa: true, dbFinto: true });
  assert.equal(sbagliato.stato, "nessun-telefono", "codice che non c'è: nessun telefono, non un errore");
  assert.equal(sbagliato.sedute, undefined);
});

test("211.03 le sedute del telefono entrano nel Logbook con la fonte e la pillola", () => {
  const tel = [normalizzaSeduta(sedutaTelefono(), "2026-12-01-C")];
  const voci = vociLogbook(tel);
  assert.equal(voci.voci.length, 1);
  const v = voci.voci[0];
  assert.equal(v.so, "telefono");
  assert.equal(v.d, "01/12/2026");
  assert.equal(v.sc, "C");
  assert.equal(v.w, 2);
  assert.equal(v.ex[0].n, "Panca piana");
  assert.deepEqual(v.ex[0].cs[0], [80, 5, null, null]);

  const unite = unisciConZonaB([{ id: "b1", d: "28/11/2026", sc: "A", ex: [], so: "App" }], tel);
  assert.equal(unite.sedute.length, 2);
  assert.equal(unite.aggiunte, 1);

  const dom = new JSDOM('<table><tbody><tr><td><button data-lb="tel-2026-12-01-C">01/12/2026</button></td></tr><tr><td><button data-lb="b1">28/11/2026</button></td></tr></tbody></table>');
  const esito = pittaPillole(dom.window.document, unite.sedute);
  assert.equal(esito.segnate, 1, "la pillola va solo sulla riga del telefono");
  const testo = dom.window.document.body.textContent;
  assert.ok(testo.indexOf("📲 telefono") >= 0, "la pillola dice 📲 telefono");
  assert.equal(dom.window.document.querySelectorAll(".lb-tel").length, 1, "una pillola sola, anche ripassando");
  pittaPillole(dom.window.document, unite.sedute);
  assert.equal(dom.window.document.querySelectorAll(".lb-tel").length, 1, "ripassare non aggiunge una seconda pillola");
});

test("211.04 una seduta già in zona B (stessa data e scheda) non si duplica: vince B", () => {
  const inB = { id: "1759", d: "01/12/2026", sc: "C", pn: "Forza", ex: [{ n: "Panca piana", np: "Panca piana", cs: [[80, 5, null, null]] }], so: "App" };
  const tel = [normalizzaSeduta(sedutaTelefono(), "2026-12-01-C")];
  assert.equal(chiaveSeduta(inB), "2026-12-01-C");
  const unite = unisciConZonaB([inB], tel);
  assert.equal(unite.sedute.length, 1, "una sola seduta");
  assert.equal(unite.sedute[0].so, "App", "resta quella della zona B");
  assert.equal(unite.doppioni, 1, "il doppione si conta");
  /* la stessa data ma un'altra scheda è un'altra seduta */
  const altro = unisciConZonaB([inB], [normalizzaSeduta(sedutaTelefono({ sessionCode: "B" }), "2026-12-01-B")]);
  assert.equal(altro.sedute.length, 2, "scheda diversa: due sedute");
  assert.equal(altro.doppioni, 0);
});

test("211.05 un errore di lettura resta un avviso e il Logbook non cambia", async () => {
  dimentica();
  const f = fintoDb({ seduteTelefono: { lancia: "permesso negato" } });
  const esito = await leggiSeduteTelefono({ db: f.db, sdk: null, utente: { uid: "atleta", isAnonymous: false }, codice: UID.slice(0, 8), sessioneDecisa: true });
  assert.equal(esito.stato, "errore");
  assert.match(esito.motivo, /permesso negato/);
  const unite = conTelefono([{ id: "b1", d: "28/11/2026", sc: "A", ex: [], so: "App" }]);
  assert.equal(unite.sedute.length, 1, "la zona B resta quella che era");
  assert.equal(unite.aggiunte, 0);

  /* e se il documento col codice c'è ma la sottoraccolta non si legge */
  const g = fintoDb({
    seduteTelefono: [{ id: UID, dato: { codice: UID.slice(0, 8), uid: UID } }],
    ["seduteTelefono/" + UID + "/sedute"]: { lancia: "rete giù" }
  });
  const rotto = await leggiSeduteTelefono({ db: g.db, sdk: null, utente: { uid: "atleta", isAnonymous: false }, codice: UID.slice(0, 8), sessioneDecisa: true });
  assert.equal(rotto.stato, "errore");
  assert.match(rotto.motivo, /rete giù/);
});

test("211.06 la card dice quante sedute e la data dell'ultima", () => {
  const dom = new JSDOM('<div class="st-card"><h3>Dati dal telefono</h3><p class="st-nota" id="st-telefono-nota">nota</p></div>');
  const doc = dom.window.document;
  memorizza({ stato: "letto", trovati: 2, sedute: [sedutaTelefono(), sedutaTelefono({ data: "2026-11-28", sessionCode: "A" })] });
  const p = pittaCard(doc, null);
  assert.equal(p.pittato, true);
  const n = doc.querySelector('[data-tel="sedute"] b').textContent;
  const u = doc.querySelector('[data-tel="ultima"] b').textContent;
  assert.equal(n, "2 sedute");
  assert.equal(u, "01/12/2026");
  /* e senza telefono lo dice, senza inventare numeri */
  memorizza({ stato: "nessun-telefono", motivo: "nessun telefono con questo codice" });
  pittaCard(doc, null);
  assert.equal(doc.querySelector('[data-tel="sedute"] b').textContent, "nessun telefono con questo codice");
  assert.equal(doc.querySelector('[data-tel="ultima"] b').textContent, "—");
});

test("211.07 il modulo del PC non scrive niente (scansione del sorgente)", () => {
  const codice = readFileSync(join(radice, "desktop", "sedute-telefono-pc.js"), "utf8");
  const vietati = [
    /\.set\s*\(/,
    /\.update\s*\(/,
    /\.delete\s*\(/,
    /\.add\s*\(/,
    /\b(setDoc|updateDoc|deleteDoc|addDoc)\s*\(/,
    /\b(writeBatch|runTransaction)\s*\(/,
    /\bonSnapshot\s*\(/,
    /\b(serverTimestamp|arrayUnion|arrayRemove|increment)\s*\(/,
    /signIn/,
    /signOut/,
    /initializeApp/,
    /setPersistence/
  ];
  vietati.forEach((r) => assert.ok(!r.test(codice), "il modulo del PC non deve contenere " + r));
  /* e non è fra le esenzioni di tests/02 */
  const guardia = readFileSync(join(radice, "tests", "02-sola-lettura-scansione.test.mjs"), "utf8");
  assert.ok(guardia.indexOf("sedute-telefono-pc.js") < 0, "nessuna esenzione nuova per il PC");
});
