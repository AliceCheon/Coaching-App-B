/* tests/256 — pubblicazione ferma all'11 dicembre.
 * Caso Alice 2026-12-16 sera: dopo il merge PR #7, ripubblicazione dal PC
 * e riapertura telefono, il telefono diceva ancora 11 dicembre, scheda A,
 * settimana 7. La logica di pubblicazione/lettura è corretta (255), ma la
 * build servita era rimasta b1.90 attraverso sette merge: gli script
 * portavano sempre lo stesso ?v= e gli import interni nessuna versione,
 * quindi browser e telefono potevano tenere in cache il codice vecchio
 * (senza avviso di vecchia pubblicazione e senza riletture nuove).
 * In più l'esito di «Ripubblica ora» non diceva documento, programma e
 * data riletti: impossibile distinguere la scrittura giusta da quella
 * sul documento sbagliato. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { pubblicaSettimana } from "../desktop/prescrivi-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");
const UID = "ab12cd34ef5678901234abcd";

test("256.1 la build è nuova e coerente in config e pagine", () => {
  const config = leggi("app-config-b.js");
  const build = (config.match(/build:\s*"([^"]+)"/) || [])[1];
  assert.ok(build, "build dichiarata in app-config-b.js");
  assert.notEqual(build, "b1.90-passo106-database",
    "la build non resta quella di sette merge fa: la cache deve accorgersi");
  for (const pagina of ["desktop/index.html", "mobile/index.html"]) {
    const html = leggi(pagina);
    const versioni = Array.from(html.matchAll(/\?v=([A-Za-z0-9._-]+)/g)).map((m) => m[1]);
    assert.ok(versioni.length > 0, pagina + " versiona gli script");
    assert.deepEqual(Array.from(new Set(versioni)), [build],
      pagina + " usa solo la build corrente, nessuna versione vecchia in cache");
  }
});

test("256.2 gli import della catena pubblicazione/lettura portano la build", () => {
  const build = (leggi("app-config-b.js").match(/build:\s*"([^"]+)"/) || [])[1];
  for (const modulo of ["desktop/prescrivi-telefono.js", "mobile/sync.js", "mobile/prescrizione.js"]) {
    const sorgente = leggi(modulo);
    const importRelativi = Array.from(sorgente.matchAll(/from\s+"(\.[^"]+)"|import\s+"(\.[^"]+)"/g))
      .map((m) => m[1] || m[2]);
    assert.ok(importRelativi.length > 0, modulo + " ha import relativi");
    for (const percorso of importRelativi) {
      assert.ok(percorso.endsWith("?v=" + build),
        modulo + " importa " + percorso + " con la build corrente, non dalla cache vecchia");
    }
  }
});

function fintoAmbiente() {
  const scritture = [];
  const db = {
    collection: () => ({
      doc: (id) => ({
        set: async (doc, opz) => { scritture.push({ id, doc, opz }); }
      })
    })
  };
  const sdk = {
    apps: [{ name: "B", firestore: () => db, auth: () => ({ currentUser: null }) }],
    firestore: { FieldValue: { serverTimestamp: () => new Date("2026-12-16T18:40:00") } }
  };
  return { db, sdk, scritture };
}

test("256.3 Ripubblica ora scrive davvero, anche a contenuto identico, sul documento lungo", async () => {
  const { db, sdk, scritture } = fintoAmbiente();
  const dati = {
    scheda: "A", settimana: 1, settimane: 8,
    esercizi: [{ nome: "Panca", distretto: "Petto", serie: "3", ripetizioni: "8" }],
    schede: { A: { esercizi: [{ nome: "Panca" }] } },
    programma: { nome: "Blocco volume dicembre-febbraio", id: "prog-2" }
  };
  const opz = { sdk, db, codice: UID, dati, uid: "uid-pc", adesso: new Date("2026-12-16T18:40:00") };
  const primo = await pubblicaSettimana(opz);
  const secondo = await pubblicaSettimana(opz);
  assert.equal(primo.ok, true);
  assert.equal(secondo.ok, true);
  assert.equal(scritture.length, 2, "nessun salto per contenuto identico nel tasto manuale");
  assert.equal(scritture[0].id, UID, "destinazione: documento col codice lungo");
  assert.equal(scritture[1].doc.programma.nome, "Blocco volume dicembre-febbraio");
  assert.equal(scritture[1].doc.settimana, 1);
});

test("256.4 senza BD_SETTIMANA la pubblicazione non esplode", async () => {
  const { db, sdk, scritture } = fintoAmbiente();
  const esito = await pubblicaSettimana({
    sdk, db, codice: UID, dati: null, uid: "uid-pc",
    adesso: new Date("2026-12-16T18:40:00")
  });
  assert.equal(esito.ok, true, "numeri soli, nessun TypeError su dati nulli");
  assert.equal(scritture.length, 1);
  assert.equal(scritture[0].doc.scheda, null);
});

test("256.5 l'esito di Ripubblica ora dichiara documento, programma e data riletti", () => {
  const sorgente = leggi("desktop/prescrivi-telefono.js");
  assert.match(sorgente, /documento col codice lungo/);
  assert.match(sorgente, /vecchio documento col codice corto/);
  assert.match(sorgente, /programma «" \+ prog/);
  assert.match(sorgente, /datiCloud\.settimana/);
});
