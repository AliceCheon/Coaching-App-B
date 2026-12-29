/* tests/283 — v2.25 fase di Alimentazione + kcal/macro da Journal.
 * Le fasi sono le tre ESATTE della tab PC «Reset / Bulk / Cut»
 * (Definizione −20%, Mantenimento, Crescita +10%): nessuna inventata.
 * La scelta vive in dettagli.faseAlimentazione, campo separato da
 * dettagli.alimentazione: salvare l'una non cancella l'altra, stesso
 * giorno = aggiornamento, ultima scelta vince, il PC la mostra in
 * Reset / Bulk / Cut e la ripubblica nei numeri al telefono. */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { FASI_ALIMENTAZIONE, validaFaseAlimentazione } from "../comune/fase-alimentazione.js";
import { leggiFaseAlimentazione, leggiAlimentazione } from "../mobile/checkin-dettagli.js";
import { schermateDaDocumenti, leggiDettagli } from "../comune/checkin-telefono.js";
import { componiNumeri } from "../comune/numeri-telefono.js";
import { pittaSchermateTelefono } from "../desktop/checkin-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const leggi = (p) => readFileSync(join(radice, p), "utf8");
const doc = (html) => new JSDOM(html).window.document;
const OGGI = () => new Date(2026, 11, 19, 10, 30);

test("283.1 elenco fasi: le tre del PC + refeed e mini-cut (v2.86, Alice)", () => {
  assert.deepEqual(FASI_ALIMENTAZIONE.map((f) => [f.k, f.nome]),
    [["cut", "Definizione"], ["mant", "Mantenimento"], ["bulk", "Crescita"], ["refeed", "Refeed"], ["mini-cut", "Mini cut"]]);
  const pc = leggi("desktop/index.html");
  for (const nome of ["Cut", "Mantenimento", "Bulk", "Refeed", "Mini cut"]) assert.match(pc, new RegExp("n:'" + nome + "'"), nome + " sul PC");
  for (const k of ["cut", "mant", "bulk", "refeed", "mini-cut"]) assert.match(pc, new RegExp("k:'" + k + "'"), k + " sul PC");
  assert.equal(validaFaseAlimentazione({ k: "refeed" }).k, "refeed");
  assert.equal(validaFaseAlimentazione({ k: "mini-cut" }).k, "mini-cut");
  assert.equal(validaFaseAlimentazione({ k: "peak" }), null);
  assert.equal(validaFaseAlimentazione({ k: "reset" }), null);
  assert.equal(validaFaseAlimentazione(null), null);
});

test("283.2 lettura dal telefono: scelta vera, nessuna scelta onesta", () => {
  const d = doc('<div data-fase-alim data-scelta><div data-fase="cut">Definizione</div>' +
    '<div data-fase="mant" class="on">Mantenimento</div><div data-fase="bulk">Crescita</div></div>');
  assert.deepEqual(leggiFaseAlimentazione(d, OGGI), {
    giorno: "2026-12-19",
    dettagli: { faseAlimentazione: { k: "mant", nome: "Mantenimento", data: "2026-12-19", fonte: "telefono, scelta a mano" } }
  });
  const vuoto = doc('<div data-fase-alim data-scelta><div data-fase="cut">Definizione</div></div>');
  assert.match(leggiFaseAlimentazione(vuoto, OGGI).errore, /Scegli una fase/);
});

test("283.3 kcal/macro da Journal: fonte dichiarata, campi separati", () => {
  const d = doc('<input type="date" id="alimData" value="2026-12-19">' +
    '<input id="alimKcal" value="1950"><input id="alimProteine" value="140">' +
    '<input id="alimCarbo" value="220"><input id="alimGrassi" value="55">' +
    '<input id="targetKcal"><input id="targetProteine"><input id="targetCarbo"><input id="targetGrassi">');
  const letto = leggiAlimentazione(d, OGGI);
  assert.equal(letto.dettagli.alimentazione.fonte, "telefono, inserito a mano da Journal");
  assert.equal("faseAlimentazione" in letto.dettagli, false, "salvare kcal non tocca la fase");
  const fase = leggiFaseAlimentazione(
    doc('<div data-fase-alim><div data-fase="cut" class="on">Definizione</div></div>'), OGGI);
  assert.deepEqual(Object.keys(fase.dettagli), ["faseAlimentazione"], "salvare la fase non tocca kcal/macro");
});

test("283.4 cloud -> PC -> numeri: ultima fase vince, niente doppioni", () => {
  const elenco = [
    { id: "2026-12-18", dato: { data: "2026-12-18", "dettagli.faseAlimentazione": { k: "bulk", nome: "Crescita", data: "2026-12-18" } } },
    { id: "2026-12-19", dato: { data: "2026-12-19",
      "dettagli.faseAlimentazione": { k: "cut", nome: "Definizione", data: "2026-12-19" },
      "dettagli.alimentazione": { data: "2026-12-19", mangiate: 1950, proteine: 140, carbo: 220, grassi: 55, fonte: "telefono, inserito a mano da Journal" } } },
    { id: "2026-12-20", dato: { data: "2026-12-20", "dettagli.faseAlimentazione": { k: "inventata" } } }
  ];
  const sch = schermateDaDocumenti(elenco);
  assert.equal(sch.faseAlimentazione.k, "cut", "fase illeggibile non vince né cancella");
  assert.equal(sch.alimentazione.mangiate, 1950);
  const numeri = componiNumeri({ oggi: OGGI(), schermate: sch });
  assert.equal(numeri.faseAlimentazione.nome, "Definizione");
  assert.equal(numeri.faseAlimentazione.breve, "definizione −20%");
  assert.equal(componiNumeri({ oggi: OGGI(), schermate: {} }).faseAlimentazione, null);
  assert.equal(leggiDettagli(elenco[1].dato).faseAlimentazione.k, "cut");
});

test("283.5 PC Reset/Bulk/Cut mostra fase e kcal Journal in sola lettura", () => {
  const d = doc('<div data-fase-alim-pc>vecchia nota</div><div data-sr-telefono></div>');
  const elenco = [{ id: "2026-12-19", dato: { data: "2026-12-19",
    "dettagli.faseAlimentazione": { k: "mant", nome: "Mantenimento", data: "2026-12-19" },
    "dettagli.alimentazione": { data: "2026-12-19", mangiate: 2100, proteine: 150, carbo: 240, grassi: 60 } } }];
  pittaSchermateTelefono(d, elenco);
  const nota = d.querySelector("[data-fase-alim-pc]").textContent;
  assert.match(nota, /Fase scelta dal telefono: Mantenimento \(mantenimento\)/);
  assert.match(nota, /2100 kcal/);
  assert.match(nota, /proteine 150 g/);
  assert.match(leggi("desktop/index.html"), /<h2>La tua fase<\/h2>/, "manca la card La tua fase sul PC");
});

test("283.6 telefono: card Fase in sola lettura (la sceglie il PC), niente inserimento calorie/macro/pasti", () => {
  const telefono = leggi("mobile/telefono.js");
  assert.match(telefono, /data-fase-telefono/, "manca la card Fase del telefono");
  assert.doesNotMatch(telefono, /data-fase-alim data-scelta/, "i tasti per scegliere la fase dal telefono non ci sono piu' (v2.99)");
  assert.doesNotMatch(telefono, /data-dettagli="fase-alimentazione"/, "il tasto Salva la fase del telefono non c'e' piu' (v2.99)");
  assert.match(telefono, /La fase si sceglie dal PC/, "la card deve dire dove si sceglie");
  assert.match(telefono, /arriva e si legge, non si tocca/);
  for (const nome of ["Cut", "Bulk", "Refeed", "Mini cut", "Mantenimento"]) assert.match(telefono, new RegExp(nome));
  assert.doesNotMatch(telefono, /Kcal mangiate|Pasti \(facoltativo\)|Salva alimentazione e macro|targetKcal/,
    "niente inserimento di calorie, macro, target o pasti nel telefono (v2.86)");
  assert.match(telefono, /Sola lettura · dal PC/);
  assert.match(telefono, /data-alim-piano/);
});
