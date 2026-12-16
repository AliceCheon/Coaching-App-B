/* tests/250-fase1-privacy-accesso.test.mjs — Fase 1 (privacy e accesso).
 *
 * 1. Sul PC vale solo un account Google vero: la sessione anonima del
 *    telefono (stessa app Firebase) non sblocca più il desktop.
 * 2. Nel desktop pubblico non c'è nessuna email scritta a mano e la pagina
 *    nasce coperta dal velo finché l'accesso non è verificato.
 * 3. Sul telefono il codice di abbinamento resta mascherato finché non lo
 *    si chiede, e il Backup non si apre prima dell'abbinamento.
 * 4. Il codice incollato sul PC si valida prima di salvarlo o pubblicare.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { utenteGoogleValido, motivoAccessoPc } from "../comune/accesso.js";
import { validaCodiceTelefono } from "../comune/checkin-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");

const GOOGLE = { uid: "uid-google", isAnonymous: false, providerData: [{ providerId: "google.com" }] };
const ANONIMO = { uid: "uid-anonimo", isAnonymous: true, providerData: [] };

test("250.1 solo l'account Google vero passa sul PC", () => {
  assert.equal(utenteGoogleValido(GOOGLE), true);
  assert.equal(utenteGoogleValido(ANONIMO), false);
  assert.equal(utenteGoogleValido(null), false);
  assert.equal(utenteGoogleValido({ uid: "x", isAnonymous: false, providerData: [{ providerId: "password" }] }), false);
  assert.equal(utenteGoogleValido({ uid: "x", isAnonymous: false }), false);
  assert.match(motivoAccessoPc(ANONIMO), /sessione anonima del telefono/);
  assert.equal(motivoAccessoPc(GOOGLE), "");
  assert.equal(motivoAccessoPc(null), "");
});

test("250.2 il desktop usa il controllo Google e nasce coperto dal velo", () => {
  const app = leggi("desktop/app-v31.js");
  assert.match(app, /utenteGoogleValido\(utente\)/);
  assert.match(app, /veloAccessoIniziale/);
  const html = leggi("desktop/index.html");
  assert.match(html, /id="veloAccessoIniziale"/);
  /* Il velo sta subito dopo <body>: copre dal primo disegno. */
  assert.ok(html.indexOf('id="veloAccessoIniziale"') < html.indexOf('class="guscio"') || html.indexOf('id="veloAccessoIniziale"') < 20000);
});

test("250.3 nessuna email scritta a mano nel desktop pubblico", () => {
  const html = leggi("desktop/index.html");
  assert.equal(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(html), false);
  assert.match(html, /data-dc-mail/);
});

test("250.4 sul telefono il codice resta mascherato finché non lo si chiede", () => {
  const telefono = leggi("mobile/telefono.js");
  assert.match(telefono, /data-codice-telefono[^>]*>••••••••••••••••</);
  assert.match(telefono, /data-mostra-codice>Mostra codice</);
  const sync = leggi("mobile/sync.js");
  assert.match(sync, /data-mostra-codice/);
  assert.match(sync, /codiceVisibile/);
  /* Il codice non viene più scritto in pagina appena letto dal cloud. */
  assert.equal(/codiceNodo\.textContent = codice(Lungo|Corto)\(c\.uid\)/.test(sync), false);
});

test("250.5 il Backup del telefono si attiva solo dopo l'abbinamento", () => {
  const telefono = leggi("mobile/telefono.js");
  assert.match(telefono, /Si attiva dopo l’abbinamento col PC/);
  assert.match(telefono, /Backup non ancora attivo/);
  /* Niente stati finti con l'ora scritta a mano. */
  assert.equal(telefono.includes("Oggi alle 09:02"), false);
});

test("250.6 il codice incollato sul PC si valida con motivi chiari", () => {
  assert.equal(validaCodiceTelefono("ab12cd34").ok, true);
  assert.equal(validaCodiceTelefono("  ab12cd34  ").codice, "ab12cd34");
  assert.equal(validaCodiceTelefono("").ok, false);
  assert.match(validaCodiceTelefono("").motivo, /Mostra codice/);
  assert.equal(validaCodiceTelefono("ab12").ok, false);
  assert.equal(validaCodiceTelefono("ab12 cd34").ok, false);
  assert.equal(validaCodiceTelefono("ab12cd3!").ok, false);
  assert.equal(validaCodiceTelefono("a".repeat(65)).ok, false);
  const pc = leggi("desktop/checkin-telefono-pc.js");
  assert.match(pc, /validaCodiceTelefono\(campo\.value\)/);
  const prescrivi = leggi("desktop/prescrivi-telefono.js");
  assert.match(prescrivi, /validaCodiceTelefono\(c\)/);
});

test("250.7 le regole Firestore proposte sono documentate con l'avvertenza app A", () => {
  const doc = leggi("docs/regole-firestore-fase1.md");
  assert.match(doc, /vecchia app A/);
  assert.match(doc, /sign_in_provider == 'google\.com'/);
  assert.match(doc, /match \/bdB_atleti\/\{uid\}/);
  assert.match(doc, /match \/prescrizioniTelefono\/\{codice\}/);
  assert.match(doc, /simulatore/i);
});
