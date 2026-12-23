/* tests/305 — passo 115 (22/12/2026), riallineata il 23/12/2026 alla
 * scelta di Alice (audit Dati cliente, proposta A: il telefono comanda):
 * niente tasto di ritorno alla lista, niente riga sempre vuota, sei righe
 * a icona lette dal profilo del telefono, una nota sola con la fonte.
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

const ETICHETTE = ["Età", "Altezza", "Esperienza", "Obiettivo", "Frequenza", "Attrezzatura"];

const docPagina = () => {
  const i = pagina.indexOf('id="pag-dati-cliente"');
  const j = pagina.indexOf('id="pag-salute-recupero"');
  return new JSDOM('<!doctype html><body>' + pagina.slice(i - 40, j) + "</body>").window.document;
};

test("305.1 la pagina ha titolo e le sei righe del telefono, senza tasto di ritorno", () => {
  const doc = docPagina();
  assert.match(String(doc.querySelector(".dcp-testa h1").textContent), /dati cliente/i);
  assert.equal(doc.querySelector(".dcp-torna"), null, "il tasto di ritorno alla lista è uscito (scelta Alice)");
  assert.match(String(doc.querySelector(".dcp-ch h2").textContent), /Scheda anagrafica atleta/);
  const righe = [...doc.querySelectorAll("[data-dc-riga]")];
  assert.equal(righe.length, 6);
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
  assert.equal(per.pesoRiferimento, undefined, "la riga sempre vuota è uscita");
});

test("305.3 nessuna spiegazione ripetuta per riga", () => {
  const r = righeScheda({ eta: 31, peso_kg: 67.7 });
  r.forEach((x) => assert.equal(x.motivo, null, "motivo per riga rimasto su " + x.chiave));
  const doc = docPagina();
  assert.equal(doc.querySelectorAll("[data-dc-motivo]").length, 0);
});

test("305.4 senza profilo (o campo vuoto) trattino, nota unica in fondo", () => {
  const senza = righeScheda(null);
  assert.equal(senza.length, 6);
  senza.forEach((x) => assert.equal(x.valore, "—"));
  const parz = righeScheda({ eta: 31, altezza_cm: null, livello: "", obiettivo: "", seduteSettimana: null, attrezzatura: "" });
  assert.equal(parz.find((x) => x.chiave === "eta").valore, "31 anni");
  assert.equal(parz.find((x) => x.chiave === "altezza").valore, "—");
  const doc = docPagina();
  pittaSchedaAnagrafica(doc, null);
  assert.match(doc.querySelector("[data-dc-anagrafica-nota]").textContent, /Dal telefono · profilo non ancora arrivato/);
});

test("305.5 la scheda in pagina si riempie dal profilo e la nota dice la data", () => {
  const doc = docPagina();
  const esito = pittaSchedaAnagrafica(doc, { data: "2026-12-21", eta: 31, altezza_cm: 165, livello: "Avanzato", seduteSettimana: 1 });
  assert.equal(esito.pittato, true);
  assert.equal(doc.querySelector('[data-dc-riga="eta"] [data-dc-val]').textContent, "31 anni");
  assert.equal(doc.querySelector('[data-dc-riga="frequenza"] [data-dc-val]').textContent, "1 seduta a settimana");
  assert.match(doc.querySelector("[data-dc-anagrafica-nota]").textContent, /^Dal telefono · ultimo salvataggio 21\/12\/2026$/);
});

test("305.6 il lettore del telefono passa il profilo alla scheda; le linguette restano", () => {
  assert.match(pc, /pittaSchedaAnagrafica\(doc, sch\.profilo \|\| null\)/);
  assert.ok(pagina.includes('<div class="dc-tabs">'), "le linguette Anagrafica/Anamnesi devono restare");
  assert.ok(pagina.includes('class="dc-nome"'), "la testata con il nome resta");
  /* i doppioni sotto la scheda sono usciti: esperienza/frequenza stanno
   * solo nella scheda del telefono */
  const sezione = pagina.slice(pagina.indexOf('id="pag-dati-cliente"'), pagina.indexOf('id="pag-salute-recupero"'));
  assert.equal((sezione.match(/>Esperienza</g) || []).length, 1);
  assert.equal((sezione.match(/>Frequenza</g) || []).length, 1);
  assert.ok(!sezione.includes("dal backup"));
});

test("305.7 lo stile nuovo non scrive colori a mano", () => {
  const i = pagina.indexOf("passo 115 · Dati cliente");
  assert.ok(i > 0);
  const blocco = pagina.slice(i, pagina.indexOf("passo 114 · Dashboard", i));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, []);
  assert.match(blocco, /var\(--pink\)/);
});
