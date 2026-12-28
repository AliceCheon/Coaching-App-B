/* tests/306 — passo 116 (22/12/2026)
 *
 * Salute e recupero nella forma della foto 03: le quattro card in cima e il
 * Registro recupero. I numeri vengono dai check-in veri del telefono e dal
 * logbook; quello che il dato non ha (la mobilità) resta «—» col motivo.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import {
  giorniRiposo, righeRegistroRecupero, contiSaluteRecupero, pittaSaluteRecupero, dataItaliana
} from "../comune/vista-salute-recupero.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const pc = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");

const iS = pagina.indexOf('id="pag-salute-recupero"');
const jS = pagina.indexOf('id="pag-misure"');
const salute = pagina.slice(iS, jS);

const CK = (giorno, v, ore) => ({
  id: giorno,
  dato: Object.assign({ data: giorno, aggiornato: giorno + "T08:00:00.000Z" }, v,
    ore != null ? { "dettagli.oreSonno": ore } : {})
});

test("306.1 la pagina ha le quattro card e il Registro recupero della foto", () => {
  const doc = new JSDOM(salute).window.document;
  const l = [...doc.querySelectorAll(".sr2-c .sr2-l")].map((x) => x.textContent.trim());
  assert.deepEqual(l, ["Sonno media", "Stress", "Giorni riposo", "Mobilità"]);
  const th = [...doc.querySelectorAll(".sr2-tab thead th")].map((x) => x.textContent.trim());
  assert.deepEqual(th, ["Data", "Energia (1-5)", "Sonno (voto)", "Sonno (h)", "Stress (1-5)", "DOMS (1-5)", "Fame (1-5)", "Mobilità (1-5)", "Nota"]);
  assert.match(String(doc.querySelector(".ms-head h2").textContent), /Salute\s+e recupero/);
  assert.doesNotMatch(salute, /Salute &amp; recupero/);
  /* le scatole di prima restano */
  ["Check-in di oggi", "Questionario settimanale"].forEach((x) => {
    assert.ok(salute.includes(x), "sparita la scatola " + x);
  });
  /* Scelte Alice 28/12: Diario (6A) e Check-in settimanali (5A) eliminati. */
  ["Diario delle sedute", "Check-in settimanali", "Dolori articolari"].forEach((x) => {
    assert.ok(!salute.includes(x), "tornata la scatola " + x);
  });
});

test("306.2 medie e registro dai check-in veri", () => {
  const doc = [
    CK("2026-12-20", { energia: 4, sonno: 4, doms: 2, stress: 2, fame: 4 }, 8),
    CK("2026-12-21", { energia: 5, sonno: 5, doms: 1, stress: 3, fame: 5 }, 7.5),
    CK("2026-12-22", { energia: 3, sonno: 3, doms: 4, stress: 4, fame: 3 }, null)
  ];
  const c = contiSaluteRecupero(doc, { sedute: null, oggi: new Date(2026, 11, 22) });
  assert.equal(c.sonnoMedia.valore, 7.8);
  assert.equal(c.sonnoMedia.giorni, 2);
  assert.equal(c.stressMedia.valore, 3);
  assert.equal(c.stressMedia.giorni, 3);
  assert.equal(c.righe.length, 3);
  assert.equal(c.righe[0].data, "22/12/2026");
  assert.equal(c.righe[0].sonno, null);
  assert.equal(c.righe[1].sonno, 7.5);
});

test("306.3 giorni di riposo: gli ultimi 7 giorni senza una seduta", () => {
  assert.equal(giorniRiposo(null, new Date(2026, 11, 22)).valore, null);
  assert.match(giorniRiposo(null, new Date(2026, 11, 22)).motivo, /logbook/);
  const r = giorniRiposo([{ d: "21/12/2026" }, { d: "19/12/2026" }, { d: "01/12/2026" }], new Date(2026, 11, 22));
  assert.equal(r.valore, 5, "7 giorni meno i 2 con seduta");
  assert.equal(r.giorni, 7);
  assert.equal(r.da, "16 dic");
  assert.equal(r.a, "22 dic");
});

test("306.4 mobilità: senza voto resta un trattino col motivo, mai zero", () => {
  const c = contiSaluteRecupero([CK("2026-12-21", { energia: 5, sonno: 5, doms: 1, stress: 1, fame: 5 }, 7.5)], {});
  assert.equal(c.mobilita.valore, null);
  assert.match(c.mobilita.motivo, /mobilità/);
  assert.equal(c.giorniRiposo.valore, null);
});

test("306.5 la nota del registro viene dal check-in o dal diario della seduta", () => {
  const docs = [
    CK("2026-12-21", { energia: 5, sonno: 5, doms: 1, stress: 1, fame: 5 }, 7.5),
    { id: "2026-12-20", dato: { data: "2026-12-20", energia: 4, sonno: 4, doms: 2, stress: 2, fame: 4, nota: "Schiena un po' tesa" } }
  ];
  const righe = righeRegistroRecupero(docs, { sedute: [{ d: "21/12/2026", jr: { nt: "Sessione corta, spalla a posto" } }] });
  assert.equal(righe[0].nota, "Sessione corta, spalla a posto");
  assert.equal(righe[1].nota, "Schiena un po' tesa");
  const senza = righeRegistroRecupero([CK("2026-12-19", { energia: 3, sonno: 3, doms: 3, stress: 3, fame: 3 }, 6)], {});
  assert.equal(senza[0].nota, "");
  assert.equal(dataItaliana("2026-05-24"), "24/05/2026");
});

test("306.6 la pittura riempie le card e la tabella in pagina", () => {
  const dom = new JSDOM("<!doctype html><body>" + salute + "</body>");
  const d = dom.window.document;
  const esito = pittaSaluteRecupero(d, [
    CK("2026-12-21", { energia: 5, sonno: 5, doms: 1, stress: 2, fame: 5 }, 7.5),
    CK("2026-12-20", { energia: 4, sonno: 4, doms: 2, stress: 2, fame: 4 }, 6.5)
  ], { sedute: [{ d: "21/12/2026" }], oggi: new Date(2026, 11, 22) });
  assert.equal(esito.pittato, true);
  const card = (k) => d.querySelector('[data-sr-card="' + k + '"]');
  assert.equal(card("sonno").querySelector("[data-sr-card-v]").textContent, "7,0");
  assert.equal(card("sonno").querySelector("[data-sr-card-u]").textContent, "h");
  assert.equal(card("stress").querySelector("[data-sr-card-v]").textContent, "2,0");
  assert.equal(card("stress").querySelector("[data-sr-card-u]").textContent, "/5");
  assert.equal(card("riposo").querySelector("[data-sr-card-v]").textContent, "6");
  assert.equal(card("mobilita").querySelector("[data-sr-card-v]").textContent, "—");
  assert.equal(card("mobilita").getAttribute("data-stato"), "vuoto");
  const righe = d.querySelectorAll("[data-sr-reg-righe] tr");
  assert.equal(righe.length, 2);
  assert.match(righe[0].textContent, /21\/12\/2026/);
  assert.match(righe[0].textContent, /7,5/);
  assert.equal(d.querySelector("[data-sr-reg-vuoto]").hidden, true);
});

test("306.7 senza check-in la tabella lo dice; il lettore del telefono la riempie", () => {
  const dom = new JSDOM("<!doctype html><body>" + salute + "</body>");
  const d = dom.window.document;
  pittaSaluteRecupero(d, [], {});
  assert.equal(d.querySelectorAll("[data-sr-reg-righe] tr").length, 0);
  assert.equal(d.querySelector("[data-sr-reg-vuoto]").hidden, false);
  assert.match(pc, /pittaSaluteRecupero\(doc, elenco \|\| \[\], \{ sedute: seduteLogbook\(\), oggi: new Date\(\) \}\)/);
  assert.ok(pc.includes('w.addEventListener("bd-sedute", rifai)'), "il blocco si deve ridipingere quando arriva il logbook");
});

test("306.8 lo stile nuovo non scrive colori a mano", () => {
  const i = pagina.indexOf("passo 116 · Salute e recupero");
  assert.ok(i > 0);
  const blocco = pagina.slice(i, pagina.indexOf("passo 115 · Dati cliente", i));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, []);
  assert.match(blocco, /var\(--pink\)/);
});
