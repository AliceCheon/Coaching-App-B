/* tests/252-stati-impostazioni.test.mjs — gli stati di Impostazioni dicono
 * la verità anche quando l'app Firebase "B" si accende dopo.
 *
 * Bug visto da Alice il 16/12/2026: Firebase collegato con la sua email,
 * ma la card «Dati dal telefono» diceva «in attesa della sessione» e la
 * pubblicazione automatica «non aggiornato: aspetto l'account del PC».
 * Causa: checkin-telefono-pc.js e prescrivi-telefono.js partono prima di
 * app-v31.js (ordine degli script), quindi l'app "B" non esisteva ancora
 * e nessuno riprovava ad ascoltare la sessione.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import { avvia } from "../desktop/checkin-telefono-pc.js";
import { monta } from "../desktop/pubblica-auto.js";

const attesa = (ms) => new Promise((r) => setTimeout(r, ms));
const UTENTE = { uid: "utente-pc-0001", email: "alice@esempio.test", isAnonymous: false };

function appFinta() {
  const auth = {
    currentUser: UTENTE,
    onAuthStateChanged: (cb) => { setTimeout(() => cb(UTENTE), 0); return () => {}; }
  };
  const query = {
    orderBy: () => query,
    limit: () => query,
    get: () => Promise.resolve({ docs: [] })
  };
  return { name: "B", auth: () => auth, firestore: () => ({ collection: () => query }) };
}

test("252.01 check-in: l'app B arriva dopo, la card riconosce l'account Google", async () => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div class="st-card">
      <b id="st-telefono-account">in attesa della sessione</b>
      <b id="st-telefono-codice">non incollato</b>
      <input id="st-telefono-campo" value="">
      <button id="st-telefono-salva">Salva il codice e leggi</button>
      <button id="st-telefono-esci" hidden>Esci</button>
      <p id="st-telefono-nota"></p>
    </div></body></html>`);
  const doc = dom.window.document;
  const finestra = {
    localStorage: { getItem: () => "ab12cd34", setItem: () => {} },
    BD_ESCI: null
  };
  const sdk = { apps: [] };
  const partita = avvia({ documento: doc, finestra, sdk, entro: 5000 });
  setTimeout(() => { sdk.apps.push(appFinta()); }, 600);
  const esito = await partita;
  assert.equal(esito.stato, "utente");
  assert.match(doc.querySelector("#st-telefono-account").textContent, /collegato come alice@esempio\.test/);
});

test("252.02 pubblicazione automatica: l'app B arriva dopo, la sessione viene ascoltata", async () => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <p id="st-prescrivi-auto"></p>
    <button id="st-prescrivi">Pubblica sul telefono</button>
  </body></html>`);
  const doc = dom.window.document;
  const sdk = { apps: [] };
  let pubblicazioni = 0;
  monta({
    documento: doc,
    finestra: dom.window,
    sdk,
    pubblica: async () => { pubblicazioni += 1; return { ok: true, numeri: {}, contenuto: {} }; },
    pronto: () => ({ ok: true }),
    dati: () => ({ scheda: "A" }),
    codice: () => "ab12cd34"
  });
  setTimeout(() => { sdk.apps.push(appFinta()); }, 600);
  await attesa(1400);
  assert.ok(pubblicazioni >= 1, "con l'account Google la pubblicazione automatica parte");
  assert.match(doc.querySelector("#st-prescrivi-auto").textContent, /^aggiornato/);
});
