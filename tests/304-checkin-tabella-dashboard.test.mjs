/* tests/304 — passo 114 (22/12/2026)
 *
 * Dashboard: la tabella «Questionari di check-in» della foto 01 (GIORNO ·
 * SONNO · ORE · STRESS · DOLORI · STATO, puntini, ⋮ per riga). Regola di
 * Alice: solo aggiunta, niente tolto dalla Dashboard.
 *
 * Cosa non deve mai succedere: un giorno senza check-in diventare una riga
 * piena, un voto fuori scala diventare un puntino, un'ora mancante diventare
 * zero, uno stato senza tutti e cinque i segnali diventare «Ottimale».
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import {
  giornoLungo, classeSonno, classeNegativo, statoDaValori,
  righeCheckin, renderTabellaCheckin
} from "../comune/checkin-tabella.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const pc = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");

const doc = (cks) => {
  const dom = new JSDOM("<!doctype html><body><div id=q></div></body>").window.document;
  const box = dom.getElementById("q");
  renderTabellaCheckin(dom, box, cks);
  return { dom, box };
};

const CK = (giorno, v, ore) => ({
  id: giorno,
  dato: Object.assign({ data: giorno, aggiornato: giorno + "T08:00:00.000Z" },
    v, ore != null ? { "dettagli.oreSonno": ore } : {})
});

test("304.1 la data si legge come la foto: «Mer 20 Mag»", () => {
  assert.equal(giornoLungo("2026-05-20"), "Mer 20 Mag");
  assert.equal(giornoLungo("2026-12-22"), "Mar 22 Dic");
  assert.equal(giornoLungo("storta"), "storta");
});

test("304.2 i puntini: sonno alto è buono, stress e dolori alti no", () => {
  assert.equal(classeSonno(5), "ok");
  assert.equal(classeSonno(4), "ok");
  assert.equal(classeSonno(3), "mid");
  assert.equal(classeSonno(2), "low");
  assert.equal(classeSonno(null), null);
  assert.equal(classeSonno(7), null, "fuori scala non è un voto");
  assert.equal(classeNegativo(1), "ok");
  assert.equal(classeNegativo(2), "ok");
  assert.equal(classeNegativo(3), "mid");
  assert.equal(classeNegativo(4), "low");
  assert.equal(classeNegativo(5), "low");
});

test("304.3 lo stato è la Readiness dai cinque segnali, con le soglie della Diva", () => {
  const ott = statoDaValori({ energia: 4, sonno: 5, doms: 4, stress: 4, fame: 5 });
  assert.equal(ott.etichetta, "Ottimale");
  assert.equal(ott.punteggio, 88);
  const acc = statoDaValori({ energia: 3, sonno: 3, doms: 2, stress: 3, fame: 4 });
  assert.equal(acc.etichetta, "Accettabile");
  assert.equal(acc.punteggio, 60);
  const cri = statoDaValori({ energia: 1, sonno: 1, doms: 2, stress: 1, fame: 2 });
  assert.equal(cri.etichetta, "Critico");
  /* con un segnale mancante non si inventa uno stato */
  const parz = statoDaValori({ energia: 4, sonno: 4, doms: 2, stress: 2, fame: null });
  assert.equal(parz.etichetta, "—");
  assert.equal(parz.chiave, null);
  assert.match(parz.motivo, /manca/);
});

test("304.4 le righe: solo i giorni con un check-in valido, dal più recente", () => {
  const righe = righeCheckin([
    CK("2026-05-19", { energia: 4, sonno: 5, doms: 1, stress: 2, fame: 4 }, 8),
    CK("2026-05-20", { energia: 5, sonno: 4, doms: 2, stress: 2, fame: 5 }, 7.5),
    { id: "2026-05-18", dato: { data: "2026-05-18", dettagli: { peso: { kg: 60, data: "2026-05-18" } } } },
    { id: "2026-05-17", dato: { data: "2026-05-17", energia: 9, sonno: 0 } }
  ]);
  assert.equal(righe.length, 2, "il giorno senza check-in e quello fuori scala non entrano");
  assert.equal(righe[0].giorno, "2026-05-20");
  assert.equal(righe[0].ore, 7.5);
  assert.equal(righe[1].giorno, "2026-05-19");
  assert.equal(righe[1].stato.etichetta, "Accettabile");
  assert.equal(righe[1].stato.punteggio, 64);
});

test("304.5 la tabella ha le sei colonne, i puntini e il ⋮ che apre il dettaglio", () => {
  const { box } = doc([CK("2026-05-20", { energia: 5, sonno: 4, doms: 2, stress: 2, fame: 5 }, 7.5)]);
  const th = [...box.querySelectorAll("thead th")].map((x) => x.textContent.trim()).filter(Boolean);
  assert.deepEqual(th, ["Giorno", "Sonno", "Ore", "Stress", "Dolori", "Stato"]);
  const riga = box.querySelector("tr.qk-riga");
  assert.ok(riga, "manca la riga del check-in");
  assert.match(riga.textContent, /Mer 20 Mag/);
  assert.match(riga.textContent, /7,5/, "le ore con la virgola");
  assert.match(riga.textContent, /Ottimale/);
  assert.equal(riga.querySelectorAll(".qk-dot.ok").length, 4, "sonno, stress, dolori e stato verdi");
  const punti = riga.querySelector(".qk-punti");
  assert.ok(punti, "manca il ⋮ della riga");
  assert.equal(punti.textContent, "⋮");
  const det = box.querySelector("tr.qk-det");
  assert.ok(det && det.hidden, "il dettaglio si apre al tocco, non da solo");
  punti.click();
  assert.equal(det.hidden, false);
  assert.equal(punti.getAttribute("aria-expanded"), "true");
  assert.match(det.textContent, /Energia 5\/5/);
  assert.match(det.textContent, /Readiness 72\/100/);
});

test("304.6 senza check-in la tabella lo dice e non inventa righe", () => {
  const { box } = doc([]);
  assert.equal(box.querySelectorAll("tr.qk-riga").length, 0);
  assert.equal(box.querySelectorAll("table").length, 0);
  assert.match(box.textContent, /Nessun check-in dal telefono/);
});

test("304.7 la pagina: la tabella è in Dashboard e la riempie il lettore del telefono", () => {
  const i = pagina.indexOf('data-qk-checkin');
  assert.ok(i > 0, "manca il contenitore della tabella nella pagina");
  const inizio = pagina.indexOf('id="pag-dashboard"');
  const fine = pagina.indexOf('id="pag-dati-cliente"');
  assert.ok(i > inizio && i < fine, "la tabella deve stare dentro la Dashboard");
  assert.match(pagina, /Questionari di check-in/);
  /* niente tolto: la Dashboard conserva Readiness, Stato di sintesi e le altre sezioni */
  ["class=\"ck-ready\"", "Stato di sintesi", "Questionari atleta", "Rischio strutturale", "Feedback post-allenamento", "Quadro atleta"].forEach((x) => {
    const dove = pagina.indexOf(x, inizio);
    assert.ok(dove > inizio && dove < fine, "sparita la sezione " + x);
  });
  /* le card KPI della foto 01 NON vanno aggiunte */
  assert.ok(!/data-qk-kpi|qk-kpi/.test(pagina), "non ci devono essere card KPI nuove");
  assert.match(pc, /renderTabellaCheckin\(doc, boxQk, elenco \|\| \[\]\)/);
});

test("304.8 lo stile nuovo non scrive colori a mano", () => {
  const inizio = pagina.indexOf("passo 114 · Dashboard: tabella");
  assert.ok(inizio > 0);
  const blocco = pagina.slice(inizio, pagina.indexOf("passo 113 · Integratori", inizio));
  const esadecimali = blocco.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  assert.deepEqual(esadecimali, [], "colori scritti a mano: " + esadecimali.join(", "));
  assert.match(blocco, /var\(--verde\)/);
  assert.match(blocco, /var\(--core\)/);
  assert.match(blocco, /var\(--pink\)/);
});
