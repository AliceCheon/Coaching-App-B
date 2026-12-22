import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { identitaTelefono, unisciDocumentiCheckin, schermateDaDocumenti } from "../comune/checkin-telefono.js";
const leggi = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const GOOGLE = "googleUid1234567890abcd";
const VECCHIO = "anonimoUid1234567890xyz";

test("289 identità Google e vecchio codice unite senza cancellare", () => {
  assert.deepEqual(identitaTelefono({ uid: GOOGLE }, VECCHIO), [GOOGLE, VECCHIO]);
  const elenco = unisciDocumentiCheckin([
    { id: "2026-12-19", dato: { data: "2026-12-19", uid: GOOGLE, aggiornato: "2026-12-19T15:00:00Z", "dettagli.passi": 1502, "dettagli.integratoriElenco": { voci: [{ nome: "Vitamina D" }] } } },
    { id: "2026-12-19", dato: { data: "2026-12-19", uid: VECCHIO, aggiornato: "2026-12-19T10:00:00Z", "dettagli.ciclo": { inizio: "2026-12-10", durata: 5 }, "dettagli.limitazioni": { distretti: ["spalla"], voci: ["evitare overhead"], nota: "" }, "dettagli.peso": { data: "2026-12-19", kg: 67.7 } } }
  ], [], [GOOGLE, VECCHIO]);
  assert.equal(elenco.length, 1);
  const sch = schermateDaDocumenti(elenco);
  assert.equal(sch.passi[0].passi, 1502);
  assert.equal(sch.ciclo.inizio, "2026-12-10");
  assert.equal(sch.limitazioni.voci[0], "evitare overhead");
  assert.equal(sch.pesate[0].kg, 67.7);
  assert.equal(sch.integratori[0].nome, "Vitamina D");
});

test("289 PC legge con Google anche senza codice incollato", () => {
  for (const f of ["desktop/checkin-telefono-pc.js", "desktop/ciclo-telefono-pc.js", "desktop/peso-telefono-pc.js", "desktop/misure-telefono-pc.js", "desktop/reset-bulk-cut-pc.js", "desktop/sedute-telefono-pc.js"]) {
    assert.doesNotMatch(leggi(f), /if \(!codice\) \{[^}]*senza-codice/s, f);
  }
  assert.match(leggi("desktop/checkin-telefono-pc.js"), /for \(const idTelefono of identita\)/);
  assert.match(leggi("desktop/checkin-telefono-pc.js"), /data-anelli-deboli/);
});

test("289 tutte le pagine PC dentro guscio/main", () => {
  const html = leggi("desktop/index.html");
  const guscio = html.indexOf('class="guscio"');
  const main = html.indexOf('<main class="area"');
  const fineMain = html.indexOf("</main>", main);
  assert.ok(guscio > 0 && main > guscio && fineMain > main);
  for (const m of html.matchAll(/<section class="voce-pag[^"]*" id="(pag-[^"]+)"/g)) {
    assert.ok(m.index > main && m.index < fineMain, m[1] + " fuori da main.area");
  }
  const manifest = JSON.parse(leggi("ota-manifest.json"));
  assert.equal(manifest.build, "b2.53-passo122b-fix-etichette-anagrafica-20261222");
  assert.equal(manifest.versionCodeNativoMinimo, 237);
});

test("289 Archivio Study Time Impostazioni hanno contenuto vero in main", () => {
  const dom = new JSDOM(leggi("desktop/index.html"));
  const d = dom.window.document;
  for (const [id, minimo] of [["pag-archivio", 500], ["pag-study-time", 20000], ["pag-impostazioni", 2000]]) {
    const sez = d.getElementById(id);
    assert.ok(sez, id + " assente");
    assert.ok(sez.closest("main.area"), id + " fuori da main.area");
    assert.ok(sez.textContent.trim().length > minimo, id + " contenuto sparito: " + sez.textContent.trim().length);
  }
  assert.match(d.getElementById("pag-impostazioni").textContent, /Impostazioni/);
  assert.match(d.getElementById("pag-study-time").textContent, /Study/);
  assert.match(d.getElementById("pag-archivio").textContent, /Archivio|Programmi/);
  dom.window.close();
});
