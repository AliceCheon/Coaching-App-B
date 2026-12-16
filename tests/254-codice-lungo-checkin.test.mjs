/* tests/254 — codice lungo e check-in separati per telefono.
 * Transizione graduale: vecchio codice 8 caratteri accettato, pubblicazione
 * solo sul documento lungo quando lo uid si risolve, lettura telefono con
 * ripiego dichiarato, check-in nuovo percorso con ripiego se le regole nuove
 * non sono ancora pubblicate, storico vecchio+nuovo unito senza perdite. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  codiceLungo, unisciDocumentiCheckin, validaCodiceTelefono
} from "../comune/checkin-telefono.js";
import { salvaCheckin, salvaDettagli } from "../mobile/sync.js";
import { leggiDocumento } from "../mobile/prescrizione.js";
import { leggiDalTelefono } from "../desktop/checkin-telefono-pc.js";
import { pubblicaSettimana } from "../desktop/prescrivi-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const UID = "ab12cd34ef5678901234abcd";
const VECCHIO = "ab12cd34";

test("254.1 validazione: vecchio 8 e lungo ok, codice a metà rifiutato", () => {
  assert.equal(validaCodiceTelefono(VECCHIO).tipo, "vecchio");
  assert.equal(validaCodiceTelefono(UID).tipo, "lungo");
  assert.equal(validaCodiceTelefono("ab12cd34ef56").ok, false, "12 caratteri: incompleto");
  assert.match(validaCodiceTelefono("ab12cd34ef56").motivo, /incompleto/);
  assert.equal(codiceLungo("  " + UID + " "), UID);
});

test("254.2 unione storico: nuovo vince sul giorno, vecchio altrui fuori", () => {
  const vecchi = [
    { id: "2026-12-15", dato: { data: "2026-12-15", uid: UID, energia: 2 } },
    { id: "2026-12-14", dato: { data: "2026-12-14", uid: UID, energia: 3 } },
    { id: "2026-12-13", dato: { data: "2026-12-13", uid: "altro-telefono", energia: 5 } }
  ];
  const nuovi = [{ id: "2026-12-15", dato: { data: "2026-12-15", uid: UID, energia: 4 } }];
  const uniti = unisciDocumentiCheckin(nuovi, vecchi, UID);
  assert.deepEqual(uniti.map((d) => d.id), ["2026-12-15", "2026-12-14"]);
  assert.equal(uniti[0].dato.energia, 4, "a parità di giorno vince il nuovo");
});

function dbScritture(opz) {
  const o = opz || {};
  const scritture = [];
  const db = {
    collection: (nome) => ({
      doc: (id) => ({
        collection: (sotto) => ({
          doc: (giorno) => ({
            set: async (dati, opzioni) => {
              if (o.negatoNuovo) throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
              scritture.push({ percorso: nome + "/" + id + "/" + sotto + "/" + giorno, dati, opzioni });
            }
          })
        }),
        set: async (dati, opzioni) => {
          scritture.push({ percorso: nome + "/" + id, dati, opzioni });
        }
      })
    })
  };
  return { db, scritture };
}

test("254.3 check-in nuovo percorso; regole vecchie: ripiego dichiarato", async () => {
  const a = dbScritture();
  const esito = await salvaCheckin({
    db: a.db, uid: UID, giorno: "2026-12-16", parziale: true, valori: { energia: 4 }
  });
  assert.equal(esito.percorso, "nuovo");
  assert.equal(a.scritture[0].percorso, "checkins/" + UID + "/giorni/2026-12-16");

  const b = dbScritture({ negatoNuovo: true });
  const ripiego = await salvaDettagli({
    db: b.db, uid: UID, giorno: "2026-12-16", dettagli: { oreSonno: 7.5 }
  });
  assert.equal(ripiego.percorso, "vecchio");
  assert.match(ripiego.avviso, /regole nuove non ancora pubblicate/);
  assert.equal(b.scritture[0].percorso, "checkins/2026-12-16", "il dato non si perde");
});

test("254.4 telefono legge prima il documento lungo, poi il vecchio dichiarato", async () => {
  const documenti = {};
  documenti[UID] = { numeri: { peso: 1 } };
  documenti[VECCHIO] = { numeri: { peso: 2 } };
  const db = {
    collection: () => ({
      doc: (id) => ({
        get: async () => ({ exists: !!documenti[id], data: () => documenti[id] || null })
      })
    })
  };
  const lungo = await leggiDocumento({ db, uid: UID });
  assert.equal(lungo.fonte, "lungo");
  assert.equal(lungo.dati.numeri.peso, 1);
  delete documenti[UID];
  const vecchio = await leggiDocumento({ db, uid: UID });
  assert.equal(vecchio.fonte, "vecchio", "ripiego temporaneo dichiarato");
  assert.equal(vecchio.dati.numeri.peso, 2);
});

function sdkPc(vecchi, nuovi, opz) {
  const o = opz || {};
  const query = (docs, negato) => ({
    orderBy: () => query(docs, negato),
    limit: () => query(docs, negato),
    get: async () => {
      if (negato) throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
      return { docs: docs.map((d) => ({ id: d.id, data: () => d.dato })) };
    }
  });
  const db = {
    collection: () => Object.assign(query(vecchi, o.negatoVecchi), {
      doc: () => ({ collection: () => query(nuovi, o.negatoNuovi) })
    })
  };
  return { apps: [{ name: "B", firestore: () => db }] };
}

const UTENTE_PC = { uid: "pc-utente", isAnonymous: false };

test("254.5 PC con vecchio codice: risolve uid e unisce vecchio+nuovo", async () => {
  const sdk = sdkPc(
    [{ id: "2026-12-15", dato: { data: "2026-12-15", uid: UID, energia: 2, sonno: 2 } }],
    [{ id: "2026-12-16", dato: { data: "2026-12-16", uid: UID, energia: 5, sonno: 4 } }]
  );
  const esito = await leggiDalTelefono({ sdk, utente: UTENTE_PC, codice: VECCHIO, sessioneDecisa: true });
  assert.equal(esito.stato, "letto");
  assert.equal(esito.uid, UID);
  assert.equal(esito.checkin.valori.energia, 5, "il check-in nuovo si legge");
  assert.equal(esito.elenco.length, 2, "lo storico vecchio resta");
});

test("254.6 PC con codice lungo senza storico vecchio: legge il nuovo", async () => {
  const sdk = sdkPc([], [{ id: "2026-12-16", dato: { data: "2026-12-16", uid: UID, energia: 3, sonno: 3 } }]);
  const esito = await leggiDalTelefono({ sdk, utente: UTENTE_PC, codice: UID, sessioneDecisa: true });
  assert.equal(esito.stato, "letto");
  assert.equal(esito.checkin.valori.energia, 3);
});

test("254.7 regole nuove non pubblicate: PC usa lo storico e lo dichiara", async () => {
  const sdk = sdkPc(
    [{ id: "2026-12-15", dato: { data: "2026-12-15", uid: UID, energia: 2, sonno: 2 } }],
    [],
    { negatoNuovi: true }
  );
  const esito = await leggiDalTelefono({ sdk, utente: UTENTE_PC, codice: VECCHIO, sessioneDecisa: true });
  assert.equal(esito.stato, "letto");
  assert.match(esito.avvisoRegole, /regole aggiornate/);
});

test("254.8 pubblicazione dal vecchio codice va solo sul documento lungo", async () => {
  const scritture = [];
  const db = {
    collection: (nome) => ({
      doc: (id) => ({
        collection: () => ({
          orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) }),
          limit: () => ({ get: async () => ({ docs: [] }) })
        }),
        set: async (doc) => { scritture.push({ percorso: nome + "/" + id, doc }); }
      }),
      orderBy: () => ({
        limit: () => ({
          get: async () => ({
            docs: [{ id: "2026-12-15", data: () => ({ data: "2026-12-15", uid: UID, energia: 3, sonno: 3 }) }]
          })
        })
      })
    })
  };
  const sdk = {
    apps: [{ name: "B", auth: () => ({ currentUser: UTENTE_PC }), firestore: () => db }],
    firestore: { FieldValue: { serverTimestamp: () => "ORA" } }
  };
  const esito = await pubblicaSettimana({
    sdk, db, codice: VECCHIO, uid: "pc-utente", dati: { scheda: "", esercizi: [] }
  });
  assert.equal(esito.ok, true);
  assert.equal(scritture.length, 1, "una sola pubblicazione, niente doppia");
  assert.equal(scritture[0].percorso, "prescrizioniTelefono/" + UID);
  assert.equal(esito.migrazione.daVecchioCodice, true);
});

test("254.9 regole e ordine di rilascio documentati, codice mai in chiaro nelle note PC", () => {
  const doc = readFileSync(join(radice, "docs", "codice-lungo-checkin.md"), "utf8");
  assert.match(doc, /checkins\/\{uid\}\/giorni|match \/checkins\/\{uid\}/);
  assert.match(doc, /Prima le regole/);
  assert.match(doc, /vecchio documento[\s\S]*cancellare/);
  const prescrivi = readFileSync(join(radice, "desktop", "prescrivi-telefono.js"), "utf8");
  assert.equal(/Scrivo " \+ COLLEZIONE/.test(prescrivi), false, "il codice non si scrive nelle note");
  const telefono = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");
  assert.match(telefono, /data-copia-codice>Copia codice/);
});
