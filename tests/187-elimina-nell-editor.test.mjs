/* Guardia 187 (29 novembre 2026) — «Elimina» dentro la finestra di modifica.
 *
 * Alice: «hai eliminato il tasto elimina dentro le progressioni». La libreria
 * lo aveva, la finestra di modifica no: qui si tiene fermo che, aprendo una
 * custom esistente, il tasto ci sia, chieda conferma e cancelli quella giusta.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const vc = new VirtualConsole();
vc.on("jsdomError", () => {});
const dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "outside-only", virtualConsole: vc });
const doc = dom.window.document;
globalThis.window = dom.window;
globalThis.document = doc;

const modulo = await import("../comune/vista-programma.js");

const CUSTOM = { id: "c1", nome: "Progressione volume esercizi Performance", coppie: Array.from({ length: 8 }, () => ["3", "10"]) };

test("187.1 la finestra di una custom esistente ha «Elimina»", () => {
  let chiesto = null;
  modulo.apriEditorProgressione(doc, {
    azione: "modifica", custom: { id: CUSTOM.id, nome: CUSTOM.nome }, copie: CUSTOM.coppie
  }, {
    idProgramma: "prg-1",
    salvaCustom: (richiesta) => { chiesto = richiesta; return Promise.resolve({ ok: true }); }
  });
  assert.equal(doc.querySelectorAll(".prog-modal").length, 1, "la finestra non si è aperta");
  const tasti = [...doc.querySelectorAll(".prog-piedi .prog-btn")].map((b) => (b.textContent || "").trim());
  assert.ok(tasti.indexOf("Elimina") > -1, "manca «Elimina»: " + JSON.stringify(tasti));
  assert.ok(tasti.indexOf("Aggiorna") > -1 && tasti.indexOf("Salva come") > -1, "mancano Aggiorna o Salva come: " + JSON.stringify(tasti));
  assert.equal(chiesto, null, "aprire la finestra non deve scrivere niente");
});

test("187.2 «Elimina» chiede conferma prima di cancellare", () => {
  const richieste = [];
  modulo.apriEditorProgressione(doc, {
    azione: "modifica", custom: { id: CUSTOM.id, nome: CUSTOM.nome }, copie: CUSTOM.coppie
  }, {
    idProgramma: "prg-1",
    salvaCustom: (r) => { richieste.push(r); return Promise.resolve({ ok: true }); }
  });
  const elimina = [...doc.querySelectorAll(".prog-piedi .prog-btn")].find((b) => (b.textContent || "").trim() === "Elimina");
  assert.ok(elimina, "manca il tasto Elimina");
  elimina.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.equal(richieste.length, 0, "ha cancellato senza chiedere");
  const conferma = [...doc.querySelectorAll(".pr-modal, .prog-modal")].map((m) => m.textContent || "").join(" ");
  assert.match(conferma, /Eliminare/i, "non si è aperta la conferma: " + JSON.stringify(conferma.slice(0, 120)));
});

test("187.3 una copia da formula (progressione non ancora salvata) non mostra «Elimina»", () => {
  modulo.apriEditorProgressione(doc, { azione: "crea", da: "linear-load", nome: "Copia di Carico lineare", copie: CUSTOM.coppie }, {
    idProgramma: "prg-1",
    salvaCustom: () => Promise.resolve({ ok: true })
  });
  const tasti = [...doc.querySelectorAll(".prog-piedi .prog-btn")].map((b) => (b.textContent || "").trim());
  assert.equal(tasti.indexOf("Elimina"), -1, "non c'è niente da eliminare, e il tasto non deve esserci: " + JSON.stringify(tasti));
});

test("187.4 il repository non si porta dietro le cartelle di lavoro", () => {
  /* Il 28/11 un `git add -A` ha infilato due schermate della sua app in
   * workspace/runs/: le togliamo e questa prova impedisce che rientrino. */
  const gitignore = readFileSync(join(radice, ".gitignore"), "utf8");
  assert.match(gitignore, /^workspace\/?$/m, "il .gitignore deve escludere workspace/");
});
