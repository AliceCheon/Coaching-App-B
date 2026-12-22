/* tests/305 — passo 115 (22/12/2026)
 *
 * Dati cliente nella forma della foto 02: titolo, «Torna alla lista» e la
 * «Scheda anagrafica atleta» con le sette righe a icona, letta dal profilo
 * del telefono (`dettagli.profilo`). Un campo che il profilo non porta resta
 * un trattino col motivo; il «peso di riferimento» non diventa il peso di
 * partenza.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import { righeScheda, pittaSchedaAnagrafica } from "../comune/vista-dati-cliente.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const pc = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");

const ETICHETTE = ["Età", "Altezza", "Peso di riferimento", "Esperienza", "Obiettivo", "Frequenza", "Attrezzatura"];

const docPagina = () => {
  const i = pagina.indexOf('id="pag-dati-cliente"');
  const j = pagina.indexOf('id="pag-salute-recupero"');
  return new JSDOM('<!doctype html><body>' + pagina.slice(i - 40, j) + "</body>").window.document;
};

test("305.1 la pagina ha titolo, Torna alla lista e le sette righe della foto", () => {
  const doc = docPagina();
  assert.match(String(doc.querySelector(".dcp-testa h1").textContent), /dati cliente/i);
  const torna = doc.querySelector(".dcp-torna");
  assert.ok(torna, "manca Torna alla lista");
  assert.match(torna.textContent, /Torna alla lista/);
  assert.equal(torna.getAttribute("data-vai"), "dashboard", "Torna alla lista non deve essere un tasto muto");
  assert.match(String(doc.querySelector(".dcp-ch h2").textContent), /Scheda anagrafica atleta/);
  const righe = [...doc.querySelectorAll("[data-dc-riga]")];
  assert.equal(righe.length, 7);
  assert.deepEqual(righe.map((r) => r.querySelector(".dcp-lab").textContent.trim()), ETICHETTE);
  righe.forEach((r) => assert.ok(r.querySelector(".dcp-ic svg"), "manca l'icona di " + r.getAttribute("data-dc-riga")));
});

test("305.2 le righe leggono il profilo vero del telefono", () => {
  const r = righeScheda({
    data: "2026-12-21", eta: 31, altezza_cm: 165, peso_kg: 67.7, livello: "Intermedio",
    obiettivo: "Dimagrimento", seduteSettimana: 5, attrezzatura: "Palestra completa"
  });
  const per = Object.fromEntries(r.map((x) => [x.chiave, x]));
  assert.equal(per.eta.valore, "31 anni");
  assert.equal(per.altezza.valore, "165 cm");
  assert.equal(per.esperienza.valore, "Intermedio");
  assert.equal(per.obiettivo.valore, "Dimagrimento");
  assert.equal(per.frequenza.valore, "5 sedute a settimana");
  assert.equal(per.attrezzatura.valore, "Palestra completa");
  assert.equal(per.frequenza.motivo, null);
});

test("305.3 il peso di riferimento resta un trattino e dice cosa c'è davvero", () => {
  const r = righeScheda({ eta: 31, peso_kg: 67.7 });
  const peso = r.find((x) => x.chiave === "pesoRiferimento");
  assert.equal(peso.valore, "—", "il peso di partenza non è un peso di riferimento");
  assert.match(peso.motivo, /peso di partenza \(67,7 kg\)/);
  assert.match(peso.motivo, /non è un riferimento/);
});

test("305.4 senza profilo (o campo vuoto) trattino col motivo", () => {
  const senza = righeScheda(null);
  assert.equal(senza.length, 7);
  senza.forEach((x) => {
    assert.equal(x.valore, "—");
    assert.match(x.motivo, /profilo del telefono non ancora arrivato/);
  });
  const parz = righeScheda({ eta: 31, altezza_cm: null, livello: "", obiettivo: "", seduteSettimana: null, attrezzatura: "" });
  assert.equal(parz.find((x) => x.chiave === "eta").valore, "31 anni");
  assert.equal(parz.find((x) => x.chiave === "altezza").valore, "—");
  assert.match(parz.find((x) => x.chiave === "altezza").motivo, /altezza non compilata/);
  assert.match(parz.find((x) => x.chiave === "attrezzatura").motivo, /attrezzatura non compilata/);
});

test("305.5 la scheda in pagina si riempie dal profilo e la nota dice la data", () => {
  const doc = docPagina();
  const esito = pittaSchedaAnagrafica(doc, { data: "2026-12-21", eta: 31, altezza_cm: 165, livello: "Avanzato", seduteSettimana: 1 });
  assert.equal(esito.pittato, true);
  assert.equal(doc.querySelector('[data-dc-riga="eta"] [data-dc-val]').textContent, "31 anni");
  assert.equal(doc.querySelector('[data-dc-riga="frequenza"] [data-dc-val]').textContent, "1 seduta a settimana");
  assert.equal(doc.querySelector('[data-dc-riga="pesoRiferimento"] [data-dc-val]').textContent, "—");
  assert.match(doc.querySelector('[data-dc-riga="pesoRiferimento"] [data-dc-motivo]').textContent, /peso di riferimento/);
  assert.match(doc.querySelector("[data-dc-anagrafica-nota]").textContent, /ultimo salvataggio 21\/12\/2026/);
});

test("305.6 il lettore del telefono passa il profilo alla scheda; le linguette restano", () => {
  assert.match(pc, /pittaSchedaAnagrafica\(doc, sch\.profilo \|\| null\)/);
  assert.ok(pagina.includes('<div class="dc-tabs">'), "le linguette Anagrafica/Anamnesi devono restare");
  assert.match(pagina, /<p>Anagrafica e Anamnesi<\/p>/);
  assert.ok(pagina.includes('class="dc-nome"'), "la testata con il nome resta");
  /* etichette allineate alla foto anche nella scheda del backup */
  assert.match(pagina, /<label class="dc-lbl">Esperienza<\/label>/);
  assert.match(pagina, /<label class="dc-lbl">Frequenza<\/label>/);
  assert.ok(!pagina.includes('<label class="dc-lbl">Livello</label>'));
  assert.ok(!pagina.includes('<label class="dc-lbl">Sedute / settimana</label>'));
});

test("305.7 lo stile nuovo non scrive colori a mano", () => {
  const i = pagina.indexOf("passo 115 · Dati cliente");
  assert.ok(i > 0);
  const blocco = pagina.slice(i, pagina.indexOf("passo 114 · Dashboard", i));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, []);
  assert.match(blocco, /var\(--pink\)/);
});
