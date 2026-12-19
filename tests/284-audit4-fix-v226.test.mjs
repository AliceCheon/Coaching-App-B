/* tests/284 — v2.26: i 4 fix dell'audit tasti approvati da Alice.
 * 1) Cestino Limitazioni vero: rimuove la riga, la lista vuota si salva e
 *    l'ultima lista (anche vuota) vince: la vecchia non risorge sul PC.
 * 2) Avvisi telefono senza «Ripubblica ora»: pubblicazione automatica.
 * 3) PC Impostazioni: notifiche e passi automatici detti attivi (veri).
 * 4) «Verifica connessione»: un solo gestore, quello vero in app-v31.js. */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { leggiLimitazioni } from "../mobile/checkin-dettagli.js";
import { schermateDaDocumenti } from "../comune/checkin-telefono.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");
const doc = (html) => new JSDOM(html).window.document;

test("284.1 cestino: riga rimossa davvero, anche appena aggiunta", () => {
  const tel = leggi("mobile/telefono.js");
  assert.match(tel, /riga\.remove\(\)/, "il cestino rimuove la riga dal DOM");
  assert.doesNotMatch(tel, /classList\.add\("gone"\)/, "niente più nascondi-e-rimanda");
  assert.match(tel, /data-cestino aria-label="Togli dalla lista"/,
    "anche le righe aggiunte a mano hanno il cestino agganciato");
});

test("284.2 lettura limitazioni: nascoste escluse, vuota esplicita valida", () => {
  const d = doc('<div id="limLista">' +
    '<div class="srow"><div class="t">Ginocchio</div></div>' +
    '<div class="srow gone"><div class="t">Spalla cancellata</div></div></div>');
  assert.deepEqual(leggiLimitazioni(d).dettagli.limitazioni.voci, ["Ginocchio"]);
  const vuota = doc('<div id="limLista"><div class="sub">Nessuna limitazione</div></div>');
  const esito = leggiLimitazioni(vuota);
  assert.equal(esito.errore, undefined, "lista vuota = salvataggio vero");
  assert.deepEqual(esito.dettagli.limitazioni, { distretti: [], voci: [], nota: "" });
});

test("284.3 ultima lista vince anche vuota: la vecchia non risorge", () => {
  const sch = schermateDaDocumenti([
    { id: "2026-12-18", dato: { data: "2026-12-18", dettagli: { limitazioni: { distretti: [], voci: ["Ginocchio"], nota: "" } } } },
    { id: "2026-12-19", dato: { data: "2026-12-19", dettagli: { limitazioni: { distretti: [], voci: [], nota: "" } } } },
    { id: "2026-12-20", dato: { data: "2026-12-20", dettagli: { passi: 8000 } } }
  ]);
  assert.deepEqual(sch.limitazioni.voci, [], "cancellata resta cancellata");
  assert.equal(sch.limitazioni.data, "2026-12-19");
});

test("284.4 avvisi telefono: niente «Ripubblica ora», automatico dichiarato", () => {
  const tel = leggi("mobile/telefono.js");
  assert.doesNotMatch(tel, /Ripubblica ora/, "istruzione vecchia sparita dal telefono");
  assert.match(tel, /pubblicazione dal PC è automatica/);
});

test("284.5 PC: notifiche e passi detti attivi, un solo Verifica connessione", () => {
  const pc = leggi("desktop/index.html");
  assert.match(pc, /Notifiche sul telefono<\/span><b>attive/);
  assert.match(pc, /Passi automatici da orologio<\/span><b>attivi/);
  assert.doesNotMatch(pc, /passi automatici dall'orologio non ancora/i);
  assert.doesNotMatch(pc, /b\.textContent='assente in questo file'/,
    "vecchio gestore demo rimosso da desktop/index.html");
  const app = leggi("desktop/app-v31.js");
  assert.match(app, /tastoVerifica\.addEventListener\("click"/,
    "resta il gestore vero in app-v31.js");
});
