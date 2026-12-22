import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pubblicaSettimana, verificaDocumentoCloud, canonicoSettimaneFatte } from "../desktop/prescrivi-telefono.js";
import { creaPubblicatore } from "../desktop/pubblica-auto.js";
import { settimanePerScheda, diagnosticaProgresso } from "../comune/numeri-telefono.js";
import { profiloProgramma } from "../comune/programma.js";
import { programmiDaDocumenti } from "../comune/lettura-b.js";
import { leggiDocumento } from "../mobile/prescrizione.js";

const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const GOOGLE = "google-uid-lungo-1234567890";
const CODICE = "vecchio-uid-lungo-0987654321";
const sedute = [
  { id: "a-2026-12-17-C", date: "17/12/2026", sessionCode: "C", week: "1", phase: "volume", programId: "program-a", status: "completed", source: "A-import" },
  { id: "a-2026-12-14-A", date: "14/12/2026", sessionCode: "A", week: "1", phase: "volume", programId: "program-a", status: "completed", source: "A-import" },
  { id: "a-2026-12-15-B", date: "15/12/2026", sessionCode: "B", week: "1", phase: "volume", programId: "program-a", status: "completed", source: "A-import" }
];
const programma = { nome: "Blocco volume dicembre-febbraio", id: "prg-b", aliasId: [], fase: "Bulk", inizio: "2026-12-14" };
const dati = { scheda: "D", settimana: 1, settimane: 8, esercizi: [{ nome: "Esercizio" }], schede: { D: { esercizi: [{ nome: "Esercizio" }] } }, programma, sedute, messaggioAtleta: "" };

function fakeDb({ mismatchCodice = false } = {}) {
  const docs = new Map();
  const writes = [];
  return {
    docs, writes,
    collection() {
      return { doc(id) {
        return {
          async set(doc) {
            writes.push(id);
            const copia = JSON.parse(JSON.stringify(doc));
            // Firestore maps are unordered: return keys alphabetically.
            const fatte = copia.numeri.allenamento.settimaneFatte;
            copia.numeri.allenamento.settimaneFatte = Object.fromEntries(Object.entries(fatte).sort(([a],[b])=>a.localeCompare(b)));
            if (mismatchCodice && id === CODICE) copia.numeri.allenamento.settimaneFatte = {};
            docs.set(id, copia);
          },
          async get() { return { exists: docs.has(id), data: () => docs.get(id) }; }
        };
      }};
    }
  };
}
function fakeSdk(db) {
  const app = { name: "B", firestore: () => db, auth: () => ({ currentUser: { uid: GOOGLE, isAnonymous: false } }) };
  return { apps: [app], app: () => app, firestore: { FieldValue: { serverTimestamp: () => new Date("2026-12-18T13:01:00Z") } } };
}

test("269.1 verifica canonica: ordine chiavi Firestore non è mismatch", () => {
  assert.deepEqual(canonicoSettimaneFatte({ C:[1], A:[1], B:[1] }), { A:[1], B:[1], C:[1] });
  assert.equal(verificaDocumentoCloud(
    { scheda:"D", numeri:{allenamento:{settimaneFatte:{A:[1],B:[1],C:[1]}}}, diagnostica:{buildPc:"b2.12"} },
    { scheda:"D", numeri:{allenamento:{settimaneFatte:{C:[1],A:[1],B:[1]}}}, diagnostica:{buildPc:"b2.12"} }
  ).ok, true);
});

test("269.2 Google scritto anche se vecchio codice non verifica", async () => {
  const db = fakeDb({ mismatchCodice: true });
  const esito = await pubblicaSettimana({ sdk: fakeSdk(db), db, codice: CODICE, uid: GOOGLE, dati, build: "b2.53-passo122b-fix-etichette-anagrafica-20261222", adesso: new Date("2026-12-18T13:01:00Z") });
  assert.equal(esito.ok, true);
  assert.deepEqual(db.writes, [GOOGLE, CODICE]);
  assert.deepEqual(esito.esitiDestinazioni.map(x=>[x.tipo,x.ok]), [["google",true],["codice",false]]);
  assert.deepEqual(esito.diagnostica.settimaneFatte, { A:[1], B:[1], C:[1] });
  assert.equal(db.docs.get(GOOGLE).diagnostica.buildPc, "b2.53-passo122b-fix-etichette-anagrafica-20261222");
});

test("269.3 autopubblicazione passa sdk/finestra/build alla scrittura", async () => {
  let viste = [];
  const sdk = { apps: [] };
  const pubb = creaPubblicatore({
    sdk, finestra: { firebase: sdk, BD_B: { build: "b2.53-passo122b-fix-etichette-anagrafica-20261222" } },
    codice: () => CODICE, dati: () => dati, sessione: () => ({ stato: "utente", uid: GOOGLE }),
    controlloPeriodico: 0, memoria: null,
    pubblica: async (o) => { viste.push(o); return o.soloNumeri ? { ok:true, numeri:{}, contenuto:{scheda:"D"} } : { ok:true, esitiDestinazioni:[{tipo:"google",ok:true}], diagnostica:{buildPc:"b2.53-passo122b-fix-etichette-anagrafica-20261222", settimaneFatte:{A:[1],B:[1],C:[1]}} }; }
  });
  const stato = await pubb.lavora("test");
  assert.equal(stato.esito, "ok");
  assert.equal(viste.length, 2);
  assert.ok(viste.every(o => o.sdk === sdk && o.build === "b2.53-passo122b-fix-etichette-anagrafica-20261222"));
  assert.match(stato.dettagli, /verificato: google/);
  assert.match(stato.dettagli, /A S1 · B S1 · C S1/);
  pubb.spegni();
});

test("269.4 progresso A/B/C e diagnostica motivi", () => {
  const opzioni = { programmaId:"prg-b", nome:programma.nome, fase:"Bulk", inizio:"2026-12-14", settimane:8, oggi:"2026-12-18" };
  assert.deepEqual({ ...settimanePerScheda(sedute, 8, opzioni) }, { A:[1], B:[1], C:[1] });
  assert.equal(diagnosticaProgresso(sedute, opzioni).motivo, "progresso riconosciuto");
  assert.equal(diagnosticaProgresso(sedute, { ...opzioni, inizio:"[object Object]" }).motivo, "inizio programma mancante o non leggibile");
});

test("269.5 meta vuoti non cancellano inizio/fase; Timestamp normalizzato", () => {
  const p = programmiDaDocumenti([{ id:"program-v2-meta-prg-b", dati:{ programId:"prg-b", startDate:"2026-12-14", phase:"Bulk", programMeta:{ id:"prg-b", name:programma.nome, status:"active", startDate:"", phase:"" } } }]).programmi[0];
  assert.equal(profiloProgramma(p).inizio, "2026-12-14");
  assert.equal(profiloProgramma(p).fase, "Bulk");
  assert.equal(profiloProgramma({ id:"prg-b", name:programma.nome, startDate:{ seconds: Date.parse("2026-12-14T12:00:00Z")/1000 } }).inizio, "2026-12-14");
});

test("269.6 telefono sceglie pubblicazione più nuova/completa", async () => {
  const docs = {
    [GOOGLE]: { scheda:"D", aggiornato:"2026-12-18T13:01:00Z", numeri:{allenamento:{settimaneFatte:{A:[1],B:[1],C:[1]}}} },
    [GOOGLE.slice(0,8)]: { scheda:"D", aggiornato:"2026-12-18T12:00:00Z", numeri:{allenamento:{settimaneFatte:{}}} }
  };
  const db = { collection: () => ({ doc: (id) => ({ get: async () => ({ exists: !!docs[id], data: () => docs[id] }) }) }) };
  const esito = await leggiDocumento({ db, uid: GOOGLE, codice: GOOGLE });
  assert.equal(esito.fonte, "lungo");
  assert.deepEqual(esito.dati.numeri.allenamento.settimaneFatte, { A:[1], B:[1], C:[1] });
});

test("269.7 diagnostica visibile e build v214 senza apkUrl inventato", () => {
  assert.match(leggi("mobile/telefono.js"), /data-diagnostica-sync/);
  assert.match(leggi("mobile/telefono.js"), /Build telefono/);
  assert.match(leggi("desktop/diagnostica-schede.js"), /Destinazioni verificate/);
  assert.match(leggi("app-config-b.js"), /b2.53-passo122b-fix-etichette-anagrafica-20261222/);
  const v = JSON.parse(leggi("versione-android.json"));
  assert.equal(v.versionCode, 237);
  assert.equal(v.apkUrl,"https://github.com/AliceCheon/Coaching-App-B/releases/download/v2.37/barbell-diva-2.37-v237.apk");
  assert.match(leggi("mobile/sync.js"), /primoStatoAuth/);
  assert.match(leggi("desktop/prescrivi-telefono.js"), /pubblica: \(opzioni\) => pubblicaSettimana/);
});
