/* tests/200-sessione-del-telefono.test.mjs — passo 62: leggere il telefono
 * senza mai toccare la sessione dell'utente.
 *
 * Con un Firebase finto, nessuna rete e nessun dato vero:
 *   1. se il PC ha già un utente si legge con quella sessione: la seconda
 *      istanza non nasce e nessun signIn parte sull'app "B";
 *   2. senza utente nasce la seconda istanza "telefono", e l'accesso anonimo
 *      si fa solo sulla sua auth;
 *   3. dopo due letture (check-in e sedute) lo uid del PC è lo stesso di prima
 *      e sull'app "B" non è passato nessun signIn/signOut/setPersistence;
 *   4. se la lettura rifiuta (permission-denied) il Logbook e la zona B
 *      restano identici e la card dice «Nessuna seduta dal telefono · lettura
 *      non riuscita»;
 *   5. se la lettura risponde, la seduta entra nel Logbook come del telefono;
 *   6. nel sorgente del PC l'accesso anonimo esiste solo nel modulo della
 *      sessione, e solo sull'istanza del telefono.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { spazioLettura, utenteDelPc } from "../desktop/sessione-telefono-pc.js";
import { avvia, leggiSeduteTelefono } from "../desktop/sedute-telefono-pc.js";
import { leggiDalTelefono } from "../desktop/checkin-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const UID = "ab12cd34ef5678901234";
const PC = "utente-del-pc-0001";

const CHECKINS = [{
  id: "2026-12-01",
  dato: { data: "2026-12-01", energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4, uid: UID, aggiornato: new Date("2026-12-01T10:00:00Z") }
}];

const SEDUTE = [{
  id: "2026-12-01-C",
  dato: {
    uid: UID,
    session: {
      id: "2026-12-01-C", dateInput: "2026-12-01", sessionCode: "C", week: 2, source: "telefono",
      exercises: [{ name: "Leg Press 45°", sets: [{ kg: 100, reps: 10 }, { kg: 100, reps: 8 }] }],
      journal: { nota: "buona energia" }
    }
  }
}];

function sdkFinto(opz) {
  const o = opz || {};
  const chiamate = { pc: [], tel: [] };
  const checkins = o.checkins || [];
  const sedute = o.sedute || [];

  function risultato(righe) {
    return {
      forEach(cb) { righe.forEach((r) => cb({ id: r.id, data: () => r.dato })); },
      docs: righe.map((r) => ({ id: r.id, data: () => r.dato }))
    };
  }
  function esegui(fonte, percorso) {
    if (fonte && fonte.errore) {
      const e = new Error(fonte.errore === "permission-denied" ? "Missing or insufficient permissions." : fonte.errore);
      e.code = fonte.errore;
      return Promise.reject(e);
    }
    if (percorso === "checkins") return Promise.resolve(risultato(checkins));
    return Promise.resolve(risultato(sedute));
  }
  function db(fonte) {
    return {
      collection(nome) {
        const q = {
          orderBy() { return q; },
          limit() { return q; },
          get() { return esegui(fonte, nome); },
          doc() {
            return {
              collection() {
                const s = {
                  orderBy() { return s; },
                  limit() { return s; },
                  get() { return esegui(fonte, nome + "/sotto"); }
                };
                return s;
              }
            };
          }
        };
        return q;
      }
    };
  }

  const authPc = {
    currentUser: o.utentePc ? { uid: o.utentePc } : null,
    setPersistence() { chiamate.pc.push("setPersistence"); return Promise.resolve(); },
    signInAnonymously() { chiamate.pc.push("signInAnonymously"); return Promise.reject(new Error("la sessione dell'utente non si tocca")); },
    signOut() { chiamate.pc.push("signOut"); return Promise.resolve(); }
  };
  const authTel = {
    currentUser: null,
    signInAnonymously() {
      chiamate.tel.push("signInAnonymously");
      authTel.currentUser = { uid: UID, isAnonymous: true };
      return Promise.resolve({ user: authTel.currentUser });
    }
  };
  const appPc = { name: "B", auth: () => authPc, firestore: () => db(o.pcFonte || {}) };
  const appTel = { name: "telefono", auth: () => authTel, firestore: () => db(o.telFonte || {}) };
  const sdk = {
    apps: [],
    initializeApp(config, nome) {
      const app = nome === "telefono" ? appTel : appPc;
      sdk.apps.push(app);
      return app;
    },
    firestore: { FieldValue: { serverTimestamp: () => "ORA" } }
  };
  if (o.appPcPresente) sdk.apps.push(appPc);
  const config = { firebase: { apiKey: "finta", projectId: "barbell-diva" } };
  return { sdk, config, chiamate, authPc, authTel, appPc };
}

test("200.1 con un utente nel PC si legge con la sua sessione, senza seconda istanza", async () => {
  const f = sdkFinto({ appPcPresente: true, utentePc: PC });
  const spazio = await spazioLettura(f.sdk, f.config);
  assert.equal(spazio.ok, true);
  assert.equal(spazio.modo, "utente");
  assert.equal(spazio.uidUtente, PC);
  assert.deepEqual(f.sdk.apps.map((a) => a.name), ["B"], "la seconda istanza non deve nascere");
  assert.deepEqual(f.chiamate.pc, [], "sull'app B nessun accesso, nessuna persistenza");
  assert.deepEqual(f.chiamate.tel, []);
});

test("200.2 senza utente nasce l'istanza «telefono» e l'anonimo si fa solo lì", async () => {
  const f = sdkFinto({ appPcPresente: true, utentePc: "" });
  const spazio = await spazioLettura(f.sdk, f.config);
  assert.equal(spazio.ok, true);
  assert.equal(spazio.modo, "telefono");
  assert.deepEqual(f.sdk.apps.map((a) => a.name), ["B", "telefono"]);
  assert.deepEqual(f.chiamate.tel, ["signInAnonymously"], "una sola accensione, sulla seconda istanza");
  assert.deepEqual(f.chiamate.pc, [], "l'app del PC resta com'è");
  assert.equal(f.authPc.currentUser, null, "l'app B non deve diventare anonima");
});

test("200.3 dopo due letture lo uid del PC è identico e su B non parte nessun signIn", async () => {
  const f = sdkFinto({ appPcPresente: true, utentePc: PC, checkins: CHECKINS, sedute: SEDUTE });
  const prima = utenteDelPc(f.sdk);
  const ck = await leggiDalTelefono({ sdk: f.sdk, config: f.config, codice: "ab12cd34" });
  const dopoCheckin = utenteDelPc(f.sdk);
  const sed = await leggiSeduteTelefono({ sdk: f.sdk, config: f.config, codice: UID });
  const dopo = utenteDelPc(f.sdk);

  assert.equal(prima, PC);
  assert.equal(ck.stato, "letto", "il check-in deve leggersi: " + JSON.stringify(ck));
  assert.equal(sed.stato, "letto", "le sedute devono leggersi: " + JSON.stringify(sed));
  assert.equal(dopoCheckin, PC, "la sessione dopo il check-in è la stessa");
  assert.equal(dopo, PC, "la sessione dopo le sedute è la stessa");
  assert.deepEqual(f.chiamate.pc, []);
  assert.deepEqual(f.chiamate.tel, []);
});

test("200.4 se la lettura rifiuta la zona resta piena e la card lo dice", async () => {
  const dom = new JSDOM('<!doctype html><html><body><b id="st-sedute-n">non lette</b><p id="st-sedute-nota" role="status"></p></body></html>', { url: "https://esempio.test/" });
  const LB = {
    sedute: [{ id: "pc-1", d: "30/11/2026", sc: "A" }, { id: "pc-2", d: "28/11/2026", sc: "B" }],
    chiamate: [],
    aggiungiTelefono(tel, info) { this.chiamate.push({ tel, info }); this.sedute = this.sedute.concat(tel); }
  };
  dom.window.BD_LB = LB;
  dom.window.localStorage.setItem("bd-b.v1.codiceTelefono", UID);
  const prima = LB.sedute.map((s) => s.id);
  const f = sdkFinto({ appPcPresente: true, utentePc: PC, sedute: SEDUTE, pcFonte: { errore: "permission-denied" } });
  const sdkPrima = f.authPc.currentUser.uid;

  const vecchioWindow = globalThis.window;
  globalThis.window = dom.window;
  let esito;
  try {
    esito = await avvia({ documento: dom.window.document, finestra: dom.window, sdk: f.sdk, config: f.config });
  } finally {
    globalThis.window = vecchioWindow;
  }

  assert.equal(esito.stato, "errore");
  const nota = dom.window.document.querySelector("#st-sedute-nota").textContent;
  const riga = dom.window.document.querySelector("#st-sedute-n").textContent;
  assert.match(nota, /^Nessuna seduta dal telefono · lettura non riuscita/);
  assert.match(nota, /permission-denied|Missing or insufficient permissions/);
  assert.equal(riga, nota, "la riga delle Impostazioni dice la stessa cosa");
  assert.deepEqual(LB.sedute.map((s) => s.id), prima, "la zona B non si tocca");
  assert.equal(LB.chiamate.length, 0, "niente unione quando la lettura fallisce");
  assert.equal(f.authPc.currentUser.uid, sdkPrima, "la sessione del PC è la stessa");
  dom.window.close();
});

test("200.5 se la lettura risponde la seduta entra nel Logbook come del telefono", async () => {
  const dom = new JSDOM('<!doctype html><html><body><b id="st-sedute-n">non lette</b><p id="st-sedute-nota" role="status"></p></body></html>', { url: "https://esempio.test/" });
  const LB = {
    sedute: [],
    info: null,
    aggiungiTelefono(tel, info) { this.sedute = this.sedute.concat(tel); this.info = info; }
  };
  dom.window.BD_LB = LB;
  dom.window.localStorage.setItem("bd-b.v1.codiceTelefono", UID);
  const f = sdkFinto({ appPcPresente: true, utentePc: PC, sedute: SEDUTE });

  const vecchioWindow = globalThis.window;
  globalThis.window = dom.window;
  let esito;
  try {
    esito = await avvia({ documento: dom.window.document, finestra: dom.window, sdk: f.sdk, config: f.config });
  } finally {
    globalThis.window = vecchioWindow;
  }

  assert.equal(esito.stato, "letto");
  assert.equal(esito.dalTelefono, 1);
  assert.equal(LB.sedute.length, 1);
  const s = LB.sedute[0];
  assert.equal(s.id, "2026-12-01-C");
  assert.equal(s.d, "01/12/2026");
  assert.equal(s.sc, "C");
  assert.equal(s.so, "telefono");
  assert.equal(s.tel, true);
  assert.equal(s.ex[0].n, "Leg Press 45°");
  assert.deepEqual(s.ex[0].cs, [[100, 10, null, null], [100, 8, null, null]]);
  assert.match(dom.window.document.querySelector("#st-sedute-nota").textContent, /^1 seduta dal telefono/);
  assert.equal(LB.info.doppioni, 0);
  dom.window.close();
});

test("200.6 nel sorgente del PC l'anonimo esiste solo nel modulo della sessione", () => {
  const file = readdirSync(join(radice, "desktop")).filter((n) => n.endsWith(".js")).sort();
  assert.ok(file.length > 5, "i moduli del PC ci sono");
  for (const f of file) {
    const src = readFileSync(join(radice, "desktop", f), "utf8");
    if (f === "sessione-telefono-pc.js") continue;
    assert.doesNotMatch(src, /\bsignIn\w*\s*\(/, f + ": nessun accesso dal PC");
    assert.doesNotMatch(src, /\bsignOut\s*\(/, f + ": nessun signOut dal PC");
    assert.doesNotMatch(src, /setPersistence/, f + ": la persistenza non si tocca");
    assert.doesNotMatch(src, /initializeApp\s*\(/, f + ": le istanze le crea solo sessione-telefono-pc.js");
  }
  const sessione = readFileSync(join(radice, "desktop", "sessione-telefono-pc.js"), "utf8");
  assert.match(sessione, /authTelefono\.signInAnonymously\(\)/, "l'anonimo è dell'istanza del telefono");
  assert.doesNotMatch(sessione, /\bauth\.signInAnonymously\(\)/, "non esiste un accesso sull'app B");
  assert.doesNotMatch(sessione, /\bsignOut\s*\(/, "il PC non fa uscire nessuno");
  assert.doesNotMatch(sessione, /\bsetPersistence\s*\(/, "la persistenza dell'utente non si tocca");
  assert.match(sessione, /initializeApp\(config\.firebase, APP_TELEFONO\)/);
});
