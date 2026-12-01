/* tests/201-lettura-telefono-sicura.test.mjs — passo 63.
 *
 * La lettura dal telefono non può più toccare l'accesso. Sei prove, con un
 * Firebase finto (nessuna rete, nessun dato vero) e un DOM minimo:
 *
 *   1. utente ANONIMO: nessuna lettura, nessun signIn, card che chiede di
 *      collegare il PC, tasto per uscire visibile;
 *   2. utente VERO: la lettura parte, il check-in si legge e si unisce;
 *   3. sessione che arriva dopo 300 ms: prima di `onAuthStateChanged` non parte
 *      nessuna query, dopo parte una sola;
 *   4. `permission-denied`: la lettura resta un avviso, la zona B non si tocca;
 *   5. scansione dei sorgenti: `signInAnonymously` assente da comune/ e
 *      desktop/; `signInWith*` e `signOut` solo in comune/accesso.js;
 *      `setPersistence` e `initializeApp` solo in comune/firebase-client.js
 *      (l'accensione dell'app "B" che già esisteva) — la deroga è dichiarata
 *      qui sotto, non nascosta;
 *   6. `puoLeggere` e `attendiSessione`: le due regole, provate da sole.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { avvia, leggiDalTelefono, appDiB } from "../desktop/checkin-telefono-pc.js";
import { attendiSessione, descriviUtente, puoLeggere } from "../desktop/lettura-sicura.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const UID = "ab12cd34ef5678901234";

/* --- Firestore finto: conta le letture e può rifiutare -------------------- */
function checkinsFinti() {
  return [
    { id: "2026-11-30", dato: { data: "2026-11-30", energia: 2, sonno: 3, uid: UID, aggiornato: new Date("2026-11-30T08:00:00Z") } },
    { id: "2026-12-01", dato: { data: "2026-12-01", energia: 4, sonno: 3, doms: 2, stress: 2, fame: 4, uid: UID, aggiornato: new Date("2026-12-01T10:00:00Z") } }
  ];
}

function sdkFinto(opz) {
  const o = opz || {};
  const conti = { letture: 0, accessi: 0, ascolti: 0 };
  const righe = checkinsFinti().map((d) => ({ id: d.id, data: () => d.dato }));
  const query = {
    orderBy: () => query,
    limit: () => query,
    get: () => {
      conti.letture += 1;
      if (o.rifiuta) return Promise.reject(Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" }));
      return Promise.resolve({ docs: righe });
    }
  };
  const db = { collection: () => query };
  const auth = {
    currentUser: o.utente || null,
    onAuthStateChanged: (cb) => {
      conti.ascolti += 1;
      const quando = o.ritardo === undefined ? 0 : o.ritardo;
      setTimeout(() => cb(o.utente || null), quando);
      return () => {};
    },
    signInAnonymously: () => { conti.accessi += 1; return Promise.reject(new Error("vietato")); },
    signInWithPopup: () => { conti.accessi += 1; return Promise.resolve({}); },
    signOut: () => { conti.accessi += 1; return Promise.resolve(); },
    setPersistence: () => { conti.accessi += 1; return Promise.resolve(); }
  };
  const app = { name: "B", auth: () => auth, firestore: () => db };
  const sdk = { apps: [app], initializeApp: () => { conti.accessi += 1; return app; } };
  return { sdk, conti, auth, app };
}

function pagina() {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div id="zona-b">35 esercizi · ultima seduta 01/12/2026 · Readiness media 4/5</div>
    <div class="st-card"><h3>Dati dal telefono</h3>
      <b id="st-telefono-account" data-esito="attesa">aspetto la sessione</b>
      <b id="st-telefono-codice">non incollato</b>
      <input id="st-telefono-campo" value="">
      <button id="st-telefono-salva">Salva il codice e leggi</button>
      <button id="st-telefono-esci" hidden>Esci e rientra con Google</button>
      <p id="st-telefono-nota"></p>
    </div>
  </body></html>`);
  const doc = dom.window.document;
  const memoria = { codice: "ab12cd34ef5678901234" };
  const finestra = {
    localStorage: {
      getItem: (k) => (k.indexOf("codice") !== -1 ? memoria.codice : null),
      setItem: (k, v) => { memoria[k] = v; }
    },
    BD_ESCI: null
  };
  return { dom, doc, finestra, memoria };
}

const testo = (doc, sel) => String((doc.querySelector(sel) || {}).textContent || "");
const attesa = (ms) => new Promise((r) => setTimeout(r, ms));

test("201.01 anonimo: nessuna lettura, nessun signIn, card che chiede l'account", async () => {
  const { doc, finestra } = pagina();
  const { sdk, conti } = sdkFinto({ utente: { uid: "anon-1", isAnonymous: true } });
  const esito = await avvia({ documento: doc, finestra, sdk, entro: 2000 });
  assert.equal(esito.stato, "anonimo");
  assert.equal(conti.letture, 0, "con utente anonimo non deve partire nessuna query");
  assert.equal(conti.accessi, 0, "con utente anonimo non deve partire nessun accesso");
  assert.match(testo(doc, "#st-telefono-nota"), /Collega il PC con il tuo account per leggere i dati del telefono/);
  assert.match(testo(doc, "#st-telefono-account"), /sessione anonima: non leggo/);
  assert.equal(doc.querySelector("#st-telefono-esci").hasAttribute("hidden"), false, "il tasto per uscire si vede");
});

test("201.02 utente vero: la lettura parte e il check-in si unisce", async () => {
  const { doc, finestra } = pagina();
  const { sdk, conti } = sdkFinto({ utente: { uid: "utente-pc-0001", email: "alice@esempio.test", isAnonymous: false } });
  const esito = await avvia({ documento: doc, finestra, sdk, entro: 2000 });
  assert.equal(esito.stato, "utente");
  assert.equal(conti.letture, 1);
  assert.equal(conti.accessi, 0, "la lettura non fa accessi: l'utente c'è già");
  assert.match(testo(doc, "#st-telefono-account"), /collegato come alice@esempio\.test/);
  assert.match(testo(doc, "#st-telefono-nota"), /Check-in letto/);
  assert.equal(doc.querySelector("#st-telefono-esci").hasAttribute("hidden"), true);

  const diretto = await leggiDalTelefono({ sdk, codice: "ab12cd34", utente: { uid: "utente-pc-0001", isAnonymous: false }, sessioneDecisa: true });
  assert.equal(diretto.stato, "letto");
  assert.equal(diretto.checkin.valori.energia, 4, "il più recente è quello del 1/12");
  assert.equal(diretto.checkin.valori.sonno, 3);
});

test("201.03 sessione che arriva dopo 300 ms: si legge solo dopo onAuthStateChanged", async () => {
  const { doc, finestra } = pagina();
  const { sdk, conti } = sdkFinto({ utente: { uid: "utente-pc-0001", email: "alice@esempio.test", isAnonymous: false }, ritardo: 300 });
  const partita = avvia({ documento: doc, finestra, sdk, entro: 0 });
  await attesa(120);
  assert.equal(conti.letture, 0, "prima di onAuthStateChanged non si legge niente");
  assert.equal(conti.ascolti, 1);
  const esito = await partita;
  assert.equal(esito.stato, "utente");
  assert.equal(conti.letture, 1, "dopo il primo stato parte una lettura sola");
  assert.equal(conti.accessi, 0);
});

test("201.04 permission-denied: resta un avviso, la zona B non si tocca", async () => {
  const { doc, finestra } = pagina();
  const prima = testo(doc, "#zona-b");
  const { sdk, conti } = sdkFinto({ utente: { uid: "utente-pc-0001", email: "alice@esempio.test", isAnonymous: false }, rifiuta: true });
  const esito = await avvia({ documento: doc, finestra, sdk, entro: 2000 });
  assert.equal(esito.stato, "utente");
  assert.equal(conti.letture, 1);
  assert.equal(conti.accessi, 0);
  assert.match(testo(doc, "#st-telefono-nota"), /Lettura non riuscita: lettura non riuscita: Missing or insufficient permissions\./);
  assert.equal(testo(doc, "#zona-b"), prima, "la zona B resta quella che era");
  assert.match(testo(doc, "#st-telefono-account"), /collegato come/);

  const diretto = await leggiDalTelefono({ sdk, codice: "ab12cd34", utente: { uid: "utente-pc-0001", isAnonymous: false }, sessioneDecisa: true });
  assert.equal(diretto.stato, "errore");
});

test("201.05 sorgenti: nessun accesso nelle letture del PC", () => {
  const senzaCommenti = (file) => readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
  const file = [];
  const raccogli = (dir) => {
    for (const nome of readdirSync(dir)) {
      if (nome === "node_modules" || nome === "tests") continue;
      const p = join(dir, nome);
      if (statSync(p).isDirectory()) raccogli(p);
      else if (/\.(js|html)$/.test(nome)) file.push(p);
    }
  };
  raccogli(join(radice, "comune"));
  raccogli(join(radice, "desktop"));

  const nomi = (p) => p.slice(radice.length + 1).replace(/\\/g, "/");
  const trovate = (regex) => file.filter((p) => regex.test(senzaCommenti(p))).map(nomi);

  assert.deepEqual(trovate(/signInAnonymously/), [], "signInAnonymously non deve esistere in comune/ o desktop/");
  assert.deepEqual(trovate(/signInWith/), ["comune/accesso.js"], "signInWith* solo nell'accesso con Google");
  assert.deepEqual(trovate(/signOut/), ["comune/accesso.js"], "signOut solo nell'accesso con Google");
  assert.deepEqual(trovate(/setPersistence/), ["comune/firebase-client.js"], "setPersistence solo dove si accende l'app B");
  assert.deepEqual(trovate(/initializeApp/), ["comune/firebase-client.js"], "initializeApp solo dove si accende l'app B");
  /* la lettura del telefono non tocca l'accesso nemmeno per sbaglio */
  const lettura = senzaCommenti(join(radice, "desktop", "checkin-telefono-pc.js")) + senzaCommenti(join(radice, "desktop", "lettura-sicura.js"));
  for (const vietato of ["signIn", "signOut", "setPersistence", "initializeApp"]) {
    assert.equal(lettura.includes(vietato), false, vietato + " non deve comparire nella lettura del telefono");
  }
});

test("201.06 puoLeggere e attendiSessione: le regole da sole", async () => {
  assert.equal(puoLeggere(null), false);
  assert.equal(puoLeggere({}), false);
  assert.equal(puoLeggere({ uid: "", isAnonymous: false }), false);
  assert.equal(puoLeggere({ uid: "x", isAnonymous: true }), false);
  assert.equal(puoLeggere({ uid: "x", isAnonymous: false }), true);
  assert.equal(descriviUtente({ uid: "x", isAnonymous: true }), "");
  assert.equal(descriviUtente({ uid: "x", email: "a@b.test", isAnonymous: false }), "a@b.test");

  const { sdk, conti } = sdkFinto({ utente: { uid: "anon-1", isAnonymous: true } });
  const stato = await attendiSessione(sdk.apps[0].auth(), { entro: 2000 });
  assert.equal(stato.stato, "anonimo");
  assert.equal(conti.letture, 0);
  assert.equal(conti.accessi, 0);
  assert.ok(appDiB(sdk));
  assert.equal(appDiB({ apps: [] }), null, "senza app B non si accende una seconda app");
});
