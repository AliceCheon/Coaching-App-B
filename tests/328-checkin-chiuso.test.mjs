/* tests/328-checkin-chiuso.test.mjs — check-in CHIUSO all'apertura.
 *
 * Alice (25/12): all'apertura una riga sola «Fai il check-in di oggi»,
 * tocco apre i campi vuoti, Salva richiude e mostra «✓ Check-in di oggi
 * fatto». Prima la card nasceva tutta aperta e dopo il salvataggio
 * l'intestazione restava «Ultimo: <ieri>».
 * Boot vero: pagina mobile/index.html + mobile/telefono.js in jsdom,
 * salvataggio con Firestore finto (nessuna rete, nessun dato vero).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { creaCheckin, dimentica } from "../mobile/sync.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const OGGI = iso(new Date());
const IERI = iso(new Date(Date.now() - 86400000));

function pagina() {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "http://localhost/mobile/index.html",
    virtualConsole: new VirtualConsole(),
    pretendToBeVisual: true
  });
  dom.window.eval(codice);
  return dom;
}
function firebaseFinto() {
  const scritture = [];
  const db = { collection: (nome) => ({ doc: (id) => ({
    collection: (sotto) => ({ doc: (giorno) => ({ set: (dati, opzioni) => {
      scritture.push({ percorso: nome + "/" + id + "/" + sotto + "/" + giorno, dati, opzioni });
      return Promise.resolve();
    } }) }),
    set: () => Promise.resolve()
  }) }) };
  const auth = { currentUser: { uid: "uid-prova-328" }, setPersistence: () => Promise.resolve() };
  const app = { name: "B", auth: () => auth, firestore: () => db };
  const sdk = { apps: [], initializeApp: () => app,
    firestore: { FieldValue: { serverTimestamp: () => "ORA-SERVER" } } };
  return { sdk, scritture };
}
const carta = (doc) => doc.querySelector(".ck-oggi");
const titolo = (doc) => doc.querySelector("[data-checkin-titolo]").textContent;
const corpo = (doc) => doc.querySelector("[data-checkin-corpo]");
const riga = (doc) => doc.querySelector("[data-checkin-apri]");

test("328.1 apertura: chiuso da fare, ultimo ieri, campi vuoti veri", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  api.DATI.checkinData = null;
  api.DATI.checkinUltimoData = IERI;
  api.DATI.checkin.forEach((s) => { s.valore = null; });
  api.vai("casa", false);
  const doc = dom.window.document;
  assert.equal(titolo(doc), "Fai il check-in di oggi");
  assert.match(doc.querySelector("[data-checkin-sub]").textContent, /^Ultimo: /);
  assert.equal(corpo(doc).hidden, true, "corpo chiuso all'apertura");
  assert.equal(riga(doc).getAttribute("aria-expanded"), "false");
  assert.equal(doc.querySelectorAll(".ck-oggi .sig .on").length, 0, "nessuna spunta di ieri accesa");
  /* Calorie/proteine dentro la card, accessibili da aperta. */
  assert.ok(corpo(doc).querySelector('[data-vai="alimentazione"]'));
  /* Tocco: apre. Tocco di nuovo: richiude. */
  riga(doc).click();
  assert.equal(corpo(doc).hidden, false);
  assert.equal(riga(doc).getAttribute("aria-expanded"), "true");
  riga(doc).click();
  assert.equal(corpo(doc).hidden, true);
});

test("328.2 salva richiude fatto con ora; riapertura modifica i valori di oggi", async () => {
  dimentica();
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  api.DATI.checkinData = null;
  api.DATI.checkinUltimoData = IERI;
  api.DATI.checkin.forEach((s) => { s.valore = null; });
  api.vai("casa", false);
  const doc = dom.window.document;
  const { sdk, scritture } = firebaseFinto();
  const adesso = () => { const d = new Date(); d.setHours(14, 1, 0, 0); return d; };
  const ck = creaCheckin({ documento: doc, sdk, config: { firebase: {} }, adesso });
  ck.aggiorna();
  assert.equal(doc.querySelector("[data-checkin-salva]").disabled, true, "Salva spento a campi vuoti");
  const vuoto = await ck.invia();
  assert.equal(vuoto.ok, false, "invio vuoto rifiutato");

  riga(doc).click();
  const valori = { energia: 4, sonno: 5, doms: 3, stress: 3, fame: 3 };
  Object.entries(valori).forEach(([k, v]) => {
    doc.querySelector('[data-sig="' + k + '"] button:nth-child(' + v + ")").click();
  });
  ck.aggiorna();
  assert.equal(doc.querySelector("[data-checkin-salva]").disabled, false);
  const esito = await ck.invia();
  assert.equal(esito.ok, true);
  assert.equal(scritture.length, 1);
  assert.equal(scritture[0].percorso, "checkins/uid-prova-328/giorni/" + OGGI);
  assert.equal(corpo(doc).hidden, true, "dopo Salva la card si richiude da sola");
  assert.equal(titolo(doc), "✓ Check-in di oggi fatto · 14:01");
  assert.equal(doc.querySelector("[data-checkin-sub]").textContent, "", "niente «Ultimo» stale");
  assert.equal(carta(doc).getAttribute("data-checkin-data"), OGGI);

  /* Riapertura: valori di oggi accesi, Salva spento finche' non cambia. */
  riga(doc).click();
  assert.equal(corpo(doc).hidden, false);
  assert.equal(doc.querySelector('[data-sig="energia"] .on').textContent, "4");
  ck.aggiorna();
  assert.equal(doc.querySelector("[data-checkin-salva]").disabled, true, "invariato: Salva spento");
  doc.querySelector('[data-sig="energia"] button:nth-child(5)').click();
  ck.aggiorna();
  assert.match(doc.querySelector("[data-checkin-salva]").textContent, /Salva modifiche/);
  const esito2 = await ck.invia();
  assert.equal(esito2.ok, true);
  assert.equal(corpo(doc).hidden, true, "anche le modifiche richiudono");
  assert.equal(titolo(doc), "✓ Check-in di oggi fatto · 14:01");
});

test("328.3 gia fatto oggi: chiuso fatto con ora, tocco riapre coi valori", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  api.DATI.checkinData = OGGI;
  api.DATI.checkinUltimoData = OGGI;
  api.DATI.checkinOra = "09:30";
  api.DATI.checkin.forEach((s, i) => { s.valore = [4, 5, 3, 3, 3][i]; });
  api.vai("casa", false);
  const doc = dom.window.document;
  assert.equal(titolo(doc), "✓ Check-in di oggi fatto · 09:30");
  assert.equal(corpo(doc).hidden, true);
  riga(doc).click();
  assert.equal(corpo(doc).hidden, false);
  assert.equal(doc.querySelector('[data-sig="sonno"] .on').textContent, "5");
});

test("328.4 oltre mezzanotte: spunte spente, torna chiuso da fare", () => {
  const dom = pagina();
  const api = dom.window.BD_TELEFONO;
  api.DATI.checkinData = IERI;
  api.DATI.checkinOra = "22:10";
  api.DATI.checkin.forEach((s) => { s.valore = 4; });
  api.vai("casa", false);
  const doc = dom.window.document;
  assert.equal(titolo(doc), "Fai il check-in di oggi");
  assert.equal(corpo(doc).hidden, true);
  assert.equal(doc.querySelectorAll(".ck-oggi .sig .on").length, 0);
});

test("328.5 collegato all'entry point vero e cover compatta", () => {
  assert.match(html, /telefono\.js\?v=/, "index carica telefono.js");
  assert.match(html, /sync\.js\?v=/, "index carica sync.js");
  assert.match(codice, /data-checkin-apri/, "riga chiusa nel render casa()");
  assert.match(codice, /closest\("\[data-checkin-apri\]"\)/, "tocco gestito in tocco()");
  assert.match(html, /\.ck-oggi \.ck-riga\{[^}]*min-height:56px/, "riga toccabile compatta");
  assert.match(html, /html\.schermo-cover #schermo \.ck-oggi \.ck-riga/, "regola cover");
  assert.match(html, /\[data-checkin-corpo\]\[hidden\]\{display:none!important\}/, "chiuso davvero nascosto");
  /* Le regole base della riga valgono anche a telefono APERTO (alto e
   * stretto): devono stare FUORI dalla media query cover quasi quadrata,
   * altrimenti fuori da quel rapporto il pulsante torna quello grigio
   * di sistema. Controllo strutturale: si trova la fine della media
   * query contando le graffe e ogni regola base deve venire dopo. */
  const inizioMedia = html.indexOf("@media (min-aspect-ratio:4/5) and (max-aspect-ratio:6/5){");
  assert.ok(inizioMedia >= 0, "media query cover presente");
  let profondita = 0, fineMedia = -1;
  for (let i = inizioMedia; i < html.length; i++) {
    if (html[i] === "{") profondita++;
    else if (html[i] === "}" && --profondita === 0) { fineMedia = i; break; }
  }
  assert.ok(fineMedia > inizioMedia, "fine media query cover trovata");
  const dentroMedia = html.slice(inizioMedia, fineMedia);
  assert.doesNotMatch(dentroMedia, /\.ck-riga|\.ck-testi|\.ck-titolo|\.ck-sub|\.ck-freccia|data-checkin-corpo/,
    "nessuna regola check-in chiusa dentro la media query cover");
  const dopoMedia = html.slice(fineMedia);
  [".ck-oggi .ck-riga{", ".ck-oggi .ck-testi{", ".ck-oggi .ck-titolo{",
   ".ck-oggi .ck-sub{", ".ck-oggi .ck-freccia{",
   ".ck-oggi.ck-aperta .ck-freccia{", "[data-checkin-corpo][hidden]{"]
    .forEach((regola) => assert.ok(dopoMedia.includes(regola),
      "regola base fuori dalla media query: " + regola));
  assert.match(dopoMedia, /\.ck-oggi \.ck-riga\{[^}]*appearance:none/,
    "niente aspetto da pulsante di sistema a telefono aperto");
});
