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

test("283.1 elenco fasi = le tre del PC, nessuna inventata", () => {
  /* Passo 118 — sul PC i nomi visibili sono quelli della foto 05 (Reset, Cut,
   * Bulk, le stesse chiavi cut/mant/bulk); il telefono conserva i suoi nomi
   * finché Alice non decide tra i due elenchi. */
  assert.deepEqual(FASI_ALIMENTAZIONE.map((f) => [f.k, f.nome]),
    [["cut", "Definizione"], ["mant", "Mantenimento"], ["bulk", "Crescita"]]);
  const pc = leggi("desktop/index.html");
  for (const n of ["Reset", "Cut", "Bulk"]) assert.match(pc, new RegExp("n:'" + n + "'"), n + " sul PC");
  for (const f of FASI_ALIMENTAZIONE) assert.match(pc, new RegExp("k:'" + f.k + "'"), f.k + " sul PC");
  assert.equal(validaFaseAlimentazione({ k: "mini-cut" }), null);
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
  assert.match(d.body.textContent, /🔄 Fase/);
});

test("283.6 telefono: card Fase agganciata, Journal dichiarato, tema A intatto", () => {
  const telefono = leggi("mobile/telefono.js");
  assert.match(telefono, /data-fase-alim data-scelta/);
  assert.match(telefono, /data-dettagli="fase-alimentazione"/);
  assert.match(telefono, /data-dettagli-stato="fase-alimentazione"/);
  assert.match(telefono, /copiano a mano da Journal \(non è collegabile\)/);
  for (const nome of ["Definizione", "Mantenimento", "Crescita"]) assert.match(telefono, new RegExp(nome));
  assert.doesNotMatch(telefono, /mini.?cut|peak/i);
});
