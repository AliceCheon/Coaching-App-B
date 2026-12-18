import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";
import { imposta, scrivi, nota, snapshot, ripristinaValori, svuotaValori } from "../mobile/sessione.js";

function pagina() {
  const html = readFileSync(new URL("../mobile/index.html", import.meta.url), "utf8");
  const codice = readFileSync(new URL("../mobile/telefono.js", import.meta.url), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/mobile/index.html#live", virtualConsole: new VirtualConsole(), pretendToBeVisual: true });
  dom.window.eval(codice);
  const snap = { corrente: 1, esercizi: [{ indice: 1, nome: "Hip thrust", originale: "Hip thrust", nota: "fermo in alto", righe: [{ kg: "80", rip: "8", rpe: "8", rir: "2" }, { kg: "", rip: "", rpe: "", rir: "" }] }] };
  dom.window.BD_SESSIONE = {
    snapshot: () => JSON.parse(JSON.stringify(snap)),
    ripristinaValori: (s) => { snap.esercizi = JSON.parse(JSON.stringify(s.esercizi)); return 1; },
    svuotaValori: () => { snap.esercizi[0].nota = ""; snap.esercizi[0].righe = snap.esercizi[0].righe.map(() => ({ kg: "", rip: "", rpe: "", rir: "" })); },
    fermaTimer: () => {}
  };
  dom.window.BD_SEDUTE = { leggi: () => null, svuotaQuaderno: () => {} };
  dom.window.BD_TELEFONO.vai("live");
  return { dom, snap, T: dom.window.BD_TELEFONO };
}

test("272.1 back in Live con serie/nota apre Diva Bot e resta protegge", () => {
  const { dom, T } = pagina();
  assert.equal(dom.window.BD_INDIETRO(), true);
  const popup = dom.window.document.querySelector("[data-conferma-uscita-live]");
  assert.ok(popup); assert.match(popup.textContent, /Aspetta diva/);
  assert.match(popup.textContent, /1 serie scritta e 1 nota/);
  assert.ok(popup.querySelector('[data-espressione="worried"] svg'));
  assert.equal(T.vista(), "live");
  popup.querySelector('[data-uscita-live="resta"]').click();
  assert.equal(dom.window.document.querySelector("[data-conferma-uscita-live]"), null);
  assert.equal(T.contenutoLive().serie, 1);
  /* back sul popup = resta, non esce */
  dom.window.BD_INDIETRO(); assert.ok(dom.window.document.querySelector("[data-conferma-uscita-live]"));
  dom.window.BD_INDIETRO(); assert.equal(dom.window.document.querySelector("[data-conferma-uscita-live]"), null);
  assert.equal(T.vista(), "live");
});

test("272.2 salva bozza locale, esce e ripristina serie/rep/note", () => {
  const { dom, snap, T } = pagina();
  dom.window.BD_INDIETRO();
  dom.window.document.querySelector('[data-uscita-live="bozza"]').click();
  assert.equal(T.vista(), "workout");
  const bozza = JSON.parse(dom.window.localStorage.getItem("bd-b.v1.bozzaLive"));
  assert.equal(bozza.snapshot.esercizi[0].righe[0].kg, "80");
  assert.equal(bozza.snapshot.esercizi[0].nota, "fermo in alto");
  snap.esercizi[0].nota = ""; snap.esercizi[0].righe[0] = { kg: "", rip: "", rpe: "", rir: "" };
  T.vai("live");
  assert.equal(T.ripristinaBozzaLive(), true);
  assert.equal(snap.esercizi[0].righe[0].rip, "8");
  assert.equal(snap.esercizi[0].nota, "fermo in alto");
});

test("272.3 esci senza salvare annulla valori e bozza; Live vuota ma iniziata chiede conferma", () => {
  const { dom, snap, T } = pagina();
  T.salvaBozzaLive();
  dom.window.BD_INDIETRO();
  dom.window.document.querySelector('[data-uscita-live="annulla"]').click();
  assert.equal(T.vista(), "workout");
  assert.equal(dom.window.localStorage.getItem("bd-b.v1.bozzaLive"), null);
  assert.equal(snap.esercizi[0].righe[0].kg, ""); assert.equal(snap.esercizi[0].nota, "");
  T.vai("live"); assert.equal(dom.window.BD_INDIETRO(), true);
  assert.ok(dom.window.document.querySelector("[data-conferma-uscita-live]"));
  assert.match(dom.window.document.querySelector("[data-conferma-uscita-live]").textContent,/workout iniziato/);
  assert.equal(T.vista(), "live");
  dom.window.document.querySelector('[data-uscita-live="annulla"]').click();
  assert.equal(T.vista(), "workout");
});

test("272.4 sessione reale ripristina e svuota senza perdere scheda", () => {
  imposta({ dati: { scheda: "D", esercizi: [{ nome: "Hip thrust", serie: "3" }] } });
  scrivi(1, 1, "kg", "80"); scrivi(1, 1, "rip", "8"); nota(1, "nota vera");
  const snap = snapshot();
  svuotaValori(); assert.equal(snapshot().esercizi[0].righe[0].kg, "");
  assert.equal(ripristinaValori(snap), 1);
  assert.equal(snapshot().esercizi[0].righe[0].rip, "8");
  assert.equal(snapshot().esercizi[0].nota, "nota vera");
});
