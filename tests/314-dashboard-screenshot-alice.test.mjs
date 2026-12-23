/* Screenshot Alice 23/12/2026 sulla Dashboard nuova:
 * 1) consiglio Diva troncato a metà frase («…e la»);
 * 2) barra spalla oltre il binario, sopra la scritta delle serie;
 * 3) «Apri Anamnesi» senza articolazioni visibili;
 * 4) buco nel Quadro atleta dopo la rimozione del Radar. */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { consigli } from "../comune/diva-consigli.js";
import { riempiRischioStrutturale } from "../comune/vista-reds.js";
import { montaCampoAnamnesi } from "../comune/vista-anamnesi.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

test("314.1 consiglio dolore intero, mai troncato a metà frase", () => {
  const lista = consigli({
    adesso: "2026-12-23", checkin: [], sedute: [],
    dolori: [{ distretto: "ginocchia ogni tanto, schiena sempre" }]
  });
  const c = lista.find((x) => /ginocchia/.test(x.testo));
  assert.ok(c, "consiglio dolore presente");
  assert.ok(c.testo.length <= 140, "entro il limite: " + c.testo.length);
  assert.match(c.testo, /prima di ricaricare\.$/);
  assert.ok(!/\be la$/.test(c.testo), "non finisce a metà: " + c.testo);
});

test("314.2 barra spalla dentro il binario anche con più serie della prima riga", () => {
  /* Caso vero: colonna lombare 34 serie sopra soglia (prima per
   * percentuale), spalla 38 serie: la barra spalla non deve superare 100%. */
  const doc = new JSDOM(`<section id="pag-dashboard"><article class="ck-red">
    <header><p></p></header><b data-reds-num></b><span data-reds-stato></span>
    <span data-reds-piu></span><div data-reds-classifica></div><p data-reds-nota></p>
    </article></section>`).window.document;
  const ESE = (nome, serie) => ({ id: "ex-" + nome, nome, muscolo: "x",
    prescrizione: { elencoSettimane: Array.from({ length: 8 }, (_, i) =>
      ({ week: i + 1, sets: serie, reps: "10" })) } });
  /* Crunch classici 34 -> colonna lombare 34; Panca piana 38 -> spalla 38. */
  const scheda = { codice: "A", esercizi: [ESE("Crunch classici", 34), ESE("Panca piana", 38)] };
  riempiRischioStrutturale(doc, [scheda], { dichiarate: ["ginocchio", "colonna lombare"] });
  const righe = Array.from(doc.querySelectorAll("[data-reds-r]"));
  assert.ok(righe.length >= 2, "classifica dipinta");
  for (const riga of righe) {
    const pieno = riga.querySelector(".ck-red-rb i");
    const larghezza = parseFloat(pieno.style.width);
    assert.ok(larghezza <= 100, riga.getAttribute("data-reds-r") + " barra " + larghezza + "%");
  }
  assert.match(doc.querySelector("[data-diva-carico]").textContent, /Consiglio Diva Bot/);
});

test("314.3 riepilogo articolazioni in cima all'Anamnesi", () => {
  const doc = new JSDOM(`<div class="dc-pan" data-pan="anamnesi"><div class="dc-card">
    <div class="dc-warn"><div><b>Patologie o infortuni</b><span>—</span></div>
    <div><b>Intolleranze / allergie</b><span>—</span></div></div></div></div>`).window.document;
  montaCampoAnamnesi(doc,
    { presente: true, testo: "lombalgia cronica, fastidio al ginocchio destro", aggiornato: "2026-12-23T10:00:00Z" },
    {});
  const box = doc.querySelector("[data-anamnesi-riepilogo]");
  assert.ok(box, "riepilogo presente");
  assert.match(box.textContent, /Dolori e limitazioni: ginocchio, colonna lombare/ /* 23/12: dolori un posto solo */);
  assert.equal(doc.querySelector('[data-pan="anamnesi"]').firstElementChild, box,
    "il riepilogo è la prima cosa del pannello");
  assert.ok(pagina.includes("data-anamnesi-riepilogo"), "il rimando scorre fino al riepilogo");
});

test("314.4 Quadro atleta senza buco: Volume tutta la colonna centrale", () => {
  assert.match(pagina, /\.ck-centro\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.ok(!pagina.includes(".ck-centro{display:grid;grid-template-columns:minmax(0,1.25fr)"),
    "niente seconda colonna vuota dove stava il Radar");
});
